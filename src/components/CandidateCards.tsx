import { useState } from "react";
import { JobProfileRow, DocumentRow, getStageMeta, PipelineStage } from "../lib/supabase";
import { UseCandidatesReturn } from "../hooks/useCandidates";
import { UseBatchSelectionReturn } from "../hooks/useBatchSelection";
import { exportCandidatesCsv } from "../lib/exportCsv";
import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport, anonymizeAvatar } from "../lib/anonymize";
import CandidateDetailModal from "./CandidateDetailModal";
import BatchActionBar from "./BatchActionBar";
import ScoreRing from "./ScoreRing";

interface Props {
  candidates: UseCandidatesReturn;
  batch: UseBatchSelectionReturn;
  jobOpening: JobProfileRow | null;
  selectedOnly: boolean;
  blindScreening?: boolean;
  onCompare?: () => void;
  semanticResults?: Record<string, import("../hooks/useSemanticSearch").SemanticSearchResult> | null;
  onScore?: (force: boolean) => void;
}

export default function CandidateCards({
  candidates: {
    loading,
    sortedCandidates,
    scores,
    photos,
    notes,
    noteCounts,
    toggleSelection,
    updateStage,
    fetchNotes,
    addNote,
    deleteNote,
    remove,
    getSignedUrl,
    updateHumanOverride,
  },
  batch,
  jobOpening,
  selectedOnly,
  blindScreening = false,
  onCompare,
  semanticResults,
  onScore,
}: Props) {
  const [detailCandidate, setDetailCandidate] = useState<DocumentRow | null>(null);
  const [detailInitialShowResume, setDetailInitialShowResume] = useState(false);

  const hasBatchSelection = batch.checkedIds.size > 0;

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

  const candidateIds = sortedCandidates.map((c) => c.id);
  const allChecked = batch.isAllChecked(candidateIds);
  const someChecked = batch.isSomeChecked(candidateIds);

  function handleBatchStageChange(stage: PipelineStage) {
    batch.checkedIds.forEach((id) => updateStage(id, stage));
    batch.clearAll();
  }

  function handleBatchToggleStar() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    candidates.forEach((c) => toggleSelection(c));
    batch.clearAll();
  }

  function handleBatchExportCsv() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    exportCandidatesCsv(candidates, scores, jobOpening?.titulo ?? null, blindScreening);
  }

  function handleBatchDelete() {
    const candidates = sortedCandidates.filter((c) => batch.checkedIds.has(c.id));
    if (!confirm(`Delete ${candidates.length} candidate(s)? This cannot be undone.`)) return;
    candidates.forEach((c) => remove(c, true));
    batch.clearAll();
  }

  function handleBatchScore(force: boolean) {
    if (onScore) {
      onScore(force);
      batch.clearAll();
    }
  }

  return (
    <>
      <div className="cards-select-all-bar">
        <button
          type="button"
          className={`btn btn-ghost btn-sm select-all-btn ${allChecked ? "select-all-btn--checked" : someChecked ? "select-all-btn--indeterminate" : ""}`}
          onClick={() => batch.toggleAll(candidateIds)}
          title={allChecked ? "Deselect all candidates" : "Select all candidates"}
          aria-label={allChecked ? "Deselect all candidates" : "Select all candidates"}
        >
          <span className="select-all-icon-box">
            {allChecked ? "✓" : someChecked ? "–" : ""}
          </span>
          <span>{allChecked ? "Deselect All" : "Select All"} ({candidateIds.length})</span>
        </button>
      </div>

      <div className="cards-grid">
        {sortedCandidates.map((c) => {
          const score = jobOpening ? scores[c.id] : null;
          const skills = c.campos?.skills ?? [];
          const extraSkillsCount = skills.length > 6 ? skills.length - 6 : 0;
          const stageMeta = getStageMeta(c.stage);
          const noteCount = noteCounts[c.id] ?? 0;
          const isChecked = batch.checkedIds.has(c.id);

          return (
            <div
              key={c.id}
              className={`candidate-card ${c.selected ? "candidate-card--sel" : ""}`}
            >
              {/* Batch checkbox */}
              <button
                className={`card-checkbox ${isChecked ? "card-checkbox--checked" : ""} ${hasBatchSelection ? "card-checkbox--visible" : ""}`}
                onClick={(e) => { e.stopPropagation(); batch.toggleOne(c.id); }}
                title={isChecked ? "Deselect" : "Select for batch action"}
                aria-label={isChecked ? "Deselect candidate" : "Select candidate for batch action"}
              >
                {isChecked ? "✓" : ""}
              </button>

              <button
                id={`star-${c.id}`}
                className="card-star"
                onClick={() => toggleSelection(c)}
                title={c.selected ? "Remove from selected" : "Select"}
                aria-label={c.selected ? "Remove from selected" : "Add to selected"}
              >
                {c.selected ? "★" : "☆"}
              </button>

              <div
                className="card-photo"
                onClick={() => setDetailCandidate(c)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailCandidate(c); } }}
                style={{ cursor: "pointer" }}
                title="View details"
                role="button"
                tabIndex={0}
                aria-label={`View resume details for ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
              >
                {photos[c.id] && !blindScreening ? (
                  <img
                    src={photos[c.id]}
                    alt={`Resume preview of ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}`}
                  />
                ) : (
                  <div className="card-photo-empty">
                    <span>{anonymizeAvatar(c.id)}</span>
                  </div>
                )}

                {score?.status === "done" && score.score !== null && (
                  <div className="card-score">
                    <ScoreRing score={score.score} size="sm" />
                  </div>
                )}
                {score?.status === "processing" && (
                  <div className="card-score">
                    <ScoreRing score={null} size="sm" status="processing" />
                  </div>
                )}
                {c.status !== "done" && (
                  <span className={`card-status-dot status--${c.status}`} title={c.status} />
                )}
              </div>

              <div className="card-body" onClick={() => setDetailCandidate(c)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailCandidate(c); } }} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Open ${blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)} details`}>

                <h3>{blindScreening ? anonymizeName(c.id) : (c.campos?.fullName || c.file_name)}</h3>

                {/* Stage badge */}
                <span
                  className="stage-badge"
                  style={{
                    color: stageMeta.color,
                    borderColor: stageMeta.color,
                    background: `${stageMeta.color}18`,
                  }}
                >
                  {stageMeta.label}
                </span>

                {semanticResults?.[c.id] && (
                  <div className="semantic-badge" title={semanticResults[c.id].reason}>
                    <span className="semantic-badge-score">AI Match: {semanticResults[c.id].relevance}/5</span>
                    <p className="semantic-badge-reason">{semanticResults[c.id].reason}</p>
                  </div>
                )}

                <div className="card-contact-group">
                  {!blindScreening && c.campos?.age != null && (
                    <p className="card-contact">{c.campos.age} yrs</p>
                  )}
                  {c.campos?.email && (
                    <p className="card-contact">✉ {blindScreening ? anonymizeEmail() : c.campos.email}</p>
                  )}
                  {c.campos?.phone && (
                    <p className="card-contact">☎ {blindScreening ? anonymizePhone() : c.campos.phone}</p>
                  )}
                  {c.campos?.passport && (
                    <p className="card-contact">🪪 {blindScreening ? anonymizePassport() : c.campos.passport}</p>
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
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDetailCandidate(c);
                      setDetailInitialShowResume(true);
                    }}
                  >
                    View full resume →
                  </a>
                  {noteCount > 0 && (
                    <span className="card-note-count" title={`${noteCount} note(s)`}>
                      📝 {noteCount}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <BatchActionBar
        count={batch.checkedIds.size}
        onStageChange={handleBatchStageChange}
        onToggleStar={handleBatchToggleStar}
        onExportCsv={handleBatchExportCsv}
        onDelete={handleBatchDelete}
        onClear={batch.clearAll}
        onCompare={onCompare}
        onScore={onScore ? handleBatchScore : undefined}
      />

      {detailCandidate && (
        <CandidateDetailModal
          candidate={detailCandidate}
          score={jobOpening ? scores[detailCandidate.id] ?? null : null}
          photoUrl={photos[detailCandidate.id] ?? null}
          notes={notes[detailCandidate.id] ?? []}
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
