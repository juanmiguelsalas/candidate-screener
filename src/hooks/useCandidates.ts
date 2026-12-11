import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow, CandidateNoteRow, PipelineStage, mapScoreRow, mapDocumentRow } from "../lib/supabase";

export interface CandidateFilters {
  searchQuery: string;
  experienceMin: number | null;
  experienceMax: number | null;
  educationLevels: string[];
  stages: PipelineStage[];
  scoreMin: number | null;
  scoreMax: number | null;
}

export const EMPTY_FILTERS: CandidateFilters = {
  searchQuery: "",
  experienceMin: null,
  experienceMax: null,
  educationLevels: [],
  stages: [],
  scoreMin: null,
  scoreMax: null,
};

export type SortField = "name" | "score" | "experience" | "education" | "stage" | "date" | "updated" | "notes";
export type SortDir = "asc" | "desc";

export function useCandidates(
  userId: string,
  refreshKey: number,
  jobOpening: JobProfileRow | null,
  selectedOnly: boolean,
  onDelete?: (id: string) => void,
  filters: CandidateFilters = EMPTY_FILTERS,
  sortField: SortField = "date",
  sortDir: SortDir = "desc"
) {
  const [candidates, setCandidates] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
  const [loading, setLoading] = useState(true);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const photosRef = useRef<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});

  const pdfUrlRef = useRef<Record<string, string>>({});
  const pdfUrlTsRef = useRef<Record<string, number>>({});
  const thumbTsRef = useRef<Record<string, number>>({});
  const thumbErrRef = useRef<Record<string, boolean>>({});

  // Notes state
  const [notes, setNotes] = useState<Record<string, CandidateNoteRow[]>>({});
  const [noteCounts, setNoteCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!jobOpening) {
      setCandidates([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    supabase
      .from("documents")
      .select("id, file_name, status, thumbnail_path, campos, created_at, updated_at, error_message, storage_path, user_id, seleccionado, stage, job_profile_id")
      .eq("job_profile_id", jobOpening.id)
      .order("created_at", { ascending: false })
    .then(
      ({ data, error }) => {
        if (!cancelled) {
          if (error) {
            setCandidatesError(error.message);
            setCandidates([]);
          } else {
            setCandidatesError(null);
            const rows = (data ?? []) as Record<string, unknown>[];
            setCandidates(rows.map(mapDocumentRow));
          }
          setLoading(false);
        }
      },
      (err) => {
        if (!cancelled) {
          setCandidatesError(err instanceof Error ? err.message : "Failed to load candidates");
          setCandidates([]);
          setLoading(false);
        }
      }
    );
    return () => { cancelled = true; };
  }, [userId, refreshKey, jobOpening?.id]);

  // Stable key derived from candidate IDs — avoids re-fetching when array identity
  // changes but IDs haven't (H-5 / L-11 fix: don't depend on the array object itself)
  // Perf fix: memoized to avoid map().join() running on every render
  const candidateIdKey = useMemo(
    () => candidates.map((c) => c.id).join(","),
    [candidates]
  );
  const candidateThumbKey = useMemo(
    () => candidates.map((c) => `${c.id}:${c.thumbnail_path ?? ""}`).join(","),
    [candidates]
  );

  // Fetch note counts for all candidates via server-side aggregation RPC
  // Perf fix: replaced "download all rows, count client-side" with a single
  // GROUP BY query via the get_note_counts() Postgres function.
  useEffect(() => {
    if (candidates.length === 0) { setNoteCounts({}); return; }
    let cancelled = false;
    const ids = candidates.map((c) => c.id);
    supabase
      .rpc("get_note_counts", { candidate_ids: ids })
      .then(
        ({ data, error }) => {
          if (cancelled || error) return;
          const counts: Record<string, number> = {};
          (data ?? []).forEach((row: { candidate_id: string; note_count: number }) => {
            counts[row.candidate_id] = Number(row.note_count);
          });
          setNoteCounts(counts);
        },
        (err) => {
          console.error("[useCandidates] get_note_counts failed:", err);
        }
      );
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateIdKey]);

  useEffect(() => {
    if (!jobOpening) { setScores({}); return; }
    let cancelled = false;
    supabase
      .from("candidate_scores")
    .select("*")
    .eq("job_profile_id", jobOpening.id)
    .then(
      ({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setCandidatesError(`Scores: ${error.message}`);
          setScores({});
        } else {
          const rows = (data ?? []) as Record<string, unknown>[];
          const map: Record<string, CandidateScoreRow> = {};
          rows.forEach((s) => {
            const mapped = mapScoreRow(s);
            map[mapped.candidate_id] = mapped;
          });
          setScores(map);
        }
      },
      (err) => {
        if (!cancelled) {
          setCandidatesError(`Scores: ${err instanceof Error ? err.message : "Network error"}`);
          setScores({});
        }
      }
    );
    return () => { cancelled = true; };
  // Perf fix: depend on jobOpening?.id (primitive), not jobOpening object
  // (object identity changes on token refresh even when the job hasn't changed)
  }, [jobOpening?.id, userId, refreshKey]);

  const URL_TTL_MS = 55 * 60 * 1000;

  useEffect(() => {
    let cancelled = false;
    async function loadPhotos() {
      try {
        const pending = candidates.filter(
          (c) =>
            c.thumbnail_path &&
            (!photosRef.current[c.id] || Date.now() - (thumbTsRef.current[c.id] ?? 0) > URL_TTL_MS) &&
            !thumbErrRef.current[c.id]
        );
        if (pending.length === 0) return;

        // Fetch signed URLs, checking pdfs bucket first with candidate-media fallback
        const results = await Promise.all(
          pending.map(async (c) => {
            const path = c.thumbnail_path!;
            let { data } = await supabase.storage
              .from("pdfs")
              .createSignedUrl(path, 3600);

            if (!data?.signedUrl) {
              const fallback = await supabase.storage
                .from("candidate-media")
                .createSignedUrl(path, 3600);
              if (fallback.data?.signedUrl) {
                data = fallback.data;
              }
            }
            return { c, data };
          })
        );

        if (cancelled) return;

        const newPhotos = { ...photosRef.current };
        const newTs = { ...thumbTsRef.current };
        const newErr = { ...thumbErrRef.current };

        results.forEach(({ c, data }) => {
          if (data?.signedUrl) {
            newPhotos[c.id] = data.signedUrl;
            newTs[c.id] = Date.now();
          } else {
            newErr[c.id] = true;
          }
        });

        photosRef.current = newPhotos;
        thumbTsRef.current = newTs;
        thumbErrRef.current = newErr;
        setPhotos(newPhotos);
      } catch (err) {
        console.error("[useCandidates] loadPhotos failed:", err);
      }
    }
    loadPhotos();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateThumbKey]);

  async function toggleSelection(c: DocumentRow) {
    const newVal = !c.selected;
    setCandidates((prev) => prev.map((d) => (d.id === c.id ? { ...d, selected: newVal } : d)));
    try {
      const { error } = await supabase
        .from("documents")
        .update({ seleccionado: newVal })
        .eq("id", c.id);
      if (error) {
        throw error;
      }
    } catch (err) {
      console.error("[toggleSelection] failed:", err);
      setCandidates((prev) => prev.map((d) => (d.id === c.id ? { ...d, selected: c.selected } : d)));
    }
  }

  async function updateStage(candidateId: string, newStage: PipelineStage) {
    let oldStage: PipelineStage | undefined;
    setCandidates((prev) =>
      prev.map((d) => {
        if (d.id === candidateId) {
          oldStage = d.stage;
          return { ...d, stage: newStage };
        }
        return d;
      })
    );
    try {
      const { error } = await supabase
        .from("documents")
        .update({ stage: newStage })
        .eq("id", candidateId);
      if (error) {
        throw error;
      }
    } catch (err) {
      console.error("[updateStage] failed:", err);
      if (oldStage) {
        setCandidates((prev) =>
          prev.map((d) => (d.id === candidateId ? { ...d, stage: oldStage! } : d))
        );
      }
    }
  }

  const fetchNotes = useCallback(async (candidateId: string) => {
    try {
      const { data, error } = await supabase
        .from("candidate_notes")
        .select("*")
        .eq("candidate_id", candidateId)
        .order("created_at", { ascending: false });
      if (error) {
        throw error;
      }
      const rows = (data ?? []) as CandidateNoteRow[];
      setNotes((prev) => ({ ...prev, [candidateId]: rows }));
      setNoteCounts((prev) => ({ ...prev, [candidateId]: rows.length }));
      return rows;
    } catch (err) {
      console.error("[fetchNotes] failed:", err);
      return [];
    }
  }, []);

  async function addNote(candidateId: string, content: string) {
    try {
      const { data, error } = await supabase
        .from("candidate_notes")
        .insert({ user_id: userId, candidate_id: candidateId, content })
        .select()
        .single();
      if (error || !data) return null;
      const note = data as CandidateNoteRow;
      setNotes((prev) => ({
        ...prev,
        [candidateId]: [note, ...(prev[candidateId] ?? [])],
      }));
      setNoteCounts((prev) => ({ ...prev, [candidateId]: (prev[candidateId] ?? 0) + 1 }));
      return note;
    } catch (err) {
      console.error("[addNote] failed:", err);
      return null;
    }
  }

  async function deleteNote(noteId: string, candidateId: string) {
    const previousNotes = notes[candidateId] ?? [];
    const previousCount = noteCounts[candidateId] ?? 0;

    setNotes((prev) => ({
      ...prev,
      [candidateId]: previousNotes.filter((n) => n.id !== noteId),
    }));
    setNoteCounts((prev) => ({
      ...prev,
      [candidateId]: Math.max(0, previousCount - 1),
    }));

    try {
      const { error } = await supabase.from("candidate_notes").delete().eq("id", noteId);
      if (error) {
        throw error;
      }
    } catch (err) {
      console.error("[deleteNote] Failed to delete note:", err);
      setNotes((prev) => ({
        ...prev,
        [candidateId]: previousNotes,
      }));
      setNoteCounts((prev) => ({
        ...prev,
        [candidateId]: previousCount,
      }));
    }
  }

  // pendingRemoveCandidate: when set, the UI should render a <ConfirmModal>
  // and call confirmRemove() on confirm or cancelRemove() on cancel.
  const [pendingRemoveCandidate, setPendingRemoveCandidate] = useState<DocumentRow | null>(null);

  /** Shows the confirmation modal before deleting. Call this from the UI. */
  function requestRemove(c: DocumentRow) {
    setPendingRemoveCandidate(c);
  }

  /** Cancels the pending delete. */
  function cancelRemove() {
    setPendingRemoveCandidate(null);
  }

  /**
   * Performs the actual deletion — no confirm dialog here.
   * Called by the ConfirmModal's onConfirm, or directly for batch deletes
   * (which have their own batch-level confirmation modal).
   *
   * Delegates to /api/documents/delete so the server verifies ownership/admin,
   * deletes the DB row (with cascades), and cleans up S3 objects.
   */
  async function remove(c: DocumentRow) {
    setPendingRemoveCandidate(null);
    setDeleteError(null);

    // Capture original photo URL before mutation so we can restore it on failure
    const originalPhotoUrl = photosRef.current[c.id];
    const originalPhotoTs = thumbTsRef.current[c.id];

    // Optimistic removal from UI
    setCandidates((prev) => prev.filter((d) => d.id !== c.id));
    const nextPhotos = { ...photosRef.current };
    delete nextPhotos[c.id];
    const nextTs = { ...thumbTsRef.current };
    delete nextTs[c.id];
    const nextErr = { ...thumbErrRef.current };
    delete nextErr[c.id];
    thumbTsRef.current = nextTs;
    thumbErrRef.current = nextErr;
    photosRef.current = nextPhotos;
    setPhotos(nextPhotos);

    let deleteErrorMsg: string | null = null;
    try {
      const res = await fetch("/api/documents/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        deleteErrorMsg = json.error || `Delete failed (${res.status})`;
      }
    } catch (err: unknown) {
      deleteErrorMsg = err instanceof Error ? err.message : "Delete failed";
    }

    if (deleteErrorMsg) {
      // Revert optimistic removal and surface the error if delete failed
      console.error("[remove] Failed to delete document:", deleteErrorMsg);
      setDeleteError(deleteErrorMsg);
      setCandidates((prev) =>
        [...prev, c].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      );
      // Restore photo using the captured original values (not the already-mutated ref)
      if (originalPhotoUrl) {
        const restoredPhotos = { ...photosRef.current, [c.id]: originalPhotoUrl };
        const restoredTs = { ...thumbTsRef.current, [c.id]: originalPhotoTs ?? Date.now() };
        photosRef.current = restoredPhotos;
        thumbTsRef.current = restoredTs;
        setPhotos(restoredPhotos);
      }
      return;
    }

    onDelete?.(c.id);
  }

  async function getSignedUrl(storagePath: string): Promise<string> {
    const cached = pdfUrlRef.current[storagePath];
    const ts = pdfUrlTsRef.current[storagePath] ?? 0;
    if (cached && Date.now() - ts < URL_TTL_MS) return cached;
    const { data } = await supabase.storage.from("pdfs").createSignedUrl(storagePath, 3600);
    if (data?.signedUrl) {
      pdfUrlRef.current = { ...pdfUrlRef.current, [storagePath]: data.signedUrl };
      pdfUrlTsRef.current = { ...pdfUrlTsRef.current, [storagePath]: Date.now() };
      return data.signedUrl;
    }
    // H-8 fix: throw descriptive error instead of returning unusable raw path
    throw new Error(
      "Failed to generate a signed URL for this PDF. The file may have been deleted from storage."
    );
  }

  const sortedCandidates = useMemo(() => {
    let list = candidates;

    // ── Selected filter ───────────────────────────────────────────
    if (selectedOnly) list = list.filter((c) => c.selected);

    // ── Search filter ─────────────────────────────────────────────
    if (filters.searchQuery.trim()) {
      const q = filters.searchQuery.toLowerCase();
      list = list.filter((c) => {
        const name = (c.campos?.fullName ?? c.file_name).toLowerCase();
        const email = (c.campos?.email ?? "").toLowerCase();
        const skills = (c.campos?.skills ?? []).join(" ").toLowerCase();
        const summary = (c.campos?.summary ?? "").toLowerCase();
        const passport = (c.campos?.passport ?? "").toLowerCase();
        return name.includes(q) || email.includes(q) || skills.includes(q) || summary.includes(q) || passport.includes(q);
      });
    }

    // ── Experience filter ─────────────────────────────────────────
    if (filters.experienceMin != null) {
      list = list.filter((c) => (c.campos?.yearsExperience ?? 0) >= filters.experienceMin!);
    }
    if (filters.experienceMax != null) {
      list = list.filter((c) => (c.campos?.yearsExperience ?? 0) <= filters.experienceMax!);
    }

    // ── Education filter ──────────────────────────────────────────
    if (filters.educationLevels.length > 0) {
      list = list.filter((c) =>
        c.campos?.educationLevel
          ? filters.educationLevels.includes(c.campos.educationLevel)
          : false
      );
    }

    // ── Stage filter ──────────────────────────────────────────────
    if (filters.stages.length > 0) {
      list = list.filter((c) => filters.stages.includes(c.stage));
    }

    // ── Score filter ──────────────────────────────────────────────
    if (jobOpening && (filters.scoreMin != null || filters.scoreMax != null)) {
      list = list.filter((c) => {
        const s = scores[c.id];
        const score = s?.human_override_score ?? s?.score;
        if (score == null) return false;
        if (filters.scoreMin != null && score < filters.scoreMin) return false;
        if (filters.scoreMax != null && score > filters.scoreMax) return false;
        return true;
      });
    }

    // ── Sorting ───────────────────────────────────────────────────
    const sorted = [...list];
    const dir = sortDir === "asc" ? 1 : -1;

    if (sortField === "score" && jobOpening) {
      sorted.sort((a, b) => {
        const sa = scores[a.id]?.human_override_score ?? scores[a.id]?.score ?? -1;
        const sb = scores[b.id]?.human_override_score ?? scores[b.id]?.score ?? -1;
        return (sb - sa) * dir;
      });
    } else if (sortField === "name") {
      sorted.sort((a, b) => {
        const na = (a.campos?.fullName ?? a.file_name).toLowerCase();
        const nb = (b.campos?.fullName ?? b.file_name).toLowerCase();
        return na.localeCompare(nb) * dir;
      });
    } else if (sortField === "experience") {
      sorted.sort((a, b) => {
        const ea = a.campos?.yearsExperience ?? 0;
        const eb = b.campos?.yearsExperience ?? 0;
        return (ea - eb) * dir;
      });
    } else if (sortField === "education") {
      const eduOrder: Record<string, number> = {
        "High School": 1,
        "Technical": 2,
        "Bachelor's": 3,
        "Master's": 4,
        "Doctorate": 5,
      };
      sorted.sort((a, b) => {
        const edA = eduOrder[a.campos?.educationLevel ?? ""] ?? 0;
        const edB = eduOrder[b.campos?.educationLevel ?? ""] ?? 0;
        return (edA - edB) * dir;
      });
    } else if (sortField === "stage") {
      const stageOrder: Record<string, number> = {
        new: 0, reviewed: 1, phone_screen: 2, interview: 3, offer: 4, hired: 5, rejected: 6,
      };
      sorted.sort((a, b) => {
        return ((stageOrder[a.stage] ?? 0) - (stageOrder[b.stage] ?? 0)) * dir;
      });
    } else if (sortField === "date") {
      sorted.sort((a, b) => {
        return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir;
      });
    } else if (sortField === "updated") {
      sorted.sort((a, b) => {
        return (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()) * dir;
      });
    } else if (sortField === "notes") {
      sorted.sort((a, b) => {
        const na = noteCounts[a.id] ?? 0;
        const nb = noteCounts[b.id] ?? 0;
        return (na - nb) * dir;
      });
    } else if (jobOpening) {
      // Default sort by score when a job opening is selected
      sorted.sort((a, b) => {
        const sa = scores[a.id]?.human_override_score ?? scores[a.id]?.score ?? -1;
        const sb = scores[b.id]?.human_override_score ?? scores[b.id]?.score ?? -1;
        return sb - sa;
      });
    }

    return sorted;
  }, [candidates, scores, jobOpening, selectedOnly, filters, sortField, sortDir, noteCounts]);

  async function updateHumanOverride(candidateId: string, isReviewed: boolean, scoreVal: number | null, notesText: string | null) {
    if (!jobOpening) return;
    
    const previousScore = scores[candidateId];

    // Optimistic UI updates
    setScores((prev) => {
      const existing = prev[candidateId];
      if (!existing) return prev;
      return {
        ...prev,
        [candidateId]: {
          ...existing,
          is_human_reviewed: isReviewed,
          human_override_score: scoreVal,
          reviewer_notes: notesText,
        },
      };
    });

    try {
      const { error } = await supabase
        .from("candidate_scores")
        .update({
          is_human_reviewed: isReviewed,
          human_override_score: scoreVal,
          reviewer_notes: notesText,
        })
        .eq("candidate_id", candidateId)
        .eq("job_profile_id", jobOpening.id);

      if (error) {
        throw error;
      }
    } catch (err) {
      console.error("[updateHumanOverride] Failed to update override in DB:", err);
      if (previousScore) {
        setScores((prev) => ({
          ...prev,
          [candidateId]: previousScore,
        }));
      }
    }
  }

  return {
    loading,
    candidatesError,
    deleteError,
    clearDeleteError: () => setDeleteError(null),
    sortedCandidates,
    scores,
    photos,
    notes,
    noteCounts,
    toggleSelection,
    updateStage,
    fetchNotes,
    addNote,
    deleteNote,
    // requestRemove: shows ConfirmModal. confirmRemove: executes delete.
    pendingRemoveCandidate,
    requestRemove,
    cancelRemove,
    remove,
    getSignedUrl,
    updateHumanOverride,
  };
}

export type UseCandidatesReturn = ReturnType<typeof useCandidates>;

