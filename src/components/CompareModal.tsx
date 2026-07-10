import { useMemo } from "react";
import { DocumentRow, CandidateScoreRow, PIPELINE_STAGES, PipelineStage, getStageMeta } from "../lib/supabase";
import { anonymizeName, anonymizeAvatar } from "../lib/anonymize";
import ScoreRing from "./ScoreRing";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidateIds: string[];
  candidates: DocumentRow[];
  scores: Record<string, CandidateScoreRow>;
  photos: Record<string, string>;
  blindScreening: boolean;
  onClose: () => void;
  onStageChange: (candidateId: string, stage: PipelineStage) => void;
}

export default function CompareModal({
  candidateIds,
  candidates,
  scores,
  photos,
  blindScreening,
  onClose,
  onStageChange,
}: Props) {
  const { t } = useLanguage();

  // Find matching document rows
  const selectedCandidates = useMemo(() => {
    return candidates.filter((c) => candidateIds.includes(c.id));
  }, [candidates, candidateIds]);

  // Compute skill intersections to highlight common vs unique skills
  const skillAnalysis = useMemo(() => {
    if (selectedCandidates.length === 0) return { common: new Set<string>(), unique: {} };

    // Get all skills per candidate
    const candidateSkills = selectedCandidates.map((c) => {
      const list = c.campos?.skills || [];
      return new Set(list.map((s) => s.toLowerCase().trim()));
    });

    // Intersection
    const common = new Set<string>();
    if (candidateSkills.length > 1) {
      const firstSet = candidateSkills[0];
      firstSet.forEach((skill) => {
        if (candidateSkills.every((set) => set.has(skill))) {
          // Find original case from candidate list
          const original = selectedCandidates[0].campos?.skills?.find(
            (s) => s.toLowerCase().trim() === skill
          );
          if (original) common.add(original);
        }
      });
    }

    return { common };
  }, [selectedCandidates]);

  function getTranslatedEdu(edu: string): string {
    switch (edu) {
      case "High School": return t("edu_high_school");
      case "Technical": return t("edu_technical");
      case "Bachelor's": return t("edu_bachelors");
      case "Master's": return t("edu_masters");
      case "Doctorate": return t("edu_doctorate");
      default: return edu;
    }
  }

  function getTranslatedStage(value: string): string {
    switch (value) {
      case "new": return t("stage_new");
      case "reviewed": return t("stage_reviewed");
      case "phone_screen": return t("stage_phone_screen");
      case "interview": return t("stage_interview");
      case "offer": return t("stage_offer");
      case "hired": return t("stage_hired");
      case "rejected": return t("stage_rejected");
      default: return value;
    }
  }

  if (selectedCandidates.length === 0) return null;

  return (
    <div className="compare-overlay" onClick={onClose}>
      <div className="compare-modal" onClick={(e) => e.stopPropagation()}>
        <div className="compare-header">
          <h2>{t("compareCandidatesTitle")} ({selectedCandidates.length})</h2>
          <button className="compare-close" onClick={onClose} title={t("closeBtn")}>
            ✕
          </button>
        </div>

        <div className="compare-grid" style={{ "--cols": selectedCandidates.length } as React.CSSProperties}>
          {selectedCandidates.map((c) => {
            const score = scores[c.id];
            const skills = c.campos?.skills || [];
            const photoUrl = photos[c.id];
            const meta = getStageMeta(c.stage);

            return (
              <div key={c.id} className="compare-column">
                {/* Visual Header card */}
                <div className="compare-col-header">
                  <div className="compare-photo">
                    {photoUrl && !blindScreening ? (
                      <img src={photoUrl} alt={blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)} />
                    ) : (
                      <div className="compare-photo-empty">
                        <span>{anonymizeAvatar(c.id)}</span>
                      </div>
                    )}
                  </div>
                  <h3>{blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}</h3>
                  
                  <div className="compare-score-section">
                    {score?.status === "done" && score.score != null ? (
                      <div className="compare-score-badge" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <ScoreRing score={score.score} size="sm" />
                        <span className="score-lbl">{t("matchScore")}</span>
                      </div>
                    ) : score?.status === "processing" ? (
                      <ScoreRing score={null} size="sm" status="processing" />
                    ) : (
                      <span className="score-badge">—</span>
                    )}
                  </div>

                  <div className="compare-stage-select">
                    <select
                      className="stage-select"
                      value={c.stage}
                      onChange={(e) => onStageChange(c.id, e.target.value as PipelineStage)}
                      style={{ color: meta.color, borderColor: meta.color }}
                    >
                      {PIPELINE_STAGES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {getTranslatedStage(s.value)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Experience & Education */}
                <div className="compare-section">
                  <h4 className="compare-section-title">{t("summaryLabel")}</h4>
                  <div className="compare-meta-item">
                    <strong>{t("experience")}:</strong> {c.campos?.yearsExperience != null ? (c.campos.yearsExperience === 0 ? t("noExperience") : `${c.campos.yearsExperience} ${c.campos.yearsExperience === 1 ? t("yearSuffix") : t("yearsSuffix")}`) : t("notSpecified")}
                  </div>
                  <div className="compare-meta-item">
                    <strong>{t("education")}:</strong> {c.campos?.educationLevel ? getTranslatedEdu(c.campos.educationLevel) : t("notSpecified")}
                  </div>
                </div>

                {/* Skills Section */}
                <div className="compare-section">
                  <h4 className="compare-section-title">{t("skillsLabel")}</h4>
                  {skills.length > 0 ? (
                    <div className="habilidades-tags">
                      {skills.map((h, i) => {
                        const isCommon = skillAnalysis.common.has(h);
                        return (
                          <span
                            key={`${h}-${i}`}
                            className={`skill-tag ${isCommon ? "skill-tag--common" : "skill-tag--unique"}`}
                            title={isCommon ? "Shared skill among all selected" : "Unique to this candidate"}
                          >
                            {h} {isCommon && "🤝"}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="compare-empty-text">{t("notSpecified")}</p>
                  )}
                </div>

                {/* AI Analysis */}
                <div className="compare-section compare-section--ai">
                  <h4 className="compare-section-title">{t("aiFitAssessmentTitle")}</h4>
                  {score?.status === "done" ? (
                    <>
                      {score.strengths && (
                        <div className="compare-score-item strengths">
                          <strong>{t("strengthsLabel")}:</strong>
                          <p>{score.strengths}</p>
                        </div>
                      )}
                      {score.flags && score.flags.toLowerCase() !== "none" && (
                        <div className="compare-score-item flags">
                          <strong>{t("gapsFlagsLabel")}:</strong>
                          <p>{score.flags}</p>
                        </div>
                      )}
                      {score.reasoning && (
                        <div className="compare-score-item reasoning">
                          <strong>{t("justificationLabel")}:</strong>
                          <p className="detail-text-muted">{score.reasoning}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="compare-empty-text">{t("noScoreYet")}</p>
                  )}
                </div>

                {/* Summary */}
                {c.campos?.summary && (
                  <div className="compare-section">
                    <h4 className="compare-section-title">{t("summaryLabel")}</h4>
                    <p className="compare-summary-text">{c.campos.summary}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

