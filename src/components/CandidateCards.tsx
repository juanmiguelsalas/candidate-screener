import { useEffect, useMemo, useState } from "react";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow } from "../lib/supabase";

interface Props {
  userId: string;
  refreshKey: number;
  vacante: JobProfileRow | null;
  soloSeleccionados: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateCards({
  userId,
  refreshKey,
  vacante,
  soloSeleccionados,
  onDelete,
}: Props) {
  const [candidatos, setCandidatos] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);

  // ── Fetch candidates ────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    supabase
      .from("documents")
      .select("*")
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

  // ── Fetch scores for selected vacancy ───────────────────────────────────────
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

  // ── Generate signed thumbnail URLs ──────────────────────────────────────────
  useEffect(() => {
    let cancelado = false;
    async function cargarFotos() {
      const pendientes = candidatos.filter((c) => c.thumbnail_path && !fotos[c.id]);
      for (const c of pendientes) {
        const { data } = await supabase.storage
          .from("pdfs")
          .createSignedUrl(c.thumbnail_path!, 3600);
        if (data?.signedUrl && !cancelado) {
          setFotos((prev) => ({ ...prev, [c.id]: data.signedUrl }));
        }
      }
    }
    cargarFotos();
    return () => { cancelado = true; };
  }, [candidatos]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Toggle selection ────────────────────────────────────────────────────────
  async function alternarSeleccion(c: DocumentRow) {
    const nuevoValor = !c.seleccionado;
    // Optimistic update
    setCandidatos((prev) =>
      prev.map((d) => (d.id === c.id ? { ...d, seleccionado: nuevoValor } : d))
    );
    const { error } = await supabase
      .from("documents")
      .update({ seleccionado: nuevoValor })
      .eq("id", c.id);
    // Revert on error
    if (error) {
      setCandidatos((prev) =>
        prev.map((d) => (d.id === c.id ? { ...d, seleccionado: c.seleccionado } : d))
      );
    }
  }

  // ── Delete candidate ────────────────────────────────────────────────────────
  async function eliminar(c: DocumentRow) {
    if (!confirm(`¿Eliminar a "${c.campos?.nombre || c.file_name}"? Esta acción no se puede deshacer.`)) return;
    setCandidatos((prev) => prev.filter((d) => d.id !== c.id));
    await supabase.storage.from("pdfs").remove([c.storage_path]);
    if (c.thumbnail_path) await supabase.storage.from("pdfs").remove([c.thumbnail_path]);
    await supabase.from("documents").delete().eq("id", c.id);
    onDelete?.(c.id);
  }

  // ── Sorted/filtered list ────────────────────────────────────────────────────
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

  // ── Render ──────────────────────────────────────────────────────────────────
  if (cargando) return <p className="estado-vacio">Cargando candidatos…</p>;
  if (candidatosOrdenados.length === 0) {
    return (
      <p className="estado-vacio">
        {soloSeleccionados
          ? "Aún no has preseleccionado a nadie."
          : "Aún no hay CVs cargados. Sube tu primer PDF."}
      </p>
    );
  }

  return (
    <div className="cards-grid">
      {candidatosOrdenados.map((c) => {
        const score = vacante ? scores[c.id] : null;
        const habilidades = c.campos?.habilidades ?? [];
        const extraHabilidades = habilidades.length > 6 ? habilidades.length - 6 : 0;

        return (
          <div
            key={c.id}
            className={`candidato-card ${c.seleccionado ? "candidato-card--sel" : ""}`}
          >
            {/* Star */}
            <button
              id={`star-${c.id}`}
              className="card-estrella"
              onClick={() => alternarSeleccion(c)}
              title={c.seleccionado ? "Quitar de preseleccionados" : "Preseleccionar"}
            >
              {c.seleccionado ? "★" : "☆"}
            </button>

            {/* Delete */}
            <button
              id={`delete-${c.id}`}
              className="card-eliminar"
              onClick={() => eliminar(c)}
              title="Eliminar candidato"
            >
              ✕
            </button>

            {/* Photo / thumbnail */}
            <div className="card-foto">
              {fotos[c.id] ? (
                <img
                  src={fotos[c.id]}
                  alt={`Vista previa del CV de ${c.campos?.nombre || c.file_name}`}
                />
              ) : (
                <div className="card-foto-vacia">
                  <span>CV</span>
                </div>
              )}
              {/* Score badge */}
              {score?.status === "done" && score.puntaje !== null && (
                <span className={`card-puntaje puntaje--${nivelPuntaje(score.puntaje)}`}>
                  {score.puntaje}
                </span>
              )}
              {/* Processing badge */}
              {score?.status === "processing" && (
                <span className="card-puntaje puntaje--procesando">…</span>
              )}
              {/* Status indicator */}
              {c.status !== "done" && (
                <span className={`card-status-dot status--${c.status}`} title={c.status} />
              )}
            </div>

            {/* Body */}
            <div className="card-body">
              <h3>{c.campos?.nombre || c.file_name}</h3>

              {c.campos?.email && (
                <p className="card-contacto">{c.campos.email}</p>
              )}
              {c.campos?.telefono && (
                <p className="card-contacto">{c.campos.telefono}</p>
              )}

              <div className="card-meta">
                {c.campos?.anios_experiencia != null && (
                  <span>{c.campos.anios_experiencia} años exp.</span>
                )}
                {c.campos?.nivel_educativo && (
                  <span>{c.campos.nivel_educativo}</span>
                )}
              </div>

              {habilidades.length > 0 && (
                <div className="habilidades-tags">
                  {habilidades.slice(0, 6).map((h) => (
                    <span key={h} className="skill-tag">{h}</span>
                  ))}
                  {extraHabilidades > 0 && (
                    <span className="skill-tag skill-tag--extra">+{extraHabilidades}</span>
                  )}
                </div>
              )}

              {c.campos?.resumen && (
                <p className="resumen-cv">{c.campos.resumen}</p>
              )}

              {/* Score detail */}
              {score?.status === "done" && (
                <div className="card-score-detalle">
                  {score.fortalezas && (
                    <p className="fortalezas">✓ {score.fortalezas}</p>
                  )}
                  {score.alertas &&
                    score.alertas.toLowerCase() !== "ninguna" && (
                      <p className="alertas">⚠ {score.alertas}</p>
                    )}
                </div>
              )}

              {/* Processing / error state */}
              {c.status === "processing" && (
                <p className="card-procesando">Analizando CV con IA…</p>
              )}
              {c.status === "error" && (
                <p className="card-error" title={c.error_message ?? ""}>
                  Error al analizar CV
                </p>
              )}

              <a
                className="card-ver-pdf"
                href="#"
                onClick={async (e) => {
                  e.preventDefault();
                  const { data } = await supabase.storage
                    .from("pdfs")
                    .createSignedUrl(c.storage_path, 60);
                  if (data?.signedUrl)
                    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
                }}
              >
                Ver CV completo →
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function nivelPuntaje(p: number): "alto" | "medio" | "bajo" {
  if (p >= 75) return "alto";
  if (p >= 50) return "medio";
  return "bajo";
}
