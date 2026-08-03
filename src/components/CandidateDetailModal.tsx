import { useState, useEffect, useCallback } from "react";
import {
  DocumentRow,
  CandidateScoreRow,
  CandidateNoteRow,
  PipelineStage,
  PIPELINE_STAGES,
  getStageMeta,
} from "../lib/supabase";

import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport, anonymizeAvatar } from "../lib/anonymize";
import PdfViewerModal from "./PdfViewerModal";
import ScoreRing from "./ScoreRing";
import CandidateMediaGallery from "./CandidateMediaGallery";
import SendEmailModal from "./SendEmailModal";
import { useLanguage } from "../context/LanguageContext";


interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  photoUrl: string | null;
  notes: CandidateNoteRow[];
  jobTitle?: string;
  onClose: () => void;
  onStageChange: (candidateId: string, stage: PipelineStage) => void;
  onAddNote: (candidateId: string, content: string) => Promise<CandidateNoteRow | null>;
  onDeleteNote: (noteId: string, candidateId: string) => void;
  getSignedUrl: (storagePath: string) => Promise<string>;
  onFetchNotes: (candidateId: string) => void;
  blindScreening?: boolean;
  initialShowResume?: boolean;
  onUpdateHumanOverride?: (candidateId: string, isReviewed: boolean, scoreVal: number | null, notesText: string | null) => Promise<void>;
}

