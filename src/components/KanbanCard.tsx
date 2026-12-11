import { useDraggable } from "@dnd-kit/core";
import { DocumentRow, CandidateScoreRow } from "../lib/supabase";
import { anonymizeName } from "../lib/anonymize";
import ScoreRing from "./ScoreRing";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  onClick: () => void;
  blindScreening?: boolean;
}

export default function KanbanCard({ candidate, score, onClick, blindScreening = false }: Props) {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: candidate.id,
    data: { candidate },
  });

  const style: React.CSSProperties = {
    transform: transform
      ? `translate(${transform.x}px, ${transform.y}px)`
      : undefined,
    opacity: isDragging ? 0.4 : 1,
  };

  const campos = candidate.campos;
  const skills = campos?.skills ?? [];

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

  return (
    <div
      ref={setNodeRef}
      className={`kanban-card ${isDragging ? "kanban-card--dragging" : ""} ${candidate.selected ? "kanban-card--selected" : ""}`}
      style={style}
    >
      <div
        className="kanban-card-content"
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
      >
        <div className="kanban-card-header">
          <span className="kanban-card-name">
            {blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            {candidate.selected && (
              <span className="kanban-card-star" title={t("toggleStarAction")}>★</span>
            )}
            <button
              type="button"
              className="kanban-drag-handle"
              aria-label="Drag candidate"
              style={{ touchAction: "none", cursor: isDragging ? "grabbing" : "grab" }}
              onClick={(e) => e.stopPropagation()}
              {...listeners}
              {...attributes}
            >
              ⠿
            </button>
          </div>
        </div>

        {(campos?.yearsExperience != null || campos?.educationLevel) && (
          <div className="kanban-card-meta">
            {campos?.yearsExperience != null && (
              <span>
                {campos.yearsExperience === 0
                  ? t("noExperience")
                  : `${campos.yearsExperience} ${campos.yearsExperience === 1 ? t("yearSuffix") : t("yearsSuffix")}`}
              </span>
            )}
            {campos?.educationLevel && (
              <span>{getTranslatedEdu(campos.educationLevel)}</span>
            )}
          </div>
        )}

        {skills.length > 0 && (
          <div className="kanban-card-skills">
            {skills.slice(0, 3).map((s, i) => (
              <span key={`${s}-${i}`} className="skill-tag">{s}</span>
            ))}
            {skills.length > 3 && (
              <span className="skill-tag skill-tag--extra">+{skills.length - 3}</span>
            )}
          </div>
        )}

        {score?.status === "done" && score.score !== null && (
          <div className="kanban-card-score">
            <ScoreRing score={score.score} size="sm" />
          </div>
        )}

        {candidate.status === "processing" && (
          <p className="kanban-card-processing">{t("analyzingResume")}</p>
        )}
        {candidate.status === "error" && (
          <p className="kanban-card-error">{t("errorProcessing")}</p>
        )}
      </div>
    </div>
  );
}

