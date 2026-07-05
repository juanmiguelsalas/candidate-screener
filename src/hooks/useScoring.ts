import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, JobProfileRow } from "../lib/supabase";

const MAX_CANDIDATES_PER_RUN = 200;

export function useScoring(session: Session | null, jobOpening: JobProfileRow | null, onScored?: () => void) {
  const [isScoring, setIsScoring] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);

  async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<PromiseSettledResult<T>[]> {
    const results: PromiseSettledResult<T>[] = [];
    for (let i = 0; i < tasks.length; i += concurrency) {
      const batch = tasks.slice(i, i + concurrency).map((t) => t());
      results.push(...(await Promise.allSettled(batch)));
    }
    return results;
  }

  async function handleCalculateScores(force = false, candidateIds?: string[]) {
    if (!jobOpening || !session) return;
    setScoringError(null);
    setIsScoring(true);

    // Fetch candidates
    let query = supabase.from("documents").select("id, file_name, campos")
      .eq("user_id", session.user.id).eq("status", "done").eq("job_profile_id", jobOpening.id);

    if (candidateIds && candidateIds.length > 0) {
      query = query.in("id", candidateIds);
    }

    const { data: docs } = await query;
    const list = docs ?? [];

    // Fetch existing scores to check which candidates already have a completed score
    const { data: existingScoresData } = await supabase.from("candidate_scores")
      .select("candidate_id, status, puntaje")
      .eq("job_profile_id", jobOpening.id)
      .eq("user_id", session.user.id);
    
    const existingScoresMap = new Map<string, { status: string; puntaje: number | null }>();
    (existingScoresData ?? []).forEach((row) => {
      existingScoresMap.set(row.candidate_id, { status: row.status, puntaje: row.puntaje });
    });

    const candidatesToScore = list.filter((doc) => {
      if (force) return true;
      const existing = existingScoresMap.get(doc.id);
      if (!existing) return true;
      if (existing.status === "error" || existing.puntaje === null) return true;
      return false;
    });

    if (candidatesToScore.length === 0) {
      setIsScoring(false);
      onScored?.();
      return;
    }

    if (candidatesToScore.length > MAX_CANDIDATES_PER_RUN) {
      setScoringError(`Too many candidates to score (${candidatesToScore.length}). Maximum ${MAX_CANDIDATES_PER_RUN} per scoring run.`);
      setIsScoring(false);
      return;
    }

    const tasks = candidatesToScore.map((doc) => () =>
      supabase.functions.invoke("score-candidate", {
        body: { candidate_id: doc.id, job_profile_id: jobOpening.id, force },
      })
    );

    const settled = await runPool(tasks, 5);
    const failedNames: string[] = [];
    settled.forEach((result, i) => {
      const rejected = result.status === "rejected" || (result.status === "fulfilled" && result.value.error);
      if (rejected) {
        const doc = candidatesToScore[i];
        failedNames.push(doc.campos?.fullName || doc.file_name);
      }
    });

    setIsScoring(false);
    if (failedNames.length > 0) {
      setScoringError(`${failedNames.length} candidate(s) could not be scored: ${failedNames.join(", ")}.`);
    }
    onScored?.();
  }

  return {
    isScoring,
    scoringError,
    handleCalculateScores,
  };
}
