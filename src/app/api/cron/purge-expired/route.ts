import { NextResponse } from 'next/server';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_INTERNAL_ERROR = 500;
const RETENTION_MONTHS = 6;
const PURGE_BATCH_LIMIT = 200;

/** Computes the UTC ISO cutoff timestamp for 6-month GDPR retention. */
function getRetentionCutoffIso(now = new Date()): string {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  return cutoff.toISOString();
}

async function deleteS3Batch(bucketName: string, keys: string[]): Promise<number> {
  if (keys.length === 0) {
    return 0;
  }

  let deleted = 0;
  try {
    const { client, bucket } = getBucketTarget(bucketName);
    for (const key of keys) {
      if (!isSafeStoragePath(key)) {
        continue;
      }
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      deleted += 1;
    }
  } catch (err) {
    console.error(`[purge-expired] S3 cleanup failed for ${bucketName}:`, err);
  }
  return deleted;
}

async function isAuthorizedPurgeRequest(req: Request): Promise<
  { ok: true } | { ok: false; status: number; error: string }
> {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization') || '';
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { ok: true };
  }

  const user = await requireSessionUser();
  if (!user) {
    return { ok: false, status: HTTP_UNAUTHORIZED, error: 'Unauthorized' };
  }

  const role = await getUserProfileRole(user.id);
  if (role !== 'admin') {
    return { ok: false, status: HTTP_FORBIDDEN, error: 'Admin role required' };
  }

  return { ok: true };
}

export async function POST(req: Request) {
  const auth = await isAuthorizedPurgeRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === 'true';
  const cutoffIso = getRetentionCutoffIso();
  const db = getServiceBackend();

  const { data: expiredDocs, error: fetchErr } = await db
    .from('documents')
    .select('id, storage_path, thumbnail_path')
    .lt('created_at', cutoffIso)
    .limit(PURGE_BATCH_LIMIT);

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: HTTP_INTERNAL_ERROR });
  }

  const docs = (expiredDocs ?? []) as Array<{
    id: string;
    storage_path: string | null;
    thumbnail_path: string | null;
  }>;

  if (dryRun || docs.length === 0) {
    return NextResponse.json({
      dryRun,
      cutoffIso,
      expiredCount: docs.length,
      deletedDocs: 0,
      deletedS3Objects: 0,
    });
  }

  const docIds = docs.map((d) => d.id);
  const [{ data: mediaRows, error: mediaErr }, { data: versionRows, error: versionErr }] =
    await Promise.all([
      db.from('candidate_media').select('storage_path').in('candidate_id', docIds),
      db.from('cv_versions').select('storage_path').in('candidate_id', docIds),
    ]);
  if (mediaErr || versionErr) {
    console.error('[purge-expired] related lookup failed:', { mediaErr, versionErr });
  }

  const { error: deleteErr } = await db.from('documents').delete().in('id', docIds);
  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: HTTP_INTERNAL_ERROR });
  }

  const versionKeys = (versionRows ?? [])
    .map((r) => (r as { storage_path?: string }).storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);
  const pdfKeys = [
    ...docs.flatMap((d) => [d.storage_path, d.thumbnail_path]),
    ...versionKeys,
  ].filter((p): p is string => typeof p === 'string' && p.length > 0);
  const mediaKeys = (mediaRows ?? [])
    .map((r) => (r as { storage_path?: string }).storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);

  const [deletedPdfs, deletedMedia] = await Promise.all([
    deleteS3Batch('pdfs', pdfKeys),
    deleteS3Batch('candidate-media', mediaKeys),
  ]);

  return NextResponse.json({
    dryRun: false,
    cutoffIso,
    expiredCount: docs.length,
    deletedDocs: docs.length,
    deletedS3Objects: deletedPdfs + deletedMedia,
  });
}
