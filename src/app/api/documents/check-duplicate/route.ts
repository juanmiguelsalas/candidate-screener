import { NextResponse } from 'next/server';
import { getServiceBackend, requireSessionUser } from '../../../../lib/server-auth';

interface CheckDuplicateBody {
  job_profile_id?: string;
  file_hash?: string;
  file_name?: string;
  emails?: string[];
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

  const jobProfileId = body.job_profile_id ?? '';
  const fileHash = body.file_hash ?? '';
  const fileName = body.file_name ?? '';
  const emails = Array.isArray(body.emails)
    ? body.emails.map((e) => e.trim().toLowerCase()).filter(Boolean)
    : [];

  if (!jobProfileId) {
    return NextResponse.json({ error: 'job_profile_id is required' }, { status: 400 });
  }

  const db = getServiceBackend();
  const { data: docs, error } = await db
    .from('documents')
    .select('id, file_name, file_hash, cv_version, stage, campos, storage_path')
    .eq('job_profile_id', jobProfileId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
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
    const byName = rows.find((r) => r.file_name === fileName);
    if (byName) {
      return NextResponse.json({ duplicate: byName, reason: 'filename' });
    }
  }

  return NextResponse.json({ duplicate: null, reason: null });
}
