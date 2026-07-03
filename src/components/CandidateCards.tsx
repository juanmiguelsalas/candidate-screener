import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { nivelPuntaje } from "../lib/scoring";
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation();
  const {
    cargando,
    candidatosOrdenados,
    scores,
    fotos,
    alternarSeleccion,
    eliminar,
    getSignedUrl,
  } = useCandidates(userId, refreshKey, vacante, soloSeleccionados, onDelete);

  if (cargando) return <p className="estado-vacio">{t('candidates.loading')}</p>;
  if (candidatosOrdenados.length === 0) {
    return (
      <p className="estado-vacio">
        {soloSeleccionados
          ? t('candidates.noSelectedYet')
          : t('candidates.noResumesUploaded')}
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
            <button
              id={`star-${c.id}`}
              className="card-estrella"
              onClick={() => alternarSeleccion(c)}
              title={c.seleccionado ? t('candidates.removeFromSelected') : t('candidates.select')}
            >
              {c.seleccionado ? "★" : "☆"}
            </button>

            <button
              id={`delete-${c.id}`}
              className="card-eliminar"
              onClick={() => {
                if (confirm(t('candidates.deleteConfirmation', { name: c.campos?.nombre || c.file_name }))) {
                  eliminar(c);
                }
              }}
              title={t('candidates.deleteCandidate')}
            >
              ✕
            </button>

            <div className="card-foto">
              {fotos[c.id] ? (
                <img
                  src={fotos[c.id]}
                  alt={t('candidates.resumePreviewAlt', { nombre: c.campos?.nombre || c.file_name })}
                />
              ) : (
                <div className="card-foto-vacia">
                  <span>CV</span>
                </div>
              )}

              {score?.status === "done" && score.puntaje !== null && (
                <span className={`card-puntaje puntaje--${nivelPuntaje(score.puntaje)}`}>
                  {score.puntaje}
                </span>
              )}
              {score?.status === "processing" && (
                <span className="card-puntaje puntaje--procesando">…</span>
              )}
              {c.status !== "done" && (
                <span className={`card-status-dot status--${c.status}`} title={c.status} />
              )}
            </div>

            <div className="card-body">
              <h3>{c.campos?.nombre || c.file_name}</h3>

              {c.campos?.edad != null && (
                <p className="card-contacto">{t('candidates.yearsOld', { age: c.campos.edad })}</p>
              )}

              {c.campos?.email && (
                <p className="card-contacto">{c.campos.email}</p>
              )}
              {c.campos?.telefono && (
                <p className="card-contacto">{c.campos.telefono}</p>
              )}

              <div className="card-meta">
                {c.campos?.anios_experiencia != null && (
                  <span>{t('candidates.yearsExperience', { yrs: c.campos.anios_experiencia })}</span>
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

              {score?.status === "done" && (
                <div className="card-score-detalle">
                  {score.fortalezas && (
                    <p className="fortalezas">✓ {score.fortalezas}</p>
                  )}
                  {score.alertas && score.alertas.toLowerCase() !== "ninguna" && (
                    <p className="alertas">⚠ {score.alertas}</p>
                  )}
                </div>
              )}

              {c.status === "processing" && (
                <p className="card-procesando">{t('candidates.analyzingResume')}</p>
              )}
              {c.status === "error" && (
                <p className="card-error" title={c.error_message ?? ""}>
                  {t('candidates.errorAnalyzing')}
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
                {t('candidates.viewFullResume')}
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
