import { useState } from "react";
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { JobProfileRow, DocumentRow, PIPELINE_STAGES, PipelineStage } from "../lib/supabase";
import { useCandidates, CandidateFilters, EMPTY_FILTERS, SortField, SortDir } from "../hooks/useCandidates";
import KanbanColumn from "./KanbanColumn";
import KanbanCard from "./KanbanCard";
import CandidateDetailModal from "./CandidateDetailModal";

interface Props {
  userId: string;
  refreshKey: number;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  onDelete?: (id: string) => void;
  filters?: CandidateFilters;
  sortField?: SortField;
  sortDir?: SortDir;
}

export default function KanbanBoard({
  userId,
  refreshKey,
  jobOpening,
  selectedOnly,
  onDelete,
  filters = EMPTY_FILTERS,
  sortField = "date",
  sortDir = "desc",
}: Props) {
  const {
    loading,
    sortedCandidates,
    scores,
    notes,
    photos,
    updateStage,
    fetchNotes,
    addNote,
    deleteNote,
    getSignedUrl,
  } = useCandidates(userId, refreshKey, jobOpening, selectedOnly, onDelete, filters, sortField, sortDir);

  const [detailCandidate, setDetailCandidate] = useState<DocumentRow | null>(null);
  const [activeCandidate, setActiveCandidate] = useState<DocumentRow | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px movement before drag starts (allows click)
      },
    })
  );

  // Group candidates by pipeline stage
  const grouped = PIPELINE_STAGES.reduce((acc, stage) => {
    acc[stage.value] = sortedCandidates.filter((c) => c.stage === stage.value);
    return acc;
  }, {} as Record<PipelineStage, DocumentRow[]>);

  function handleDragStart(event: DragStartEvent) {
    const candidate = event.active.data.current?.candidate as DocumentRow | undefined;
    setActiveCandidate(candidate ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveCandidate(null);

    const { active, over } = event;
    if (!over) return;

    const candidateId = active.id as string;
    const overId = over.id as string;

    // Determine target stage from the droppable column ID
    let targetStage: PipelineStage | null = null;
    if (overId.startsWith("column-")) {
      targetStage = overId.replace("column-", "") as PipelineStage;
    }

    if (!targetStage) return;

    // Find the candidate and check if stage actually changed
    const candidate = sortedCandidates.find((c) => c.id === candidateId);
    if (!candidate || candidate.stage === targetStage) return;

    updateStage(candidateId, targetStage);
  }

  async function handleViewPdf(storagePath: string) {
    const url = await getSignedUrl(storagePath);
    window.open(url, "_blank", "noopener,noreferrer");
  }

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
    <>
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-board">
          {PIPELINE_STAGES.map((stage) => (
            <KanbanColumn
              key={stage.value}
              stage={stage}
              candidates={grouped[stage.value]}
              scores={scores}
              jobOpening={jobOpening}
              onCardClick={setDetailCandidate}
            />
          ))}
        </div>

        <DragOverlay>
          {activeCandidate ? (
            <KanbanCard
              candidate={activeCandidate}
              score={jobOpening ? scores[activeCandidate.id] ?? null : null}
              onClick={() => {}}
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      {detailCandidate && (
        <CandidateDetailModal
          candidate={detailCandidate}
          score={jobOpening ? scores[detailCandidate.id] ?? null : null}
          photoUrl={photos[detailCandidate.id] ?? null}
          notes={notes[detailCandidate.id] ?? []}
          onClose={() => setDetailCandidate(null)}
          onStageChange={(id, stage) => {
            updateStage(id, stage);
            setDetailCandidate((prev) => prev ? { ...prev, stage } : null);
          }}
          onAddNote={addNote}
          onDeleteNote={deleteNote}
          onViewPdf={handleViewPdf}
          onFetchNotes={fetchNotes}
        />
      )}
    </>
  );
}
