import { NextResponse } from 'next/server';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireSessionUser } from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

const MAX_SIGNED_URL_SECONDS = 3600;

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      bucket?: string;
      path?: string;
      expiresIn?: number;
    };

    const bucketName = body.bucket ?? '';
    const path = body.path ?? '';
    const requestedExpiry = typeof body.expiresIn === 'number' ? body.expiresIn : 300;
    const expiresIn = Math.max(30, Math.min(requestedExpiry, MAX_SIGNED_URL_SECONDS));

    if (!isSafeStoragePath(path)) {
      return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 });
    }

    const { client, bucket } = getBucketTarget(bucketName);
    const command = new GetObjectCommand({ Bucket: bucket, Key: path });
    const signedUrl = await getSignedUrl(client, command, { expiresIn });

    return NextResponse.json({ signedUrl });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to sign URL';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
