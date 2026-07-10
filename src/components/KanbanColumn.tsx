import { useDroppable } from "@dnd-kit/core";
import { DocumentRow, CandidateScoreRow, PipelineStage } from "../lib/supabase";
import KanbanCard from "./KanbanCard";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  stage: { value: PipelineStage; label: string; color: string };
  candidates: DocumentRow[];
  scores: Record<string, CandidateScoreRow>;
  jobOpening: import("../lib/supabase").JobProfileRow | null;
  onCardClick: (c: DocumentRow) => void;
  blindScreening?: boolean;
}

export default function KanbanColumn({ stage, candidates, scores, jobOpening, onCardClick, blindScreening = false }: Props) {
  const { t } = useLanguage();
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${stage.value}`,
    data: { stage: stage.value },
  });

  return (
    <div
      ref={setNodeRef}
      className={`kanban-column ${isOver ? "kanban-column--over" : ""}`}
      style={{ "--column-color": stage.color } as React.CSSProperties}
    >
      <div className="kanban-column-header">
        <span
          className="kanban-column-indicator"
          style={{ background: stage.color }}
        />
        <span className="kanban-column-title">{stage.label}</span>
        <span className="kanban-column-count">{candidates.length}</span>
      </div>

      <div className="kanban-column-body">
        {candidates.length === 0 && !isOver && (
          <div className="kanban-empty">
            <p>{t("noCandidates")}</p>
          </div>
        )}

        {candidates.map((c) => (
          <KanbanCard
            key={c.id}
            candidate={c}
            score={jobOpening ? scores[c.id] ?? null : null}
            onClick={() => onCardClick(c)}
            blindScreening={blindScreening}
          />
        ))}

        {isOver && (
          <div className="kanban-ghost-dropzone">
            <span>{t("dropHere")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
