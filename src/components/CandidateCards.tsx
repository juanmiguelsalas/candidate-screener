import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { getScoreLevel } from "../lib/scoring";
import { useTranslation } from "react-i18next";

interface Props {
  userId: string;
  refreshKey: number;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  onDelete?: (id: string) => void;
}

export default function CandidateCards({
  userId,
  refreshKey,
  jobOpening,
  selectedOnly,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  const {
    loading,
    sortedCandidates,
    scores,
    photos,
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
    <div className="cards-grid">
      {sortedCandidates.map((c) => {
        const score = jobOpening ? scores[c.id] : null;
        const skills = c.campos?.skills ?? [];
        const extraSkillsCount = skills.length > 6 ? skills.length - 6 : 0;

        return (
          <div
            key={c.id}
            className={`candidate-card ${c.selected ? "candidate-card--sel" : ""}`}
          >
            <button
              id={`star-${c.id}`}
              className="card-star"
              onClick={() => toggleSelection(c)}
              title={c.selected ? t('candidates.removeFromSelected') : t('candidates.select')}
            >
              {c.selected ? "★" : "☆"}
            </button>

            <button
              id={`delete-${c.id}`}
              className="card-eliminar"
              onClick={() => {
                if (confirm(t('candidates.deleteConfirmation', { name: c.campos?.fullName || c.file_name }))) {
                  remove(c);
                }
              }}
              title={t('candidates.deleteCandidate')}
            >
              ✕
            </button>

            <div className="card-photo">
              {photos[c.id] ? (
                <img
                  src={photos[c.id]}
                  alt={t('candidates.resumePreviewAlt', { fullName: c.campos?.fullName || c.file_name })}
                />
              ) : (
                <div className="card-photo-empty">
                  <span>CV</span>
                </div>
              )}

              {score?.status === "done" && score.score !== null && (
                <span className={`card-score score--${getScoreLevel(score.score)}`}>
                  {score.score}
                </span>
              )}
              {score?.status === "processing" && (
                <span className="card-score score--processing">…</span>
              )}
              {c.status !== "done" && (
                <span className={`card-status-dot status--${c.status}`} title={c.status} />
              )}
            </div>

            <div className="card-body">
              <h3>{c.campos?.fullName || c.file_name}</h3>

              {c.campos?.age != null && (
                <p className="card-contact">{t('candidates.yearsOld', { age: c.campos.age })}</p>
              )}

              {c.campos?.email && (
                <p className="card-contact">{c.campos.email}</p>
              )}
              {c.campos?.phone && (
                <p className="card-contact">{c.campos.phone}</p>
              )}

              <div className="card-meta">
                {c.campos?.yearsExperience != null && (
                  <span>{t('candidates.yearsExperience', { yrs: c.campos.yearsExperience })}</span>
                )}
                {c.campos?.educationLevel && (
                  <span>{c.campos.educationLevel}</span>
                )}
              </div>

              {skills.length > 0 && (
                <div className="habilidades-tags">
                  {skills.slice(0, 6).map((h, i) => (
                    <span key={`${h}-${i}`} className="skill-tag">{h}</span>
                  ))}
                  {extraSkillsCount > 0 && (
                    <span className="skill-tag skill-tag--extra">+{extraSkillsCount}</span>
                  )}
                </div>
              )}

              {c.campos?.summary && (
                <p className="resume-summary">{c.campos.summary}</p>
              )}

              {score?.status === "done" && (
                <div className="card-score-detalle">
                  {score.strengths && (
                    <p className="strengths">✓ {score.strengths}</p>
                  )}
                  {score.flags && score.flags.toLowerCase() !== "none" && (
                    <p className="flags">⚠ {score.flags}</p>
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
