import { JobProfileRow } from "../lib/supabase";
import { useCandidates } from "../hooks/useCandidates";
import { getScoreLevel } from "../lib/scoring";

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
  const {
    loading,
    sortedCandidates,
    scores,
    photos,
    toggleSelection,
    remove,
    getSignedUrl,
  } = useCandidates(userId, refreshKey, jobOpening, selectedOnly, onDelete);

  if (loading) return <p className="empty-state">Loading candidates…</p>;
  if (sortedCandidates.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon">{selectedOnly ? "⭐" : "📄"}</span>
        <span className="empty-state-title">
          {selectedOnly ? "No candidates selected yet" : "No resumes uploaded yet"}
        </span>
        <span className="empty-state-sub">
          {selectedOnly
            ? "Star candidates from the main view to see them here."
            : "Drop your first PDF in the upload area to get started."}
        </span>
      </div>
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
              title={c.selected ? "Remove from selected" : "Select"}
            >
              {c.selected ? "★" : "☆"}
            </button>

            <button
              id={`delete-${c.id}`}
              className="card-eliminar"
              onClick={() => remove(c)}
              title="Delete candidate"
            >
              ✕
            </button>

            <div className="card-photo">
              {photos[c.id] ? (
                <img
                  src={photos[c.id]}
                  alt={`Resume preview of ${c.campos?.fullName || c.file_name}`}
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

              <div className="card-contact-group">
                {c.campos?.age != null && (
                  <p className="card-contact">{c.campos.age} yrs</p>
                )}
                {c.campos?.email && (
                  <p className="card-contact">✉ {c.campos.email}</p>
                )}
                {c.campos?.phone && (
                  <p className="card-contact">☎ {c.campos.phone}</p>
                )}
              </div>

              <div className="card-meta">
                {c.campos?.yearsExperience != null && (
                  <span>{c.campos.yearsExperience} yrs exp.</span>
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
                <>
                  <hr className="card-divider" />
                  <div className="card-score-detalle">
                    {score.strengths && (
                      <p className="strengths">✓ {score.strengths}</p>
                    )}
                    {score.flags && score.flags.toLowerCase() !== "none" && (
                      <p className="flags">⚠ {score.flags}</p>
                    )}
                  </div>
                </>
              )}

              {c.status === "processing" && (
                <p className="card-procesando">Analyzing resume with AI…</p>
              )}
              {c.status === "error" && (
                <p className="card-error" title={c.error_message ?? ""}>
                  Error analyzing resume
                </p>
              )}

              <div className="card-footer">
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
          </div>
        );
      })}
    </div>
  );
}
