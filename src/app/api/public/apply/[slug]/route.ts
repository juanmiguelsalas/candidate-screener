import { NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getServiceBackend } from '../../../../../lib/server-auth';
import { getBucketTarget } from '../../../../../lib/s3';
import { sanitizeText } from '../../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../../lib/ai-provider';
import { AiLogStatus, AiOperationType, logAiOperation } from '../../../../../lib/ai-logging';
import type { CamposCV, ScreeningAnswer, SecurityFlag } from '../../../../../lib/supabase';

const MAX_PUBLIC_PDF_BYTES = 20 * 1024 * 1024;
const PRESIGN_EXPIRES_SECONDS = 300;
const PDF_BUCKET_NAME = 'pdfs';

interface PresignBody {
  action: 'presign';
  fileSize?: number;
  contentType?: string;
}

interface SubmitBody {
  action: 'submit';
  fileName?: string;
  storagePath?: string;
  thumbnailPath?: string | null;
  fileHash?: string | null;
  text?: string;
  answers?: ScreeningAnswer[];
  securityFlags?: SecurityFlag[];
  ocrUsed?: boolean;
  gdprConsent?: boolean;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!slug) {
    return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
  }

  const db = getServiceBackend();
  const { data: job, error } = await db
    .from('job_profiles')
    .select('id, titulo, requisitos, public_slug, is_public_apply, screening_questions, enable_contextual_screening')
    .eq('public_slug', slug)
    .eq('is_public_apply', true)
    .maybeSingle();

  if (error || !job) {
    return NextResponse.json({ error: 'Job opening not available' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!slug) {
    return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
  }

  const db = getServiceBackend();
  const { data: job, error: jobErr } = await db
    .from('job_profiles')
    .select('id, user_id, titulo, is_public_apply')
    .eq('public_slug', slug)
    .eq('is_public_apply', true)
    .maybeSingle();

  if (jobErr || !job) {
    return NextResponse.json({ error: 'Job opening not accepting public applications' }, { status: 404 });
  }

  let body: PresignBody | SubmitBody;
  try {
    body = (await req.json()) as PresignBody | SubmitBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (body.action === 'presign') {
    const fileSize = typeof body.fileSize === 'number' ? body.fileSize : 0;
    if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_PUBLIC_PDF_BYTES) {
      return NextResponse.json({ error: 'File size exceeds 20 MB limit' }, { status: 400 });
    }

    const uuid = crypto.randomUUID();
    const storagePath = `public-apply/${job.id}/${uuid}.pdf`;
    const thumbPath = `public-apply/${job.id}/${uuid}_thumb.jpg`;
    try {
      const { client, bucket } = getBucketTarget(PDF_BUCKET_NAME);

      const [uploadUrl, thumbUploadUrl] = await Promise.all([
        getSignedUrl(
          client,
          new PutObjectCommand({
            Bucket: bucket,
            Key: storagePath,
            ContentType: 'application/pdf',
            ContentLength: Math.floor(fileSize),
          }),
          { expiresIn: PRESIGN_EXPIRES_SECONDS }
        ),
        getSignedUrl(
          client,
          new PutObjectCommand({ Bucket: bucket, Key: thumbPath, ContentType: 'image/jpeg' }),
          { expiresIn: PRESIGN_EXPIRES_SECONDS }
        ),
      ]);

      return NextResponse.json({ uploadUrl, storagePath, thumbUploadUrl, thumbPath });
    } catch (presignErr) {
      console.error('[public-apply:presign]', presignErr);
      return NextResponse.json({ error: 'Failed to prepare upload' }, { status: 500 });
    }
  }

  if (body.action === 'submit') {
    if (!body.gdprConsent) {
      return NextResponse.json({ error: 'GDPR consent is required' }, { status: 400 });
    }
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const storagePath = typeof body.storagePath === 'string' ? body.storagePath.trim() : '';
    const rawThumbPath = typeof body.thumbnailPath === 'string' ? body.thumbnailPath.trim() : '';
    const expectedPrefix = `public-apply/${job.id}/`;

    if (!fileName || !storagePath.startsWith(expectedPrefix) || storagePath.includes('..')) {
      return NextResponse.json({ error: 'Invalid submission payload' }, { status: 400 });
    }
    if (rawThumbPath && (!rawThumbPath.startsWith(expectedPrefix) || rawThumbPath.includes('..'))) {
      return NextResponse.json({ error: 'Invalid thumbnailPath' }, { status: 400 });
    }

    const safeAnswers = Array.isArray(body.answers)
      ? body.answers
          .slice(0, 20)
          .filter((a) => a && typeof a === 'object')
          .map((a) => ({
            question: typeof (a as { question?: unknown }).question === 'string'
              ? (a as { question: string }).question.slice(0, 500)
              : '',
            answer: typeof (a as { answer?: unknown }).answer === 'string'
              ? (a as { answer: string }).answer.slice(0, 2000)
              : '',
          }))
      : [];
    const safeFlags = Array.isArray(body.securityFlags)
      ? body.securityFlags
          .slice(0, 20)
          .filter((f): f is SecurityFlag => Boolean(f && typeof f === 'object'))
      : [];

    const { data: doc, error: insErr } = await db
      .from('documents')
      .insert({
        user_id: job.user_id,
        file_name: fileName,
        storage_path: storagePath,
        thumbnail_path: rawThumbPath || null,
        status: 'processing',
        stage: 'new',
        job_profile_id: job.id,
        file_hash: body.fileHash ?? null,
        cv_version: 1,
        screening_answers: safeAnswers,
        security_flags: safeFlags,
        ocr_used: !!body.ocrUsed,
      })
      .select('id')
      .single();

    if (insErr || !doc) {
      console.error('[public-apply:submit]', insErr);
      return NextResponse.json({ error: 'Failed to save application' }, { status: 500 });
    }

    // Attempt AI extraction using the job owner's AI settings; fall back gracefully if unconfigured
    const rawText = sanitizeText(typeof body.text === 'string' ? body.text : '');
    if (rawText.length > 0) {
      try {
        const aiSettings = await getUserAiSettings(job.user_id);
        if (hasConfiguredAiKey(aiSettings)) {
          const { data: campos, modelUsed } = await callAiWithFallback<CamposCV>(aiSettings, {
            systemMessage: 'You are a recruitment assistant. Extract structured CV fields as pure JSON only.',
            prompt: `Extract JSON fields: {"fullName":string|null,"email":string|null,"phone":string|null,"yearsExperience":number|null,"educationLevel":string|null,"skills":string[],"summary":string|null}\n\n${rawText.slice(0, 12000)}`,
            temperature: 0.1,
            maxTokens: 700,
          });
          await db
            .from('documents')
            .update({ campos, status: 'done' })
            .eq('id', doc.id);
          await logAiOperation(db, {
            userId: job.user_id,
            candidateId: doc.id,
            jobProfileId: job.id,
            operationType: AiOperationType.PUBLIC_CLASSIFICATION,
            status: AiLogStatus.SUCCESS,
            modelName: modelUsed,
            promptVersion: '1.0-public-gdpr',
            parameters: { textLength: rawText.length },
          });
        } else {
          await db.from('documents').update({ status: 'pending' }).eq('id', doc.id);
        }
      } catch (aiErr: unknown) {
        console.error('[public-apply:ai]', aiErr);
        try {
          await db.from('documents').update({ status: 'pending' }).eq('id', doc.id);
          await logAiOperation(db, {
            userId: job.user_id,
            candidateId: doc.id,
            jobProfileId: job.id,
            operationType: AiOperationType.PUBLIC_CLASSIFICATION,
            status: AiLogStatus.ERROR,
            modelName: 'unknown',
            promptVersion: '1.0-public-gdpr',
            parameters: { error: aiErr instanceof Error ? aiErr.message : 'Unknown error' },
          });
        } catch (logErr) {
          console.error('[public-apply:log]', logErr);
        }
      }
    } else {
      await db.from('documents').update({ status: 'pending' }).eq('id', doc.id);
    }

    return NextResponse.json({ id: doc.id, ok: true });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
