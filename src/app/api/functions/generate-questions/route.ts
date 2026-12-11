import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import { sanitizeText } from '../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../lib/ai-provider';
import { AiLogStatus, AiOperationType, logAiOperation } from '../../../../lib/ai-logging';
import type { InterviewQuestion } from '../../../../lib/supabase';

const MAX_QUESTIONS = 8;

interface GenerateQuestionsBody {
  candidate_id?: string;
  job_profile_id?: string;
  force?: boolean;
  lang?: string;
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: GenerateQuestionsBody;
  try {
    body = (await req.json()) as GenerateQuestionsBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const candidateId = typeof body.candidate_id === 'string' ? body.candidate_id.trim() : '';
  const jobProfileId = typeof body.job_profile_id === 'string' ? body.job_profile_id.trim() : '';
  const force = body.force === true;
  const lang = body.lang === 'it' ? 'it' : 'en';

  if (!candidateId || !jobProfileId) {
    return NextResponse.json(
      { error: 'candidate_id and job_profile_id are required' },
      { status: 400 }
    );
  }

  const db = getServiceBackend();
  const role = await getUserProfileRole(user.id);
  const isAdmin = role === 'admin';

  const [{ data: doc }, { data: job }, { data: score }] = await Promise.all([
    db.from('documents').select('id, user_id, campos').eq('id', candidateId).maybeSingle(),
    db.from('job_profiles').select('id, user_id, titulo, requisitos').eq('id', jobProfileId).maybeSingle(),
    db
      .from('candidate_scores')
      .select('puntaje, fortalezas, alertas, justificacion')
      .eq('candidate_id', candidateId)
      .eq('job_profile_id', jobProfileId)
      .maybeSingle(),
  ]);

  if (!doc || !job) {
    return NextResponse.json({ error: 'Candidate or job profile not found' }, { status: 404 });
  }

  if (!isAdmin && (doc.user_id !== user.id || job.user_id !== user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Return cached guide unless force=true
  if (!force) {
    const { data: existing } = await db
      .from('interview_guides')
      .select('*')
      .eq('candidate_id', candidateId)
      .eq('job_profile_id', jobProfileId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ guide: existing, cached: true });
    }
  }

  let aiSettings;
  try {
    aiSettings = await getUserAiSettings(user.id);
  } catch (err: unknown) {
    console.error('[generate-questions] settings lookup failed:', err);
    return NextResponse.json({ error: 'Failed to load AI settings' }, { status: 500 });
  }
  if (!hasConfiguredAiKey(aiSettings)) {
    return NextResponse.json({ error: 'Missing AI API Key in Settings' }, { status: 400 });
  }

  const responseLanguage = lang === 'it' ? 'Italian' : 'English';
  const systemMessage = `You are a senior technical recruiter preparing structured interview questions. Output pure JSON only in ${responseLanguage}.`;

  const prompt = `Generate 6 tailored interview questions for this candidate and job opening.
Focus on validating strengths, probing detected gaps/flags, and assessing behavioral fit. Ignore age, gender, and appearance.
Reply ONLY with JSON in ${responseLanguage}:
{"questions":[{"category":"technical"|"gap"|"behavioral","question":"<question text>","whatToLookFor":"<brief rubric>"}]}
<job_profile>
Title: ${sanitizeText(job.titulo)}
Requirements: ${sanitizeText(job.requisitos)}
</job_profile>
<score_summary>
Score: ${score?.puntaje ?? 'N/A'}
Strengths: ${sanitizeText(score?.fortalezas ?? '')}
Gaps/Flags: ${sanitizeText(score?.alertas ?? '')}
</score_summary>
<candidate>
${sanitizeText(JSON.stringify(doc.campos ?? {}, null, 2))}
</candidate>`;

  try {
    const { data: result, modelUsed } = await callAiWithFallback<{
      questions?: InterviewQuestion[];
    }>(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.3,
      maxTokens: 1024,
    });

    const questions = Array.isArray(result.questions)
      ? result.questions.slice(0, MAX_QUESTIONS)
      : [];

    const { data: saved, error: upsertErr } = await db
      .from('interview_guides')
      .upsert(
        {
          candidate_id: candidateId,
          job_profile_id: jobProfileId,
          user_id: user.id,
          questions,
          model_name: modelUsed,
        },
        { onConflict: 'candidate_id,job_profile_id' }
      )
      .select()
      .single();

    if (upsertErr) {
      console.error('[generate-questions] upsert failed:', upsertErr);
      return NextResponse.json({ error: 'Failed to save interview guide' }, { status: 500 });
    }

    await logAiOperation(db, {
      userId: user.id,
      candidateId,
      jobProfileId,
      operationType: AiOperationType.INTERVIEW_QUESTIONS,
      status: AiLogStatus.SUCCESS,
      modelName: modelUsed,
      promptVersion: '1.0',
      parameters: { questionCount: questions.length },
    });

    return NextResponse.json({ guide: saved, cached: false });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to generate interview guide';
    console.error('[generate-questions]', err);
    try {
      await logAiOperation(db, {
        userId: user.id,
        candidateId,
        jobProfileId,
        operationType: AiOperationType.INTERVIEW_QUESTIONS,
        status: AiLogStatus.ERROR,
        modelName: 'unknown',
        promptVersion: '1.0',
        parameters: { error: msg },
      });
    } catch (logErr) {
      console.error('[generate-questions] log error:', logErr);
    }
    return NextResponse.json({ error: 'Failed to generate interview guide' }, { status: 500 });
  }
}
