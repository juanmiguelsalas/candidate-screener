import {
  PIPELINE_STAGES,
  type CandidateScoreRow,
  type DocumentRow,
  type PipelineStage,
  type StageEventRow,
} from './supabase';

export interface StageMetric {
  stage: PipelineStage;
  label: string;
  color: string;
  count: number;
  conversionPct: number | null;
  avgHoursInStage: number | null;
}

export interface FunnelMetrics {
  totalCandidates: number;
  shortlistedCount: number;
  hiredCount: number;
  rejectedCount: number;
  avgScore: number | null;
  stages: StageMetric[];
}

const MS_PER_HOUR = 1000 * 60 * 60;

/** Compute funnel counts, stage conversions, and average stage durations. */
export function computeFunnelMetrics(
  candidates: DocumentRow[],
  scores: Record<string, CandidateScoreRow>,
  events: StageEventRow[]
): FunnelMetrics {
  const stageCounts = new Map<PipelineStage, number>();
  for (const s of PIPELINE_STAGES) {
    stageCounts.set(s.value, 0);
  }

  let shortlistedCount = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  for (const c of candidates) {
    stageCounts.set(c.stage, (stageCounts.get(c.stage) ?? 0) + 1);
    if (c.selected) {
      shortlistedCount += 1;
    }
    const sc = scores[c.id];
    const effective = sc?.human_override_score ?? sc?.score;
    if (typeof effective === 'number') {
      scoreSum += effective;
      scoreCount += 1;
    }
  }

  // Group stage events by candidate to calculate time spent in each stage
  const eventsByCandidate = new Map<string, StageEventRow[]>();
  for (const ev of events) {
    const list = eventsByCandidate.get(ev.candidate_id) ?? [];
    list.push(ev);
    eventsByCandidate.set(ev.candidate_id, list);
  }

  const stageDurations = new Map<PipelineStage, number[]>();
  for (const list of eventsByCandidate.values()) {
    const sorted = [...list].sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
    });
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      const tCur = new Date(current.created_at).getTime();
      const tNext = new Date(next.created_at).getTime();
      if (!Number.isFinite(tCur) || !Number.isFinite(tNext)) {
        continue;
      }
      const hours = (tNext - tCur) / MS_PER_HOUR;
      if (hours >= 0) {
        const arr = stageDurations.get(current.to_stage) ?? [];
        arr.push(hours);
        stageDurations.set(current.to_stage, arr);
      }
    }
  }

  const totalCandidates = candidates.length;
  const stages: StageMetric[] = PIPELINE_STAGES.map((s) => {
    const count = stageCounts.get(s.value) ?? 0;
    const conversionPct =
      totalCandidates > 0 ? Math.round((count / totalCandidates) * 100) : null;
    const durations = stageDurations.get(s.value) ?? [];
    const avgHoursInStage =
      durations.length > 0
        ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10
        : null;

    return {
      stage: s.value,
      label: s.label,
      color: s.color,
      count,
      conversionPct,
      avgHoursInStage,
    };
  });

  return {
    totalCandidates,
    shortlistedCount,
    hiredCount: stageCounts.get('hired') ?? 0,
    rejectedCount: stageCounts.get('rejected') ?? 0,
    avgScore: scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : null,
    stages,
  };
}
