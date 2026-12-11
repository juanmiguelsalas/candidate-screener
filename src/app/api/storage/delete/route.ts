import { NextResponse } from 'next/server';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getServiceBackend, getUserProfileRole, requireSessionUser } from '../../../../lib/server-auth';
import { getBucketTarget, isSafeStoragePath } from '../../../../lib/s3';

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      bucket?: string;
      paths?: string[];
    };

    const bucketName = typeof body.bucket === 'string' ? body.bucket : '';
    const paths = Array.isArray(body.paths) ? body.paths : [];
    const role = await getUserProfileRole(user.id);
    const isAdmin = role === 'admin';
    const db = isAdmin ? null : getServiceBackend();

    const { client, bucket } = getBucketTarget(bucketName);

    for (const path of paths) {
      if (typeof path !== 'string' || !isSafeStoragePath(path)) {
        return NextResponse.json({ error: 'Invalid storage path' }, { status: 400 });
      }
      let canDelete =
        isAdmin ||
        path.startsWith(`${user.id}/`) ||
        (bucketName === 'pdfs' && path.startsWith(`media/${user.id}/`));
      if (!canDelete && bucketName === 'candidate-media' && db) {
        const { data: media } = await db
          .from('candidate_media')
          .select('user_id')
          .eq('storage_path', path)
          .maybeSingle();
        canDelete = media?.user_id === user.id;
      }
      if (!canDelete) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: path }));
    }

    return NextResponse.json({ deleted: paths.length });
  } catch (err: unknown) {
    console.error('[storage-delete]', err);
    return NextResponse.json({ error: 'Failed to delete objects' }, { status: 500 });
  }
}
