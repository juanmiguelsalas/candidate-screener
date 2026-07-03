import { JobProfileRow } from "../lib/supabase";
import { useTranslation } from "react-i18next";
import { useCandidates } from "../hooks/useCandidates";
import { nivelPuntaje } from "../lib/scoring";

interface Props {
  userId: string;
  refreshKey: number;
  vacante: JobProfileRow | null;
  soloSeleccionados: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateTable({ userId, refreshKey, vacante, soloSeleccionados, onDelete, }: Props) {
  const { t } = useTranslation();
  const {
    cargando,
    candidatosOrdenados,
    scores,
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
    <div className="table-wrapper">
      <table className="candidatos-table">
        <thead>
          <tr>
            <th>#</th>
        <th>{t('candidates.tableHeaders.candidate')}</th>
        <th>{t('candidates.tableHeaders.contact')}</th>
        <th>{t('candidates.tableHeaders.experience')}</th>
        <th>{t('candidates.tableHeaders.education')}</th>
        <th>{t('candidates.tableHeaders.skills')}</th>
        {vacante && <th>{t('candidates.tableHeaders.score')}</th>}
        <th>{t('candidates.tableHeaders.status')}</th>
        <th title={t('candidates.tableHeaders.selectColumn')}>★</th>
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
<td className="col-exp">{c.campos?.edad != null
 ? `${t('candidates.yearsOld', { age: c.campos.edad })}`
 : c.campos?.anios_experiencia != null
 ? `${t('candidates.yearsExperience', { yrs: c.campos.anios_experiencia })}`
 : t('common.na')}</td>
 <td className="col-edu">{c.campos?.nivel_educativo || t('common.na')}</td>
                <td className="col-skills">
                  <div className="habilidades-tags">
                    {habilidades.slice(0, 3).map((h, idx) => (
                      <span key={`${h}-${idx}`} className="skill-tag">{h}</span>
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
                    title={c.seleccionado ? t('candidates.deselect') : t('candidates.select')}
                  >
                    {c.seleccionado ? "★" : "☆"}
                  </button>
                </td>
                <td className="col-actions">
<button
        className="tabla-btn-ver"
          onClick={async () => {
            const url = await getSignedUrl(c.storage_path);
            window.open(url, "_blank", "noopener,noreferrer");
          }}
          title={t('candidates.viewResume')}
        >
          {t('candidates.viewResume')}
                  </button>
                  <button
                    className="tabla-btn-del"
        onClick={() => eliminar(c)}
        title={t('candidates.deleteCandidate')}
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
