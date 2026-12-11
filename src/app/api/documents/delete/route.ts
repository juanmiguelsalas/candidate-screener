import { NextResponse } from 'next/server';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;

interface DeleteDocBody {
  id?: string;
}

/** Deletes a list of S3 keys from a bucket, ignoring individual failures. */
async function deleteS3Keys(bucketName: string, paths: string[]) {
  if (paths.length === 0) {
    return;
  }

  try {
    const { client, bucket } = getBucketTarget(bucketName);
    for (const path of paths) {
      if (!isSafeStoragePath(path)) {
        continue;
      }
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: path }));
    }
  } catch (err) {
    console.error(`[delete-doc] S3 cleanup failed for ${bucketName}:`, err);
  }
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: HTTP_UNAUTHORIZED });
  }

  let body: DeleteDocBody;
  try {
    body = (await req.json()) as DeleteDocBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: HTTP_BAD_REQUEST });
  }

  const docId = typeof body.id === 'string' ? body.id.trim() : '';
  if (!docId) {
    return NextResponse.json({ error: 'Document id is required' }, { status: HTTP_BAD_REQUEST });
  }

  const db = getServiceBackend();
  const { data: doc, error: fetchErr } = await db
    .from('documents')
    .select('id, user_id, storage_path, thumbnail_path')
    .eq('id', docId)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: HTTP_INTERNAL_ERROR });
  }

  if (!doc) {
    return NextResponse.json({ error: 'Document not found' }, { status: HTTP_NOT_FOUND });
  }

  if (doc.user_id !== user.id) {
    const role = await getUserProfileRole(user.id);
    if (role !== 'admin') {
      console.warn('[delete-doc] Forbidden:', { docUserId: doc.user_id, userId: user.id, role });
      return NextResponse.json(
        { error: 'Only the uploader or an admin can delete this document.' },
        { status: HTTP_FORBIDDEN }
      );
    }
  }

  const [{ data: mediaRows }, { data: versionRows }] = await Promise.all([
    db.from('candidate_media').select('storage_path').eq('candidate_id', docId),
    db.from('cv_versions').select('storage_path').eq('candidate_id', docId),
  ]);

  // Delete DB row first via service_role so cascades succeed and S3 is never orphaned on DB error.
  const { error: deleteErr } = await db.from('documents').delete().eq('id', docId);
  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: HTTP_INTERNAL_ERROR });
  }

  const versionKeys = (versionRows ?? [])
    .map((r) => (r as { storage_path?: string }).storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);
  const pdfKeys = [doc.storage_path, doc.thumbnail_path, ...versionKeys].filter(
    (p): p is string => typeof p === 'string' && p.length > 0
  );
  const mediaKeys = (mediaRows ?? [])
    .map((r) => (r as { storage_path?: string }).storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);

  await Promise.all([
    deleteS3Keys('pdfs', pdfKeys),
    deleteS3Keys('candidate-media', mediaKeys),
  ]);

  return NextResponse.json({ deleted: true });
}
