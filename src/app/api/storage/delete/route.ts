import { NextResponse } from 'next/server';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getUserProfileRole, requireSessionUser } from '../../../../lib/server-auth';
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

    const bucketName = body.bucket ?? '';
    const paths = Array.isArray(body.paths) ? body.paths : [];
    const role = await getUserProfileRole(user.id);
    const isAdmin = role === 'admin';
    const isTeamMember = role === 'admin' || role === 'recruiter';

    const { client, bucket } = getBucketTarget(bucketName);

    for (const path of paths) {
      if (!isSafeStoragePath(path)) {
        return NextResponse.json({ error: `Invalid path: ${path}` }, { status: 400 });
      }
      const isOwner = path.startsWith(`${user.id}/`);
      const canDelete =
        isOwner || isAdmin || (bucketName === 'candidate-media' && isTeamMember);
      if (!canDelete) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: path }));
    }

    return NextResponse.json({ deleted: paths.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete objects';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
