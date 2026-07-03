import { useEffect, useMemo, useState } from "react";
import { supabase, DocumentRow, JobProfileRow, CandidateScoreRow } from "../lib/supabase";

interface Props {
  userId: string;
  refreshKey: number;
  vacante: JobProfileRow | null;
  soloSeleccionados: boolean;
}

export default function CandidateCards({ userId, refreshKey, vacante, soloSeleccionados }: Props) {
  const [candidatos, setCandidatos] = useState<DocumentRow[]>([]);
  const [scores, setScores] = useState<Record<string, CandidateScoreRow>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);

  async function cargar() {
    setCargando(true);
    const { data } = await supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    setCandidatos(data ?? []);
    setCargando(false);
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refreshKey]);

  useEffect(() => {
    if (!vacante) {
      setScores({});
      return;
    }
    supabase
      .from("candidate_scores")
      .select("*")
      .eq("user_id", userId)
      .eq("job_profile_id", vacante.id)
      .then(({ data }) => {
        const mapa: Record<string, CandidateScoreRow> = {};
        (data ?? []).forEach((s) => (mapa[s.candidate_id] = s));
        setScores(mapa);
      });
  }, [vacante, userId, refreshKey]);

  // Genera URLs firmadas para las miniaturas visibles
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
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidatos]);

  async function alternarSeleccion(c: DocumentRow) {
    const nuevoValor = !c.seleccionado;
    setCandidatos((prev) =>
      prev.map((d) => (d.id === c.id ? { ...d, seleccionado: nuevoValor } : d))
    );
    await supabase.from("documents").update({ seleccionado: nuevoValor }).eq("id", c.id);
  }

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

  if (cargando) return <p className="tabla-vacia">Cargando…</p>;
  if (candidatosOrdenados.length === 0) {
    return (
      <p className="tabla-vacia">
        {soloSeleccionados ? "Aún no has preseleccionado a nadie." : "Aún no hay CVs cargados."}
      </p>
    );
  }

  return (
    <div className="cards-grid">
      {candidatosOrdenados.map((c) => {
        const score = vacante ? scores[c.id] : null;
        return (
          <div key={c.id} className={`candidato-card ${c.seleccionado ? "candidato-card--sel" : ""}`}>
            <button
              className="card-estrella"
              onClick={() => alternarSeleccion(c)}
              title={c.seleccionado ? "Quitar de preseleccionados" : "Preseleccionar"}
            >
              {c.seleccionado ? "★" : "☆"}
            </button>

            <div className="card-foto">
              {fotos[c.id] ? (
                <img src={fotos[c.id]} alt={`Vista previa del CV de ${c.campos?.nombre || c.file_name}`} />
              ) : (
                <div className="card-foto-vacia">CV</div>
              )}
              {score?.status === "done" && score.puntaje !== null && (
                <span className={`card-puntaje puntaje--${nivelPuntaje(score.puntaje)}`}>
                  {score.puntaje}
                </span>
              )}
            </div>

            <div className="card-body">
              <h3>{c.campos?.nombre || c.file_name}</h3>
              {c.campos?.email && <p className="card-contacto">{c.campos.email}</p>}
              {c.campos?.telefono && <p className="card-contacto">{c.campos.telefono}</p>}

              <div className="card-meta">
                {c.campos?.anios_experiencia != null && (
                  <span>{c.campos.anios_experiencia} años exp.</span>
                )}
                {c.campos?.nivel_educativo && <span>{c.campos.nivel_educativo}</span>}
              </div>

              {c.campos?.habilidades && c.campos.habilidades.length > 0 && (
                <div className="habilidades-tags">
                  {c.campos.habilidades.slice(0, 6).map((h) => (
                    <span key={h} className="skill-tag">
                      {h}
                    </span>
                  ))}
                </div>
              )}

              {c.campos?.resumen && <p className="resumen-cv">{c.campos.resumen}</p>}

              {score?.status === "done" && (
                <div className="card-score-detalle">
                  {score.fortalezas && <p className="fortalezas">{score.fortalezas}</p>}
                  {score.alertas && score.alertas.toLowerCase() !== "ninguna" && (
                    <p className="alertas">⚠ {score.alertas}</p>
                  )}
                </div>
              )}

              <a
                className="card-ver-pdf"
                href="#"
                onClick={async (e) => {
                  e.preventDefault();
                  const { data } = await supabase.storage
                    .from("pdfs")
                    .createSignedUrl(c.storage_path, 60);
                  if (data?.signedUrl) window.open(data.signedUrl, "_blank");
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
