import { useEffect, useMemo, useState } from "react";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow } from "../lib/supabase";

interface Props {
  userId: string;
  refreshKey: number;
  vacante: JobProfileRow | null;
  soloSeleccionados: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateTable({
  userId,
  refreshKey,
  vacante,
  soloSeleccionados,
  onDelete,
}: Props) {
  const [candidatos, setCandidatos] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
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

  // ── Toggle selection ────────────────────────────────────────────────────────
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

  // ── Delete candidate ────────────────────────────────────────────────────────
  async function eliminar(c: DocumentRow) {
    if (!confirm(`¿Eliminar a "${c.campos?.nombre || c.file_name}"?`)) return;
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
    <div className="table-wrapper">
      <table className="candidatos-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Candidato</th>
            <th>Contacto</th>
            <th>Exp.</th>
            <th>Educación</th>
            <th>Habilidades</th>
            {vacante && <th>Puntaje</th>}
            <th>Estado</th>
            <th title="Preseleccionar">★</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {candidatosOrdenados.map((c, i) => {
            const score = vacante ? scores[c.id] : null;
            const habilidades = c.campos?.habilidades ?? [];

            return (
              <tr key={c.id} className={c.seleccionado ? "fila-sel" : ""}>
                <td className="col-num">{i + 1}</td>
                <td className="col-nombre">
                  <strong>{c.campos?.nombre || c.file_name}</strong>
                  {score?.status === "done" && score.justificacion && (
                    <p className="tabla-justificacion">{score.justificacion}</p>
                  )}
                </td>
                <td className="col-contacto">
                  {c.campos?.email && <div>{c.campos.email}</div>}
                  {c.campos?.telefono && (
                    <div className="text-muted">{c.campos.telefono}</div>
                  )}
                </td>
                <td className="col-exp">
                  {c.campos?.anios_experiencia != null
                    ? `${c.campos.anios_experiencia} a.`
                    : "—"}
                </td>
                <td className="col-edu">{c.campos?.nivel_educativo || "—"}</td>
                <td className="col-skills">
                  <div className="habilidades-tags">
                    {habilidades.slice(0, 3).map((h) => (
                      <span key={h} className="skill-tag">{h}</span>
                    ))}
                    {habilidades.length > 3 && (
                      <span className="skill-tag skill-tag--extra">
                        +{habilidades.length - 3}
                      </span>
                    )}
                  </div>
                </td>
                {vacante && (
                  <td className="col-puntaje">
                    {score?.status === "done" && score.puntaje !== null ? (
                      <span
                        className={`puntaje-badge puntaje--${nivelPuntaje(score.puntaje)}`}
                      >
                        {score.puntaje}
                      </span>
                    ) : score?.status === "processing" ? (
                      <span className="puntaje-badge puntaje--procesando">…</span>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="col-status">
                  <span
                    className={`status-dot status--${c.status}`}
                    title={c.status}
                  />
                </td>
                <td className="col-star">
                  <button
                    id={`star-table-${c.id}`}
                    className="estrella-btn"
                    onClick={() => alternarSeleccion(c)}
                    title={c.seleccionado ? "Quitar" : "Preseleccionar"}
                  >
                    {c.seleccionado ? "★" : "☆"}
                  </button>
                </td>
                <td className="col-actions">
                  <button
                    className="tabla-btn-ver"
                    onClick={async () => {
                      const { data } = await supabase.storage
                        .from("pdfs")
                        .createSignedUrl(c.storage_path, 60);
                      if (data?.signedUrl)
                        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
                    }}
                    title="Ver CV"
                  >
                    Ver
                  </button>
                  <button
                    className="tabla-btn-del"
                    onClick={() => eliminar(c)}
                    title="Eliminar"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function nivelPuntaje(p: number): "alto" | "medio" | "bajo" {
  if (p >= 75) return "alto";
  if (p >= 50) return "medio";
  return "bajo";
}
