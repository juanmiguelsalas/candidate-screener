import { NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireSessionUser } from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const UPLOAD_EXPIRES_SECONDS = 300;
const ALLOWED_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'application/octet-stream',
]);

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      bucket?: string;
      path?: string;
      contentType?: string;
    };

    const bucketName = typeof body.bucket === 'string' ? body.bucket : '';
    const path = typeof body.path === 'string' ? body.path : '';
    const contentType =
      typeof body.contentType === 'string' && body.contentType.trim()
        ? body.contentType.trim()
        : 'application/octet-stream';

    if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
      return NextResponse.json({ error: 'Unsupported content type' }, { status: 400 });
    }

    const isAllowedPath =
      path.startsWith(`${user.id}/`) ||
      (bucketName === 'pdfs' && path.startsWith(`media/${user.id}/`));
    if (!isSafeStoragePath(path) || !isAllowedPath) {
      return NextResponse.json({ error: 'Invalid or unauthorized storage path' }, { status: 403 });
    }

    const { client, bucket } = getBucketTarget(bucketName);
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: path,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn: UPLOAD_EXPIRES_SECONDS });
    return NextResponse.json({ uploadUrl, path });
  } catch (err: unknown) {
    console.error('[presign-upload]', err);
    return NextResponse.json({ error: 'Failed to create upload URL' }, { status: 500 });
  }
}
