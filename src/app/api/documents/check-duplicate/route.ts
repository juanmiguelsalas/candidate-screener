import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';

interface CheckDuplicateBody {
  job_profile_id?: string;
  file_hash?: string;
  file_name?: string;
  emails?: unknown[];
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: CheckDuplicateBody;
  try {
    body = (await req.json()) as CheckDuplicateBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const jobProfileId = typeof body.job_profile_id === 'string' ? body.job_profile_id.trim() : '';
  const fileHash = typeof body.file_hash === 'string' ? body.file_hash.trim() : '';
  const fileName = typeof body.file_name === 'string' ? body.file_name.trim() : '';
  const emails = Array.isArray(body.emails)
    ? body.emails
        .filter((e): e is string => typeof e === 'string')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];

  if (!jobProfileId) {
    return NextResponse.json({ error: 'job_profile_id is required' }, { status: 400 });
  }

  const db = getServiceBackend();
  const { data: job, error: jobErr } = await db
    .from('job_profiles')
    .select('id, user_id')
    .eq('id', jobProfileId)
    .maybeSingle();

  if (jobErr || !job) {
    return NextResponse.json({ error: 'Job profile not found' }, { status: 404 });
  }

  if (job.user_id !== user.id) {
    const role = await getUserProfileRole(user.id);
    if (role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const { data: docs, error } = await db
    .from('documents')
    .select('id, file_name, file_hash, cv_version, stage, campos, storage_path')
    .eq('job_profile_id', jobProfileId);

  if (error) {
    console.error('[check-duplicate]', error);
    return NextResponse.json({ error: 'Failed to check duplicates' }, { status: 500 });
  }

  const rows = (docs ?? []) as Array<{
    id: string;
    file_name: string;
    file_hash: string | null;
    cv_version: number | null;
    stage: string;
    campos: { email?: string | null; fullName?: string | null } | null;
    storage_path: string;
  }>;

  if (fileHash) {
    const byHash = rows.find((r) => r.file_hash === fileHash);
    if (byHash) {
      return NextResponse.json({ duplicate: byHash, reason: 'hash' });
    }
  }

  if (emails.length > 0) {
    const byEmail = rows.find((r) => {
      const docEmail = r.campos?.email?.trim().toLowerCase();
      return Boolean(docEmail && emails.includes(docEmail));
    });
    if (byEmail) {
      return NextResponse.json({ duplicate: byEmail, reason: 'email' });
    }
  }

  if (fileName) {
    const normalizedName = fileName.toLowerCase();
    const byName = rows.find((r) => r.file_name?.trim().toLowerCase() === normalizedName);
    if (byName) {
      return NextResponse.json({ duplicate: byName, reason: 'filename' });
    }
  }

  return NextResponse.json({ duplicate: null, reason: null });
}
