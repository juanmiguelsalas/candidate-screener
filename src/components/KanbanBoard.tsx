import { useState } from "react";
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { JobProfileRow, DocumentRow, PIPELINE_STAGES, PipelineStage } from "../lib/supabase";
import { UseCandidatesReturn } from "../hooks/useCandidates";
import KanbanColumn from "./KanbanColumn";
import KanbanCard from "./KanbanCard";
import CandidateDetailModal from "./CandidateDetailModal";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidates: UseCandidatesReturn;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  blindScreening?: boolean;
}

export default function KanbanBoard({
  candidates: {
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
    updateHumanOverride,
  },
  jobOpening,
  selectedOnly,
  blindScreening = false,
}: Props) {
  const [detailCandidate, setDetailCandidate] = useState<DocumentRow | null>(null);
  const [detailInitialShowResume, setDetailInitialShowResume] = useState(false);
  const [activeCandidate, setActiveCandidate] = useState<DocumentRow | null>(null);
  const { t } = useLanguage();

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 8, // 8px movement before drag starts (allows click)
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250, // 250ms press and hold before drag starts, letting fast touch movements scroll
        tolerance: 5, // aborts drag if the touch moves more than 5px before delay ends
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



  if (loading) return <p className="empty-state">{t("loadingCandidates")}</p>;
  if (sortedCandidates.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon">{selectedOnly ? "⭐" : "📄"}</span>
        <span className="empty-state-title">
          {selectedOnly ? t("noCandidatesSelected") : t("noResumesUploaded")}
        </span>
        <span className="empty-state-sub">
          {selectedOnly
            ? t("starCandidatesTip")
            : t("dropPdfsTip")}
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
              blindScreening={blindScreening}
            />
          ))}
        </div>

        <DragOverlay>
          {activeCandidate ? (
            <KanbanCard
              candidate={activeCandidate}
              score={jobOpening ? scores[activeCandidate.id] ?? null : null}
              onClick={() => { }}
              blindScreening={blindScreening}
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
          jobTitle={jobOpening?.titulo}
          jobCriteria={jobOpening?.scorecard_criteria}
          onClose={() => {
            setDetailCandidate(null);
            setDetailInitialShowResume(false);
          }}
          onStageChange={(id, stage) => {
            updateStage(id, stage);
            setDetailCandidate((prev) => prev ? { ...prev, stage } : null);
          }}
          onAddNote={addNote}
          onDeleteNote={deleteNote}
          getSignedUrl={getSignedUrl}
          onFetchNotes={fetchNotes}
          blindScreening={blindScreening}
          initialShowResume={detailInitialShowResume}
          onUpdateHumanOverride={updateHumanOverride}
        />
      )}
    </>
  );
}
