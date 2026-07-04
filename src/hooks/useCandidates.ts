import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow, CandidateNoteRow, PipelineStage } from "../lib/supabase";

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

export type SortField = "name" | "score" | "experience" | "education" | "stage" | "date";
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
    let cancelled = false;
    setLoading(true);
    supabase
      .from("documents")
      .select("id, file_name, status, thumbnail_path, campos, created_at, updated_at, error_message, storage_path, user_id, seleccionado, stage")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
    .then(({ data }) => {
      if (!cancelled) {
        const rows = (data ?? []) as Record<string, unknown>[];
        const mapped = rows.map(r => ({
          ...r as DocumentRow,
          selected: !!(r as Record<string, unknown>).seleccionado,
          stage: ((r as Record<string, unknown>).stage as PipelineStage) || 'new',
        }));
        setCandidates(mapped);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [userId, refreshKey]);

  // Fetch note counts for all candidates
  useEffect(() => {
    if (candidates.length === 0) return;
    let cancelled = false;
    const ids = candidates.map((c) => c.id);
    supabase
      .from("candidate_notes")
      .select("candidate_id")
      .in("candidate_id", ids)
      .then(({ data }) => {
        if (cancelled) return;
        const counts: Record<string, number> = {};
        (data ?? []).forEach((n: { candidate_id: string }) => {
          counts[n.candidate_id] = (counts[n.candidate_id] ?? 0) + 1;
        });
        setNoteCounts(counts);
      });
    return () => { cancelled = true; };
  }, [candidates]);

  useEffect(() => {
    if (!jobOpening) { setScores({}); return; }
    let cancelled = false;
    supabase
      .from("candidate_scores")
    .select("*")
    .eq("job_profile_id", jobOpening.id)
    .then(({ data }) => {
      if (cancelled) return;
      const rows = (data ?? []) as Record<string, unknown>[];
      const map: Record<string, CandidateScoreRow> = {};
      rows.forEach((s) => {
        const mapped: CandidateScoreRow = {
          id: s.id as string,
          user_id: s.user_id as string,
          candidate_id: s.candidate_id as string,
          job_profile_id: s.job_profile_id as string,
          score: s.puntaje as number | null,
          strengths: s.fortalezas as string | null,
          flags: s.alertas as string | null,
          reasoning: s.justificacion as string | null,
          status: s.status as 'pending' | 'processing' | 'done' | 'error',
          error_message: s.error_message as string | null,
          created_at: s.created_at as string,
        };
        map[s.candidate_id as string] = mapped;
      });
      setScores(map);
    });
    return () => { cancelled = true; };
  }, [jobOpening, userId, refreshKey]);

  const URL_TTL_MS = 55 * 60 * 1000;

  useEffect(() => {
    let cancelled = false;
    async function loadPhotos() {
      const pending = candidates.filter(
        (c) =>
          c.thumbnail_path &&
          (!photosRef.current[c.id] || Date.now() - (thumbTsRef.current[c.id] ?? 0) > URL_TTL_MS) &&
          !thumbErrRef.current[c.id]
      );
      for (const c of pending) {
        if (cancelled) break;
        const { data } = await supabase.storage
          .from("pdfs")
          .createSignedUrl(c.thumbnail_path!, 3600);
        if (data?.signedUrl && !cancelled) {
          photosRef.current = { ...photosRef.current, [c.id]: data.signedUrl };
          thumbTsRef.current = { ...thumbTsRef.current, [c.id]: Date.now() };
          setPhotos({ ...photosRef.current });
        } else if (!cancelled) {
          thumbErrRef.current = { ...thumbErrRef.current, [c.id]: true };
        }
      }
    }
    loadPhotos();
    return () => { cancelled = true; };
  }, [candidates]);

  async function toggleSelection(c: DocumentRow) {
    const newVal = !c.selected;
    setCandidates((prev) => prev.map((d) => (d.id === c.id ? { ...d, selected: newVal } : d)));
    const { error } = await supabase
      .from("documents")
      .update({ seleccionado: newVal })
      .eq("id", c.id);
    if (error) {
      setCandidates((prev) => prev.map((d) => (d.id === c.id ? { ...d, selected: c.selected } : d)));
    }
  }

  async function updateStage(candidateId: string, newStage: PipelineStage) {
    setCandidates((prev) => prev.map((d) => (d.id === candidateId ? { ...d, stage: newStage } : d)));
    const { error } = await supabase
      .from("documents")
      .update({ stage: newStage })
      .eq("id", candidateId);
    if (error) {
      // Revert on failure
      setCandidates((prev) => prev.map((d) => {
        if (d.id === candidateId) return { ...d }; // will re-fetch on next refresh
        return d;
      }));
    }
  }

  const fetchNotes = useCallback(async (candidateId: string) => {
    const { data } = await supabase
      .from("candidate_notes")
      .select("*")
      .eq("candidate_id", candidateId)
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as CandidateNoteRow[];
    setNotes((prev) => ({ ...prev, [candidateId]: rows }));
    setNoteCounts((prev) => ({ ...prev, [candidateId]: rows.length }));
    return rows;
  }, []);

  async function addNote(candidateId: string, content: string) {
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
  }

  async function deleteNote(noteId: string, candidateId: string) {
    setNotes((prev) => ({
      ...prev,
      [candidateId]: (prev[candidateId] ?? []).filter((n) => n.id !== noteId),
    }));
    setNoteCounts((prev) => ({ ...prev, [candidateId]: Math.max(0, (prev[candidateId] ?? 1) - 1) }));
    await supabase.from("candidate_notes").delete().eq("id", noteId);
  }

  async function remove(c: DocumentRow) {
    if (
      !confirm(
        `Delete "${c.campos?.fullName || c.file_name}"? This action cannot be undone.`
      )
    )
      return;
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

    await supabase.storage.from("pdfs").remove([c.storage_path]);
    if (c.thumbnail_path) await supabase.storage.from("pdfs").remove([c.thumbnail_path]);
    await supabase.from("documents").delete().eq("id", c.id);
    await supabase.from("candidate_scores").delete().eq("candidate_id", c.id);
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
    return storagePath;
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
        return name.includes(q) || email.includes(q) || skills.includes(q) || summary.includes(q);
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
        const score = scores[c.id]?.score;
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
        const sa = scores[a.id]?.score ?? -1;
        const sb = scores[b.id]?.score ?? -1;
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
    } else if (jobOpening) {
      // Default sort by score when a job opening is selected
      sorted.sort((a, b) => {
        const sa = scores[a.id]?.score ?? -1;
        const sb = scores[b.id]?.score ?? -1;
        return sb - sa;
      });
    }

    return sorted;
  }, [candidates, scores, jobOpening, selectedOnly, filters, sortField, sortDir]);

  return {
    loading,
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
    remove,
    getSignedUrl,
  };
}
