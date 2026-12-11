import { NextResponse } from 'next/server';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const MAX_SIGNED_URL_SECONDS = 3600;

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { bucket?: string; path?: string; expiresIn?: number };
  try {
    body = (await req.json()) as { bucket?: string; path?: string; expiresIn?: number };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const bucketName = typeof body.bucket === 'string' ? body.bucket : '';
    const path = typeof body.path === 'string' ? body.path : '';
    const requestedExpiry =
      typeof body.expiresIn === 'number' && Number.isFinite(body.expiresIn)
        ? body.expiresIn
        : 300;
    const expiresIn = Math.max(30, Math.min(requestedExpiry, MAX_SIGNED_URL_SECONDS));

    if (!isSafeStoragePath(path)) {
      return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 });
    }

    // Strict owner || admin check
    if (!path.startsWith(`${user.id}/`)) {
      const role = await getUserProfileRole(user.id);
      if (role !== 'admin') {
        const db = getServiceBackend();
        const isMedia = bucketName === 'candidate-media';
        let isOwner = false;

        if (isMedia) {
          const { data: media } = await db
            .from('candidate_media')
            .select('user_id')
            .eq('storage_path', path)
            .maybeSingle();
          isOwner = media?.user_id === user.id;
        } else {
          // Use separate parameterized queries to avoid PostgREST filter injection
          const { data: docByPath } = await db
            .from('documents')
            .select('user_id')
            .eq('storage_path', path)
            .maybeSingle();
          const { data: docByThumb } = docByPath
            ? { data: docByPath }
            : await db
                .from('documents')
                .select('user_id')
                .eq('thumbnail_path', path)
                .maybeSingle();
          isOwner = docByThumb?.user_id === user.id;
        }

        if (!isOwner) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      }
    }

    const { client, bucket } = getBucketTarget(bucketName);
    const command = new GetObjectCommand({ Bucket: bucket, Key: path });
    const signedUrl = await getSignedUrl(client, command, { expiresIn });

    return NextResponse.json({ signedUrl });
  } catch (err: unknown) {
    console.error('[signed-url]', err);
    return NextResponse.json({ error: 'Failed to sign URL' }, { status: 500 });
  }
}
