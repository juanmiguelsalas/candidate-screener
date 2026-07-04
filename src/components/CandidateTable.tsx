import { JobProfileRow } from "../lib/supabase";
import { useTranslation } from "react-i18next";
import { useCandidates } from "../hooks/useCandidates";
import { getScoreLevel } from "../lib/scoring";

interface Props {
  userId: string;
  refreshKey: number;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateTable({ userId, refreshKey, jobOpening, selectedOnly, onDelete }: Props) {
  const { t } = useTranslation();
  const {
    loading,
    sortedCandidates,
    scores,
    toggleSelection,
    remove,
    getSignedUrl,
  } = useCandidates(userId, refreshKey, jobOpening, selectedOnly, onDelete);

  if (loading) return <p className="empty-state">{t('candidates.loading')}</p>;
  if (sortedCandidates.length === 0) {
    return (
      <p className="empty-state">
        {selectedOnly
          ? t('candidates.noSelectedYet')
          : t('candidates.noResumesUploaded')}
      </p>
    );
  }

  return (
    <div className="table-wrapper">
      <table className="candidates-table">
        <thead>
          <tr>
            <th>#</th>
            <th>{t('candidates.tableHeaders.candidate')}</th>
            <th>{t('candidates.tableHeaders.contact')}</th>
            <th>{t('candidates.tableHeaders.experience')}</th>
            <th>{t('candidates.tableHeaders.education')}</th>
            <th>{t('candidates.tableHeaders.skills')}</th>
            {jobOpening && <th>{t('candidates.tableHeaders.score')}</th>}
            <th>{t('candidates.tableHeaders.status')}</th>
            <th title={t('candidates.tableHeaders.selectColumn')}>★</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sortedCandidates.map((c, i) => {
            const score = jobOpening ? scores[c.id] : null;
            const skills = c.campos?.skills ?? [];

            return (
              <tr key={c.id} className={c.selected ? "row-selected" : ""}>
                <td className="col-num">{i + 1}</td>
                <td className="col-name">
                  <strong>{c.campos?.fullName || c.file_name}</strong>
                  {score?.status === "done" && score.reasoning && (
                    <p className="tabla-justificacion">{score.reasoning}</p>
                  )}
                </td>
                <td className="col-contact">
                  {c.campos?.email && <div>{c.campos.email}</div>}
                  {c.campos?.phone && (
                    <div className="text-muted">{c.campos.phone}</div>
                  )}
                </td>
                <td className="col-exp">
                  {c.campos?.age != null
                    ? `${t('candidates.yearsOld', { age: c.campos.age })}`
                    : c.campos?.yearsExperience != null
                    ? `${t('candidates.yearsExperience', { yrs: c.campos.yearsExperience })}`
                    : t('common.na')}
                </td>
                <td className="col-edu">{c.campos?.educationLevel || t('common.na')}</td>
                <td className="col-skills">
                  <div className="habilidades-tags">
                    {skills.slice(0, 3).map((h, idx) => (
                      <span key={`${h}-${idx}`} className="skill-tag">{h}</span>
                    ))}
                    {skills.length > 3 && (
                      <span className="skill-tag skill-tag--extra">
                        +{skills.length - 3}
                      </span>
                    )}
                  </div>
                </td>
                {jobOpening && (
                  <td className="col-puntaje">
                    {score?.status === "done" && score.score !== null ? (
                      <span className={`score-badge score--${getScoreLevel(score.score)}`}>
                        {score.score}
                      </span>
                    ) : score?.status === "processing" ? (
                      <span className="score-badge score--processing">…</span>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="col-status">
                  <span className={`status-dot status--${c.status}`} title={c.status} />
                </td>
                <td className="col-star">
                  <button
                    id={`star-table-${c.id}`}
                    className="estrella-btn"
                    onClick={() => toggleSelection(c)}
                    title={c.selected ? t('candidates.deselect') : t('candidates.select')}
                  >
                    {c.selected ? "★" : "☆"}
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
                    onClick={() => remove(c)}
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
