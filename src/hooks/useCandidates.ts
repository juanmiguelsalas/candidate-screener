import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow } from "../lib/supabase";

export function useCandidates(
  userId: string,
  refreshKey: number,
  jobOpening: JobProfileRow | null,
  selectedOnly: boolean,
  onDelete?: (id: string) => void
) {
  const { t } = useTranslation();
  const [candidates, setCandidates] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
  const [loading, setLoading] = useState(true);

  const photosRef = useRef<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});

  const pdfUrlRef = useRef<Record<string, string>>({});
  const pdfUrlTsRef = useRef<Record<string, number>>({});
  const thumbTsRef = useRef<Record<string, number>>({});
  const thumbErrRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    supabase
      .from("documents")
      .select("id, file_name, status, thumbnail_path, campos, created_at, updated_at, error_message, storage_path, user_id, seleccionado")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
  .then(({ data }) => {
    if (!cancelled) {
      const rows = (data ?? []) as Record<string, unknown>[];
      const mapped = rows.map(r => ({ ...r as DocumentRow, selected: !!(r as Record<string, unknown>).seleccionado }));
      setCandidates(mapped);
      setLoading(false);
    }
  });
    return () => { cancelled = true; };
  }, [userId, refreshKey]);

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

  async function remove(c: DocumentRow) {
    if (
      !confirm(
        t('candidates.deleteConfirmation', { name: c.campos?.fullName || c.file_name })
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
    if (selectedOnly) list = list.filter((c) => c.selected);
    if (!jobOpening) return list;
    return [...list].sort((a, b) => {
      const sa = scores[a.id]?.score ?? -1;
      const sb = scores[b.id]?.score ?? -1;
      return sb - sa;
    });
  }, [candidates, scores, jobOpening, selectedOnly]);

  return { loading, sortedCandidates, scores, photos, toggleSelection, remove, getSignedUrl };
}
