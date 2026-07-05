import { useDraggable } from "@dnd-kit/core";
import { DocumentRow, CandidateScoreRow } from "../lib/supabase";
import { getScoreLevel } from "../lib/scoring";
import { anonymizeName } from "../lib/anonymize";

interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  onClick: () => void;
  blindScreening?: boolean;
}

export default function KanbanCard({ candidate, score, onClick, blindScreening = false }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: candidate.id,
    data: { candidate },
  });

  const style: React.CSSProperties = {
    transform: transform
      ? `translate(${transform.x}px, ${transform.y}px)`
      : undefined,
    opacity: isDragging ? 0.4 : 1,
    cursor: isDragging ? "grabbing" : "grab",
  };

  const campos = candidate.campos;
  const skills = campos?.skills ?? [];

  return (
    <div
      ref={setNodeRef}
      className={`kanban-card ${isDragging ? "kanban-card--dragging" : ""} ${candidate.selected ? "kanban-card--selected" : ""}`}
      style={style}
      {...listeners}
      {...attributes}
    >
      <div className="kanban-card-content" onClick={onClick}>
        <div className="kanban-card-header">
          <span className="kanban-card-name">
            {blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)}
          </span>
          {candidate.selected && (
            <span className="kanban-card-star" title="Selected">★</span>
          )}
        </div>

        {(campos?.yearsExperience != null || campos?.educationLevel) && (
          <div className="kanban-card-meta">
            {campos?.yearsExperience != null && (
              <span>{campos.yearsExperience} yrs</span>
            )}
            {campos?.educationLevel && (
              <span>{campos.educationLevel}</span>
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
            <span className={`score-badge score--${getScoreLevel(score.score)}`}>
              {score.score}
            </span>
          </div>
        )}

        {candidate.status === "processing" && (
          <p className="kanban-card-processing">Analyzing…</p>
        )}
        {candidate.status === "error" && (
          <p className="kanban-card-error">Error</p>
        )}
      </div>
    </div>
  );
}
