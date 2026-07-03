import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { nivelPuntaje } from "../lib/scoring";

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
  const {
    cargando,
    candidatosOrdenados,
    scores,
    fotos,
    alternarSeleccion,
    eliminar,
    getSignedUrl,
  } =
    useCandidates(userId, refreshKey, vacante, soloSeleccionados, onDelete);

  if (cargando) return <p className="estado-vacio">Loading candidates…</p>;
  if (candidatosOrdenados.length === 0) {
    return (
      <p className="estado-vacio">
{soloSeleccionados
      ? "No candidates selected yet."
      : "No resumes uploaded yet. Upload your first PDF."}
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
              title={c.seleccionado ? "Remove from selected" : "Select"}
            >
              {c.seleccionado ? "★" : "☆"}
            </button>

            {/* Delete */}
            <button
              id={`delete-${c.id}`}
              className="card-eliminar"
              onClick={() => eliminar(c)}
              title="Delete candidate"
            >
              ✕
            </button>

            {/* Photo / thumbnail */}
            <div className="card-foto">
              {fotos[c.id] ? (
                <img
                  src={fotos[c.id]}
                  alt={`Resume preview of ${c.campos?.nombre || c.file_name}`}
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
{c.campos?.edad != null && (
<span>{c.campos.edad} yrs</span>
)}
{c.campos?.anios_experiencia != null && (
<span>{c.campos.anios_experiencia} yrs exp.</span>
)}
{c.campos?.nivel_educativo && (
<span>{c.campos.nivel_educativo}</span>
)}
</div>

              {habilidades.length > 0 && (
                <div className="habilidades-tags">
                  {habilidades.slice(0, 6).map((h, i) => (
                    <span key={`${h}-${i}`} className="skill-tag">{h}</span>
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
                <p className="card-procesando">Analyzing resume with AI…</p>
              )}
              {c.status === "error" && (
                <p className="card-error" title={c.error_message ?? ""}>
                  Error analyzing resume
                </p>
              )}

<a
  className="card-ver-pdf"
  href="#"
  onClick={async (e) => {
    e.preventDefault();
    const url = await getSignedUrl(c.storage_path);
    window.open(url, "_blank", "noopener,noreferrer");
  }}
>
                View full resume →
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