export default function CandidateDetailModal({
  candidate,
  score,
  photoUrl,
  notes,
  jobTitle,
  onClose,
  onStageChange,
  onAddNote,
  onDeleteNote,
  getSignedUrl,
  onFetchNotes,
  blindScreening = false,
  initialShowResume = false,
  onUpdateHumanOverride,
}: Props) {
  const { t, language } = useLanguage();
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [showSendEmailModal, setShowSendEmailModal] = useState(false);

  const [isReviewed, setIsReviewed] = useState(false);
  const [useOverride, setUseOverride] = useState(false);
  const [overrideScore, setOverrideScore] = useState("");
  const [overrideNotes, setOverrideNotes] = useState("");
  const [savingOverride, setSavingOverride] = useState(false);

  useEffect(() => {
    setIsReviewed(score?.is_human_reviewed ?? false);
    setUseOverride(score?.human_override_score != null);
    setOverrideScore(score?.human_override_score != null ? String(score.human_override_score) : "");
    setOverrideNotes(score?.reviewer_notes ?? "");
  }, [score]);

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

  async function handleSaveOverride() {
    if (!onUpdateHumanOverride) return;
    setSavingOverride(true);
    const scoreVal = useOverride && overrideScore.trim() !== "" ? parseInt(overrideScore, 10) : null;
    if (useOverride && (scoreVal == null || isNaN(scoreVal) || scoreVal < 0 || scoreVal > 100)) {
      alert(t("invalidOverrideScore"));
      setSavingOverride(false);
      return;
    }
    try {
      await onUpdateHumanOverride(candidate.id, isReviewed, scoreVal, overrideNotes.trim() || null);
    } catch (err) {
      console.error(err);
      alert(t("overrideSaveError"));
    } finally {
      setSavingOverride(false);
    }
  }

  const [showResumeSplit, setShowResumeSplit] = useState(initialShowResume);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingPdfUrl, setLoadingPdfUrl] = useState(false);

  const fetchPdfUrl = useCallback(async () => {
    if (signedUrl) return;
    try {
      setLoadingPdfUrl(true);
      const url = await getSignedUrl(candidate.storage_path);
      setSignedUrl(url);
    } catch (err) {
      console.error("Failed to load PDF resume url:", err);
    } finally {
      setLoadingPdfUrl(false);
    }
  }, [candidate.storage_path, getSignedUrl, signedUrl]);

  useEffect(() => {
    if (showResumeSplit) {
      fetchPdfUrl();
    }
  }, [showResumeSplit, fetchPdfUrl]);

  // Load URL on mount if initialShowResume is true
  useEffect(() => {
    if (initialShowResume) {
      setShowResumeSplit(true);
      fetchPdfUrl();
    }
  }, [initialShowResume, fetchPdfUrl]);

  // Reset signed URL when candidate ID changes
  useEffect(() => {
    setSignedUrl(null);
  }, [candidate.id]);

  const handleToggleResume = () => {
    setShowResumeSplit((prev) => !prev);
  };
  const campos = candidate.campos;
  const meta = getStageMeta(candidate.stage);
  const skills = campos?.skills ?? [];

  // Fetch notes when modal opens
  useEffect(() => {
    onFetchNotes(candidate.id);
  }, [candidate.id, onFetchNotes]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleAddNote() {
    if (!noteText.trim()) return;
    setAddingNote(true);
    await onAddNote(candidate.id, noteText.trim());
    setNoteText("");
    setAddingNote(false);
  }

  return (
    <div className="detail-overlay" onClick={onClose}>
      <div className={`detail-modal ${showResumeSplit ? "detail-modal--resume-only" : ""}`} onClick={(e) => e.stopPropagation()}>
        <button className="detail-close" onClick={onClose} title={t("closeBtn")}>
          ✕
        </button>

        <div className="detail-modal-layout">
          {!showResumeSplit && (
            <div className="detail-modal-info-pane">
              {/* Header */}
              <div className="detail-header">
                <div className="detail-photo">
                  {photoUrl && !blindScreening ? (
                    <img src={photoUrl} alt={blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)} />
                  ) : (
                    <div className="detail-photo-empty">
                      <span>{anonymizeAvatar(candidate.id)}</span>
                    </div>
                  )}
                </div>
                <div className="detail-header-info">
                  <h2>{blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)}</h2>
                  <div className="detail-contact">
                    {campos?.email && <span>✉ {blindScreening ? anonymizeEmail() : campos.email}</span>}
                    {campos?.phone && <span>☎ {blindScreening ? anonymizePhone() : campos.phone}</span>}
                    {campos?.passport && <span>🪪 {blindScreening ? anonymizePassport() : campos.passport}</span>}
                    {!blindScreening && campos?.age != null && <span>{campos.age} {t("yearsSuffix")}</span>}
                    <button
                      type="button"
                      className="btn-send-email-badge"
                      onClick={() => setShowSendEmailModal(true)}
                      title={t("sendEmailBtn")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "3px 10px",
                        borderRadius: "6px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        background: "rgba(99, 102, 241, 0.15)",
                        color: "var(--accent-hover, #818cf8)",
                        border: "1px solid rgba(99, 102, 241, 0.3)",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      ✉ {t("sendEmailBtn")}
                    </button>
                  </div>
                  <div className="detail-meta-row">
                    {campos?.yearsExperience != null && (
                      <span className="detail-meta-chip">
                        {campos.yearsExperience === 0
                          ? t("noExperience")
                          : `${campos.yearsExperience} ${campos.yearsExperience === 1 ? t("yearSuffix") : t("yearsSuffix")} ${t("experience").toLowerCase()}`}
                      </span>
                    )}
                    {campos?.educationLevel && (
                      <span className="detail-meta-chip">{getTranslatedEdu(campos.educationLevel)}</span>
                    )}
                  </div>
                </div>
              </div>

              {candidate.status === "error" && (
                <div className="auth-error" style={{ margin: "16px 0", wordBreak: "break-word" }}>
                  <strong>{t("errorProcessing")}:</strong>
                  <p style={{ marginTop: "4px", fontSize: "0.85rem" }}>
                    {candidate.error_message || t("unknownAiError")}
                  </p>
                </div>
              )}

              {/* Stage selector */}
              <div className="detail-stage-section">
                <label className="detail-label">{t("pipelineStage")}</label>
                <div className="detail-stage-pills">
                  {PIPELINE_STAGES.map((s) => (
                    <button
                      key={s.value}
                      className={`stage-pill ${candidate.stage === s.value ? "stage-pill--active" : ""}`}
                      style={{
                        "--pill-color": s.color,
                        borderColor: candidate.stage === s.value ? s.color : undefined,
                        background: candidate.stage === s.value ? `${s.color}22` : undefined,
                        color: candidate.stage === s.value ? s.color : undefined,
                      } as React.CSSProperties}
                      onClick={() => onStageChange(candidate.id, s.value)}
                    >
                      {getTranslatedStage(s.value)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skills */}
              {skills.length > 0 && (
                <div className="detail-section">
                  <label className="detail-label">{t("skillsLabel")}</label>
                  <div className="habilidades-tags">
                    {skills.map((h, i) => (
                      <span key={`${h}-${i}`} className="skill-tag">
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary */}
              {campos?.summary && (
                <div className="detail-section">
                  <label className="detail-label">{t("summaryLabel")}</label>
                  <p className="detail-text">{campos.summary}</p>
                </div>
              )}

              {/* Photos and Videos Media Gallery */}
              <div className="detail-section">
                <CandidateMediaGallery
                  candidateId={candidate.id}
                  userId={candidate.user_id}
                  blindScreening={blindScreening}
                />
              </div>

              {/* Score breakdown */}
              {score?.status === "done" && score.score != null && (
                <div className="detail-section">
                  <label className="detail-label">{t("aiFitAssessmentTitle")} & {t("humanOverrideLabel")}</label>
                  <div className="detail-score-header" style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                    <ScoreRing score={score.human_override_score ?? score.score} size="lg" />
                    <span className="detail-score-label">/100</span>
                    {score.human_override_score != null && (
                      <span className="badge badge-override" style={{ fontSize: "0.75rem", padding: "4px 8px", borderRadius: "4px", background: "var(--accent-muted)", color: "var(--accent-hover)", border: "1px solid rgba(99,102,241,0.2)", fontWeight: 600 }}>
                        {t("overrideActive", { score: score.score })}
                      </span>
                    )}
                    {score.is_human_reviewed && score.human_override_score == null && (
                      <span className="badge badge-reviewed" style={{ fontSize: "0.75rem", padding: "4px 8px", borderRadius: "4px", background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid rgba(16,185,129,0.2)", fontWeight: 600 }}>
                        {t("humanReviewed")}
                      </span>
                    )}
                  </div>
                  {score.strengths && (
                    <p className="detail-score-item strengths">✓ {score.strengths}</p>
                  )}
                  {score.flags && score.flags.toLowerCase() !== "none" && (
                    <p className="detail-score-item flags">⚠ {score.flags}</p>
                  )}
                  {score.reasoning && (
                    <p className="detail-score-item detail-text-muted">{score.reasoning}</p>
                  )}

                  {/* Human Oversight Box */}
                  <div className="human-override-box" style={{ marginTop: "16px", padding: "16px", background: "rgba(255,255,255,0.01)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <h4 style={{ margin: "0 0 12px 0", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--text-muted)" }}>
                      {t("humanOverrideLabel")}
                    </h4>
                    
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <label style={{ display: "flex", gap: "8px", fontSize: "0.85rem", cursor: "pointer", alignItems: "center" }}>
                        <input
                          type="checkbox"
                          checked={isReviewed}
                          onChange={(e) => setIsReviewed(e.target.checked)}
                          id="reviewed-checkbox"
                        />
                        <span>{t("markReviewedDesc")}</span>
                      </label>

                      <label style={{ display: "flex", gap: "8px", fontSize: "0.85rem", cursor: "pointer", alignItems: "center" }}>
                        <input
                          type="checkbox"
                          checked={useOverride}
                          onChange={(e) => setUseOverride(e.target.checked)}
                          id="override-checkbox"
                        />
                        <span>{t("overrideScoreDesc")}</span>
                      </label>

                      {useOverride && (
                        <div className="form-group" style={{ marginLeft: "22px", marginBottom: "4px" }}>
                          <label htmlFor="override-score-input" style={{ fontSize: "0.75rem", fontWeight: 600, display: "block", marginBottom: "4px" }}>{t("humanOverrideLabel")} (0-100)</label>
                          <input
                            id="override-score-input"
                            type="number"
                            min="0"
                            max="100"
                            value={overrideScore}
                            onChange={(e) => setOverrideScore(e.target.value)}
                            placeholder="e.g. 85"
                            style={{
                              background: "rgba(0,0,0,0.2)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "4px",
                              color: "var(--text)",
                              padding: "6px 10px",
                              width: "120px"
                            }}
                          />
                        </div>
                      )}

                      <div className="form-group">
                        <label htmlFor="override-notes-input" style={{ fontSize: "0.75rem", fontWeight: 600, display: "block", marginBottom: "4px" }}>{t("reviewerNotesLabel")}</label>
                        <textarea
                          id="override-notes-input"
                          value={overrideNotes}
                          onChange={(e) => setOverrideNotes(e.target.value)}
                          placeholder={t("reviewerNotesPlaceholder")}
                          rows={2}
                          style={{
                            background: "rgba(0,0,0,0.2)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: "4px",
                            color: "var(--text)",
                            padding: "8px 10px",
                            width: "100%",
                            resize: "vertical"
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={handleSaveOverride}
                        disabled={savingOverride}
                        style={{ alignSelf: "flex-start", marginTop: "4px" }}
                        id="save-override-btn"
                      >
                        {savingOverride ? t("savingReview") : t("saveHumanReview")}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="detail-section">
                <label className="detail-label">{t("commentsSectionTitle")} ({notes.length})</label>
                <div className="note-form">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={t("addCommentPlaceholder")}
                    rows={2}
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleAddNote}
                    disabled={addingNote || !noteText.trim()}
                  >
                    {addingNote ? t("addingComment") : t("addCommentBtn")}
                  </button>
                </div>
                {notes.length > 0 && (
                  <div className="notes-list">
                    {notes.map((note) => (
                      <div key={note.id} className="note-item">
                        <p className="note-content">{note.content}</p>
                        <div className="note-footer">
                          <span className="note-date">
                            {new Date(note.created_at).toLocaleDateString(language === "it" ? "it-IT" : "en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <button
                            className="note-delete"
                            onClick={() => onDeleteNote(note.id, candidate.id)}
                            title={t("deleteAction")}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="detail-footer">
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <button
                    className="btn btn-ghost"
                    onClick={handleToggleResume}
                  >
                    {t("viewResumeBtn")} →
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowSendEmailModal(true)}
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.82rem" }}
                  >
                    ✉ {t("sendEmailBtn")}
                  </button>
                </div>
                <span
                  className="stage-badge-inline"
                  style={{ color: meta.color, borderColor: meta.color }}
                >
                  {getTranslatedStage(candidate.stage)}
                </span>
              </div>
            </div>
          )}

          {showResumeSplit && (
            <div className="detail-modal-pdf-pane">
              {loadingPdfUrl ? (
                <div className="pdf-loading">{t("loadingFile")}</div>
              ) : signedUrl ? (
                <PdfViewerModal
                  candidate={candidate}
                  score={score}
                  signedUrl={signedUrl}
                  blindScreening={blindScreening}
                  onClose={() => setShowResumeSplit(false)}
                  inline={true}
                />
              ) : (
                <div className="pdf-error">{t("failedLoadResume")}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {showSendEmailModal && (
        <SendEmailModal
          candidateName={blindScreening ? anonymizeName(candidate.id) : (campos?.fullName || candidate.file_name)}
          candidateEmail={blindScreening ? undefined : (campos?.email || undefined)}
          candidateId={candidate.id}
          jobTitle={jobTitle}
          onClose={() => setShowSendEmailModal(false)}
          onAddNote={onAddNote}
        />
      )}
    </div>
  );
}

