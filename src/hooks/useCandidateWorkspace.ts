import { useCallback, useEffect, useRef, useState } from "react";
import {
  supabase,
  type ScorecardRow,
  type ScorecardCriterion,
  type ScorecardRecommendation,
  type StageEventRow,
  type InterviewGuideRow,
  type CvVersionRow,
} from "../lib/supabase";

/** Load and mutate scorecards, stage timeline, AI guide, and CV versions for one candidate. */
export function useCandidateWorkspace(
  candidateId: string,
  jobProfileId: string | null,
  providedUserId?: string
) {
  const [resolvedUserId, setResolvedUserId] = useState(providedUserId ?? "");
  const [scorecards, setScorecards] = useState<ScorecardRow[]>([]);
  const [stageEvents, setStageEvents] = useState<StageEventRow[]>([]);
  const [interviewGuide, setInterviewGuide] = useState<InterviewGuideRow | null>(null);
  const [cvVersions, setCvVersions] = useState<CvVersionRow[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [generatingGuide, setGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [savingScorecard, setSavingScorecard] = useState(false);

  const activeKeyRef = useRef<string>("");
  activeKeyRef.current = `${candidateId ?? ""}:${jobProfileId ?? ""}`;

  const loadWorkspace = useCallback(async () => {
    const requestKey = `${candidateId ?? ""}:${jobProfileId ?? ""}`;
    if (!candidateId) {
      setStageEvents([]);
      setCvVersions([]);
      setScorecards([]);
      setInterviewGuide(null);
      return;
    }
    setLoadingWorkspace(true);

    try {
      const [eventsRes, versionsRes, scorecardsRes, guideRes] = await Promise.all([
        supabase
          .from("candidate_stage_events")
          .select("*")
          .eq("candidate_id", candidateId)
          .order("created_at", { ascending: false }),
        supabase
          .from("cv_versions")
          .select("*")
          .eq("candidate_id", candidateId)
          .order("version_number", { ascending: false }),
        jobProfileId
          ? supabase
              .from("candidate_scorecards")
              .select("*, profiles!user_id ( name, email )")
              .eq("candidate_id", candidateId)
              .eq("job_profile_id", jobProfileId)
          : Promise.resolve({ data: [], error: null }),
        jobProfileId
          ? supabase
              .from("interview_guides")
              .select("*")
              .eq("candidate_id", candidateId)
              .eq("job_profile_id", jobProfileId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (activeKeyRef.current !== requestKey) {
        return;
      }

      setStageEvents(eventsRes.error ? [] : ((eventsRes.data as StageEventRow[]) ?? []));
      setCvVersions(versionsRes.error ? [] : ((versionsRes.data as CvVersionRow[]) ?? []));
      setScorecards(scorecardsRes.error ? [] : ((scorecardsRes.data as ScorecardRow[]) ?? []));
      setInterviewGuide(guideRes.error ? null : ((guideRes.data as InterviewGuideRow | null) ?? null));
    } catch (err) {
      console.error("[useCandidateWorkspace] loadWorkspace failed:", err);
    } finally {
      if (activeKeyRef.current === requestKey) {
        setLoadingWorkspace(false);
      }
    }
  }, [candidateId, jobProfileId]);

  useEffect(() => {
    if (providedUserId) {
      setResolvedUserId(providedUserId);
      return;
    }
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled && data?.session?.user?.id) {
          setResolvedUserId(data.session.user.id);
        }
      })
      .catch((err) => {
        console.error("[useCandidateWorkspace] getSession failed:", err);
      });
    return () => {
      cancelled = true;
    };
  }, [providedUserId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function saveScorecard(params: {
    criteria: ScorecardCriterion[];
    recommendation: ScorecardRecommendation;
    summary: string;
  }) {
    if (!jobProfileId || !resolvedUserId) {
      return false;
    }
    setSavingScorecard(true);
    try {
      const { data, error } = await supabase
        .from("candidate_scorecards")
        .upsert(
          {
            candidate_id: candidateId,
            job_profile_id: jobProfileId,
            user_id: resolvedUserId,
            criteria: params.criteria,
            overall_recommendation: params.recommendation,
            summary: params.summary.trim() || null,
          },
          { onConflict: "candidate_id,job_profile_id,user_id" }
        )
        .select("*, profiles!user_id ( name, email )")
        .single();

      if (error || !data) {
        return false;
      }

      const saved = data as ScorecardRow;
      setScorecards((prev) => {
        const idx = prev.findIndex((s) => s.user_id === resolvedUserId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      return true;
    } catch (err) {
      console.error("[useCandidateWorkspace] saveScorecard failed:", err);
      return false;
    } finally {
      setSavingScorecard(false);
    }
  }

  async function generateGuide(lang: string, regenerate: "cached" | "force") {
    if (!jobProfileId) {
      return;
    }
    setGeneratingGuide(true);
    setGuideError(null);

    try {
      const res = await fetch("/api/functions/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: candidateId,
          job_profile_id: jobProfileId,
          force: regenerate === "force",
          lang,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        guide?: InterviewGuideRow;
        error?: string;
      };
      if (!res.ok || !json.guide) {
        setGuideError(json.error || `Failed to generate interview guide (${res.status})`);
        return;
      }
      setInterviewGuide(json.guide);
    } catch (err: unknown) {
      setGuideError(err instanceof Error ? err.message : "Failed to generate interview guide");
    } finally {
      setGeneratingGuide(false);
    }
  }

  return {
    resolvedUserId,
    scorecards,
    stageEvents,
    interviewGuide,
    cvVersions,
    loadingWorkspace,
    savingScorecard,
    generatingGuide,
    guideError,
    saveScorecard,
    generateGuide,
    refreshWorkspace: loadWorkspace,
  };
}
