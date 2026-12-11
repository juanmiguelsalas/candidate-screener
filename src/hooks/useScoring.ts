import { useState } from "react";
import { supabase, JobProfileRow, type Session } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";

const MAX_CANDIDATES_PER_RUN = 200;

export function useScoring(session: Session | null, jobOpening: JobProfileRow | null, onScored?: () => void) {
  const [isScoring, setIsScoring] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);
  const { t, language } = useLanguage();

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

    try {
      let query = supabase.from("documents").select("id, file_name, campos")
        .eq("status", "done").eq("job_profile_id", jobOpening.id);

      if (candidateIds && candidateIds.length > 0) {
        query = query.in("id", candidateIds);
      }

      const { data: docs, error: docsErr } = await query;
      if (docsErr) {
        setScoringError(docsErr.message);
        return;
      }
      const list = docs ?? [];

      const { data: existingScoresData, error: scoresErr } = await supabase.from("candidate_scores")
        .select("candidate_id, status, puntaje")
        .eq("job_profile_id", jobOpening.id);
      if (scoresErr) {
        setScoringError(scoresErr.message);
        return;
      }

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
        onScored?.();
        return;
      }

      if (candidatesToScore.length > MAX_CANDIDATES_PER_RUN) {
        setScoringError(t("tooManyCandidatesError", { max: MAX_CANDIDATES_PER_RUN }));
        return;
      }

      const tasks = candidatesToScore.map((doc) => () =>
        supabase.functions.invoke("score-candidate", {
          body: { candidate_id: doc.id, job_profile_id: jobOpening.id, force, lang: language },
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

      if (failedNames.length > 0) {
        setScoringError(`${failedNames.length} ${t("scoreErrorText")} ${failedNames.join(", ")}.`);
      }
      onScored?.();
    } catch (err: unknown) {
      setScoringError(err instanceof Error ? err.message : "Scoring failed");
    } finally {
      setIsScoring(false);
    }
  }

  return {
    isScoring,
    scoringError,
    handleCalculateScores,
  };
}

