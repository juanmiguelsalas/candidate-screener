import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

export async function GET(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: HTTP_UNAUTHORIZED });
  }

  const url = new URL(req.url);
  const candidateId = (url.searchParams.get('id') ?? '').trim();
  if (!candidateId) {
    return NextResponse.json({ error: 'Candidate id is required' }, { status: HTTP_BAD_REQUEST });
  }

  const db = getServiceBackend();
  const { data: doc, error: docErr } = await db
    .from('documents')
    .select('id, user_id, file_name, status, stage, campos, screening_answers, cv_version, created_at, updated_at')
    .eq('id', candidateId)
    .maybeSingle();

  if (docErr || !doc) {
    return NextResponse.json({ error: 'Candidate not found' }, { status: HTTP_NOT_FOUND });
  }

  if (doc.user_id !== user.id) {
    const role = await getUserProfileRole(user.id);
    if (role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: HTTP_FORBIDDEN });
    }
  }

  const [scoresRes, notesRes, scorecardsRes, eventsRes, aiLogsRes] = await Promise.all([
    db.from('candidate_scores').select('job_profile_id, puntaje, fortalezas, alertas, justificacion, is_human_reviewed, human_override_score, reviewer_notes, created_at, updated_at').eq('candidate_id', candidateId),
    db.from('candidate_notes').select('content, created_at').eq('candidate_id', candidateId),
    db.from('candidate_scorecards').select('job_profile_id, criteria, overall_recommendation, summary, created_at').eq('candidate_id', candidateId),
    db.from('candidate_stage_events').select('from_stage, to_stage, created_at').eq('candidate_id', candidateId),
    db.from('ai_model_logs').select('operation_type, status, model_name, prompt_version, created_at').eq('candidate_id', candidateId),
  ]);

  const queryErr =
    scoresRes.error || notesRes.error || scorecardsRes.error || eventsRes.error || aiLogsRes.error;
  if (queryErr) {
    return NextResponse.json({ error: queryErr.message }, { status: 500 });
  }

  const dossier = {
    exportedAt: new Date().toISOString(),
    gdprBasis: 'Articles 15 & 20 (Right of Access & Data Portability)',
    candidate: doc,
    scores: scoresRes.data ?? [],
    notes: notesRes.data ?? [],
    scorecards: scorecardsRes.data ?? [],
    stageHistory: eventsRes.data ?? [],
    aiProcessingLogs: aiLogsRes.data ?? [],
  };

  return new NextResponse(JSON.stringify(dossier, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="gdpr-dsar-${candidateId}.json"`,
    },
  });
}
