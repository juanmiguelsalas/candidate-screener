import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeFunnelMetrics } from './analytics';
import type { CandidateScoreRow, DocumentRow, StageEventRow } from './supabase';

function makeCandidate(id: string, stage: DocumentRow['stage'], selected = false): DocumentRow {
  return {
    id,
    user_id: 'u1',
    file_name: `${id}.pdf`,
    storage_path: `u1/${id}.pdf`,
    thumbnail_path: null,
    status: 'done',
    campos: null,
    selected,
    stage,
    error_message: null,
    job_profile_id: 'job-1',
    file_hash: null,
    cv_version: 1,
    screening_answers: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

describe('computeFunnelMetrics', () => {
  it('computes stage counts, averages, and stage durations', () => {
    const candidates = [
      makeCandidate('c1', 'hired', true),
      makeCandidate('c2', 'interview', false),
      makeCandidate('c3', 'rejected', false),
    ];

    const scores: Record<string, CandidateScoreRow> = {
      c1: {
        id: 's1',
        user_id: 'u1',
        candidate_id: 'c1',
        job_profile_id: 'job-1',
        score: 80,
        strengths: null,
        flags: null,
        reasoning: null,
        status: 'done',
        error_message: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        is_human_reviewed: true,
        human_override_score: 90,
        reviewer_notes: null,
      },
      c2: {
        id: 's2',
        user_id: 'u1',
        candidate_id: 'c2',
        job_profile_id: 'job-1',
        score: 70,
        strengths: null,
        flags: null,
        reasoning: null,
        status: 'done',
        error_message: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        is_human_reviewed: false,
        human_override_score: null,
        reviewer_notes: null,
      },
    };

    const events: StageEventRow[] = [
      {
        id: 'e1',
        candidate_id: 'c1',
        user_id: 'u1',
        from_stage: null,
        to_stage: 'new',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'e2',
        candidate_id: 'c1',
        user_id: 'u1',
        from_stage: 'new',
        to_stage: 'hired',
        created_at: '2026-01-01T06:00:00Z',
      },
    ];

    const metrics = computeFunnelMetrics(candidates, scores, events);
    assert.equal(metrics.totalCandidates, 3);
    assert.equal(metrics.shortlistedCount, 1);
    assert.equal(metrics.hiredCount, 1);
    assert.equal(metrics.rejectedCount, 1);
    assert.equal(metrics.avgScore, 80);

    const newStage = metrics.stages.find((s) => s.stage === 'new');
    assert.equal(newStage?.avgHoursInStage, 6);
  });
});
