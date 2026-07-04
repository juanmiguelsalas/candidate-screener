import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow } from "../lib/supabase";

/**
 * Shared data-fetching hook for both CandidateCards and CandidateTable.
 * Encapsulates all Supabase queries, optimistic updates, signed-URL caching,
 * and delete logic so the view components stay purely presentational.
 */
export function useCandidates(
  userId: string,
  refreshKey: number,
  vacante: JobProfileRow | null,
  soloSeleccionados: boolean,
  onDelete?: (id: string) => void
) {
  const { t } = useTranslation();
  const [candidatos, setCandidatos] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
  const [cargando, setCargando] = useState(true);

  // Use a ref for the fotos map so signed-URL caching never causes extra re-renders.
  // We expose a derived state copy so components can still react to new URLs.
const fotosRef = useRef<Record<string, string>>({});
const [fotos, setFotos] = useState<Record<string, string>>({});

const pdfUrlRef = useRef<Record<string, string>>({});
const thumbTsRef = useRef<Record<string, number>>({});
const thumbErrRef = useRef<Record<string, boolean>>({});

  // ── Fetch candidates ──────────────────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    supabase
      .from("documents")
      .select("id, file_name, status, seleccionado, thumbnail_path, campos, created_at, updated_at, error_message, storage_path, user_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!cancelado) {
          setCandidatos(data ?? []);
          setCargando(false);
        }
      });
    return () => { cancelado = true; };
  }, [userId, refreshKey]);

  // ── Fetch scores for selected vacancy ─────────────────────────────────────
  useEffect(() => {
    if (!vacante) { setScores({}); return; }
    let cancelado = false;
    supabase
      .from("candidate_scores")
      .select("*")
      .eq("user_id", userId)
      .eq("job_profile_id", vacante.id)
      .then(({ data }) => {
        if (cancelado) return;
        const mapa: Record<string, CandidateScoreRow> = {};
        (data ?? []).forEach((s) => (mapa[s.candidate_id] = s));
        setScores(mapa);
      });
    return () => { cancelado = true; };
  }, [vacante, userId, refreshKey]);

const URL_TTL_MS = 55 * 60 * 1000;

// ── Generate signed thumbnail URLs (cached; never triggers from fotos state) ──
useEffect(() => {
  let cancelado = false;
  async function cargarFotos() {
  const pendientes = candidatos.filter(
    (c) =>
      c.thumbnail_path &&
      (!fotosRef.current[c.id] ||
        Date.now() - (thumbTsRef.current[c.id] ?? 0) > URL_TTL_MS) &&
      !thumbErrRef.current[c.id]
  );
  for (const c of pendientes) {
    if (cancelado) break;
    const { data } = await supabase.storage
      .from("pdfs")
      .createSignedUrl(c.thumbnail_path!, 3600);
    if (data?.signedUrl && !cancelado) {
      fotosRef.current = { ...fotosRef.current, [c.id]: data.signedUrl };
      thumbTsRef.current = { ...thumbTsRef.current, [c.id]: Date.now() };
      setFotos({ ...fotosRef.current });
    } else if (!cancelado) {
      thumbErrRef.current = { ...thumbErrRef.current, [c.id]: true };
    }
  }
  }
  cargarFotos();
  return () => { cancelado = true; };
}, [candidatos]);

  // ── Toggle selection (optimistic update + revert on error) ────────────────
  async function alternarSeleccion(c: DocumentRow) {
    const nuevoValor = !c.seleccionado;
    setCandidatos((prev) =>
      prev.map((d) => (d.id === c.id ? { ...d, seleccionado: nuevoValor } : d))
    );
    const { error } = await supabase
      .from("documents")
      .update({ seleccionado: nuevoValor })
      .eq("id", c.id);
    if (error) {
      setCandidatos((prev) =>
        prev.map((d) => (d.id === c.id ? { ...d, seleccionado: c.seleccionado } : d))
      );
    }
  }

  // ── Delete candidate ──────────────────────────────────────────────────────
async function eliminar(c: DocumentRow) {
  if (
      !confirm(
        t('candidates.deleteConfirmation', { name: c.campos?.nombre || c.file_name })
      )
  )
      return;
    // Optimistic remove from list
    setCandidatos((prev) => prev.filter((d) => d.id !== c.id));
  // Clean up cached URL
  const nextFotos = { ...fotosRef.current };
  delete nextFotos[c.id];
  const nextTs = { ...thumbTsRef.current };
  delete nextTs[c.id];
  const nextErr = { ...thumbErrRef.current };
  delete nextErr[c.id];
  thumbTsRef.current = nextTs;
  thumbErrRef.current = nextErr;
  fotosRef.current = nextFotos;
    setFotos(nextFotos);

      await supabase.storage.from("pdfs").remove([c.storage_path]);
      if (c.thumbnail_path) await supabase.storage.from("pdfs").remove([c.thumbnail_path]);
      await supabase.from("documents").delete().eq("id", c.id);
      await supabase.from("candidate_scores").delete().eq("candidate_id", c.id);
    onDelete?.(c.id);
  }

// ── Cached signed URL helper ─────────────────────────────────────────────────
async function getSignedUrl(storagePath: string): Promise<string> {
  if (pdfUrlRef.current[storagePath]) return pdfUrlRef.current[storagePath];
  const { data } = await supabase.storage.from("pdfs").createSignedUrl(storagePath, 3600);
  if (data?.signedUrl) {
    pdfUrlRef.current = { ...pdfUrlRef.current, [storagePath]: data.signedUrl };
    return data.signedUrl;
  }
  return storagePath;
}

// ── Sorted / filtered list ────────────────────────────────────────────────
const candidatosOrdenados = useMemo(() => {
  let lista = candidatos;
  if (soloSeleccionados) lista = lista.filter((c) => c.seleccionado);
  if (!vacante) return lista;
  return [...lista].sort((a, b) => {
    const pa = scores[a.id]?.puntaje ?? -1;
    const pb = scores[b.id]?.puntaje ?? -1;
    return pb - pa;
  });
}, [candidatos, scores, vacante, soloSeleccionados]);

return { cargando, candidatosOrdenados, scores, fotos, alternarSeleccion, eliminar, getSignedUrl };
}
