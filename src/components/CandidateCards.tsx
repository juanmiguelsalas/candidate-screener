import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { nivelPuntaje } from "../lib/scoring";
import { supabase } from "../lib/supabase";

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
  const { cargando, candidatosOrdenados, scores, fotos, alternarSeleccion, eliminar } =
    useCandidates(userId, refreshKey, vacante, soloSeleccionados, onDelete);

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
