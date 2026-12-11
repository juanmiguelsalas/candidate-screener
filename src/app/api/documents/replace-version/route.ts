import { NextResponse } from 'next/server';
import { getServiceBackend, requireSessionUser } from '../../../../lib/server-auth';

interface ReplaceVersionBody {
  candidate_id?: string;
  file_name?: string;
  storage_path?: string;
  thumbnail_path?: string | null;
  file_hash?: string | null;
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: ReplaceVersionBody;
  try {
    body = (await req.json()) as ReplaceVersionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { candidate_id, file_name, storage_path, thumbnail_path, file_hash } = body;
  if (!candidate_id || !file_name || !storage_path) {
    return NextResponse.json(
      { error: 'candidate_id, file_name, and storage_path are required' },
      { status: 400 }
    );
  }

  const db = getServiceBackend();
  const { data: current, error: fetchErr } = await db
    .from('documents')
    .select('id, file_name, storage_path, file_hash, cv_version, campos')
    .eq('id', candidate_id)
    .maybeSingle();

  if (fetchErr || !current) {
    return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
  }

  const currentVersion = (current.cv_version as number | null) ?? 1;

  // Archive current CV into cv_versions before overwriting
  const { error: archiveErr } = await db.from('cv_versions').insert({
    candidate_id,
    version_number: currentVersion,
    file_name: current.file_name,
    storage_path: current.storage_path,
    file_hash: current.file_hash ?? null,
    campos: current.campos ?? null,
    uploaded_by: user.id,
  });

  if (archiveErr) {
    return NextResponse.json({ error: archiveErr.message }, { status: 500 });
  }

  // Update document in place while preserving stage, seleccionado, notes, and scorecards
  const nextVersion = currentVersion + 1;
  const { error: updateErr } = await db
    .from('documents')
    .update({
      file_name,
      storage_path,
      thumbnail_path: thumbnail_path ?? null,
      file_hash: file_hash ?? null,
      cv_version: nextVersion,
      status: 'processing',
      error_message: null,
    })
    .eq('id', candidate_id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ candidate_id, cv_version: nextVersion });
}
