import { NextResponse } from 'next/server';
import { getServiceBackend } from '../../../../lib/server-auth';

export const dynamic = 'force-dynamic';

/** List only job openings that opted into the public application portal. */
export async function GET() {
  const db = getServiceBackend();
  const { data, error } = await db
    .from('job_profiles')
    .select('id, titulo, requisitos, public_slug, screening_questions, created_at')
    .eq('is_public_apply', true)
    .not('public_slug', 'is', null)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ jobs: data ?? [] });
}
