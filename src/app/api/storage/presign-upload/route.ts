import { NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireSessionUser } from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const UPLOAD_EXPIRES_SECONDS = 300;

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

    const bucketName = body.bucket ?? '';
    const path = body.path ?? '';
    const contentType = body.contentType || 'application/octet-stream';

    if (!isSafeStoragePath(path) || !path.startsWith(`${user.id}/`)) {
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
    const message = err instanceof Error ? err.message : 'Failed to create upload URL';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
