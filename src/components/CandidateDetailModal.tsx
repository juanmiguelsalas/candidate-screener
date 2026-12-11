import { useState, useEffect, useCallback } from "react";
import {
  DocumentRow,
  CandidateScoreRow,
  CandidateNoteRow,
  PipelineStage,
  PIPELINE_STAGES,
  ScorecardCriterionConfig,
  getStageMeta,
} from "../lib/supabase";

import { anonymizeName, anonymizeEmail, anonymizePhone, anonymizePassport, anonymizeAvatar } from "../lib/anonymize";
import PdfViewerModal from "./PdfViewerModal";
import ScoreRing from "./ScoreRing";
import CandidateMediaGallery from "./CandidateMediaGallery";
import SendEmailModal from "./SendEmailModal";
import ScorecardPanel from "./ScorecardPanel";
import InterviewGuidePanel from "./InterviewGuidePanel";
import { useCandidateWorkspace } from "../hooks/useCandidateWorkspace";
import { useLanguage } from "../context/LanguageContext";
import { getLocaleTag } from "../lib/i18n";

type DetailTab = "notes" | "scorecard" | "interview" | "history";


interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  photoUrl: string | null;
  notes: CandidateNoteRow[];
  jobTitle?: string;
  jobCriteria?: ScorecardCriterionConfig[];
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
  jobCriteria,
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
  const [activeTab, setActiveTab] = useState<DetailTab>("notes");

  const workspace = useCandidateWorkspace(
    candidate.id,
    score?.job_profile_id ?? candidate.job_profile_id
  );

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

  // Reset signed URL when candidate ID changes
  useEffect(() => {
    setSignedUrl(null);
  }, [candidate.id]);

  // Sync initialShowResume prop
  useEffect(() => {
    if (initialShowResume) {
      setShowResumeSplit(true);
    }
  }, [initialShowResume]);

  // Fetch signed URL with cancellation guard when resume split is shown
  useEffect(() => {
    if (!showResumeSplit || signedUrl) {
      return;
    }
    let active = true;
    setLoadingPdfUrl(true);
    getSignedUrl(candidate.storage_path)
      .then((url) => {
        if (active) {
          setSignedUrl(url);
        }
      })
      .catch((err) => {
        console.error("Failed to load PDF resume url:", err);
      })
      .finally(() => {
        if (active) {
          setLoadingPdfUrl(false);
        }
      });
    return () => {
      active = false;
    };
  }, [showResumeSplit, signedUrl, candidate.storage_path, getSignedUrl]);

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
    <div className="detail-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className={`detail-modal ${showResumeSplit ? "detail-modal--resume-only" : ""}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="detail-close" onClick={onClose} title={t("closeBtn")} aria-label={t("closeBtn")}>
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
                  <div className="detail-score-header detail-score-header--ring">
                    <ScoreRing score={score.human_override_score ?? score.score} size="lg" />
                    <span className="detail-score-label">/100</span>
                    {score.human_override_score != null && (
                      <span className="badge badge-override">
                        {t("overrideActive", { score: score.score })}
                      </span>
                    )}
                    {score.is_human_reviewed && score.human_override_score == null && (
                      <span className="badge badge-reviewed">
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

                  {score.criteria_breakdown && score.criteria_breakdown.length > 0 && (
                    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                      <label className="detail-label">Requirement Breakdown</label>
                      {score.criteria_breakdown.map((item, idx) => (
                        <div
                          key={`${item.requirement}-${idx}`}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 6,
                            border: "1px solid var(--border-color, #e2e8f0)",
                            fontSize: "0.82rem",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            <strong>{item.requirement}</strong>
                            <span style={{ fontWeight: 600, textTransform: "uppercase", fontSize: "0.72rem" }}>
                              {item.status} · {item.priority === "must_have" ? "Must-Have" : "Nice-to-Have"}
                            </span>
                          </div>
                          {item.evidence && (
                            <p className="detail-text-muted" style={{ margin: "3px 0 0", fontStyle: "italic" }}>
                              “{item.evidence}”
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {((candidate.security_flags?.length ?? 0) > 0 || candidate.ocr_used) && (
                    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                      {candidate.ocr_used && (
                        <span className="badge" style={{ alignSelf: "flex-start" }}>
                          OCR Extracted (Scanned PDF)
                        </span>
                      )}
                      {(candidate.security_flags?.length ?? 0) > 0 && (
                        <div
                          style={{
                            padding: "8px 10px",
                            borderRadius: 6,
                            background: "rgba(239,68,68,0.1)",
                            border: "1px solid rgba(239,68,68,0.3)",
                            fontSize: "0.82rem",
                          }}
                        >
                          <strong>⚠ PDF Security Alerts ({candidate.security_flags?.length ?? 0})</strong>
                          {(candidate.security_flags ?? []).map((f, i) => (
                            <div key={i} style={{ marginTop: 4 }}>
                              Page {f.page} ({f.type}): {f.detail} — <code>{f.snippet}</code>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Human Oversight Box */}
                  <div className="human-override-box">
                    <h4 className="human-override-title">
                      {t("humanOverrideLabel")}
                    </h4>

                    <div className="human-override-fields">
                      <label className="human-override-checkbox">
                        <input
                          type="checkbox"
                          checked={isReviewed}
                          onChange={(e) => setIsReviewed(e.target.checked)}
                          id="reviewed-checkbox"
                        />
                        <span>{t("markReviewedDesc")}</span>
                      </label>

                      <label className="human-override-checkbox">
                        <input
                          type="checkbox"
                          checked={useOverride}
                          onChange={(e) => setUseOverride(e.target.checked)}
                          id="override-checkbox"
                        />
                        <span>{t("overrideScoreDesc")}</span>
                      </label>

                      {useOverride && (
                        <div className="form-group human-override-score-group">
                          <label htmlFor="override-score-input">{t("humanOverrideLabel")} (0-100)</label>
                          <input
                            id="override-score-input"
                            type="number"
                            min="0"
                            max="100"
                            value={overrideScore}
                            onChange={(e) => setOverrideScore(e.target.value)}
                            placeholder="e.g. 85"
                            className="human-override-score-input"
                          />
                        </div>
                      )}

                      <div className="form-group">
                        <label htmlFor="override-notes-input">{t("reviewerNotesLabel")}</label>
                        <textarea
                          id="override-notes-input"
                          value={overrideNotes}
                          onChange={(e) => setOverrideNotes(e.target.value)}
                          placeholder={t("reviewerNotesPlaceholder")}
                          rows={2}
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm human-override-save-btn"
                        onClick={handleSaveOverride}
                        disabled={savingOverride}
                        id="save-override-btn"
                      >
                        {savingOverride ? t("savingReview") : t("saveHumanReview")}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Screening answers from public portal */}
              {candidate.screening_answers && candidate.screening_answers.length > 0 && (
                <div className="detail-section">
                  <label className="detail-label">{t("screeningAnswersTitle")}</label>
                  <div className="notes-list">
                    {candidate.screening_answers.map((sa, idx) => (
                      <div key={idx} className="note-item">
                        <p className="note-meta">{sa.question}</p>
                        <p className="note-content">{sa.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Workspace Tabs: Notes / Scorecard / AI Interview / History */}
              <div className="detail-section">
                <div className="view-toggle" style={{ marginBottom: "0.75rem" }}>
                  <button
                    type="button"
                    className={`toggle-btn ${activeTab === "notes" ? "toggle-btn--active" : ""}`}
                    onClick={() => setActiveTab("notes")}
                  >
                    {t("commentsSectionTitle")} ({notes.length})
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn ${activeTab === "scorecard" ? "toggle-btn--active" : ""}`}
                    onClick={() => setActiveTab("scorecard")}
                  >
                    {t("scorecardTab")} ({workspace.scorecards.length})
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn ${activeTab === "interview" ? "toggle-btn--active" : ""}`}
                    onClick={() => setActiveTab("interview")}
                  >
                    {t("interviewTab")}
                  </button>
                  <button
                    type="button"
                    className={`toggle-btn ${activeTab === "history" ? "toggle-btn--active" : ""}`}
                    onClick={() => setActiveTab("history")}
                  >
                    {t("historyTab")} (v{candidate.cv_version ?? 1})
                  </button>
                </div>

                {activeTab === "notes" && (
                  <>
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
                                {new Date(note.created_at).toLocaleDateString(getLocaleTag(language), {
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
                  </>
                )}

                {activeTab === "scorecard" && (
                  <ScorecardPanel
                    scorecards={workspace.scorecards}
                    currentUserId={workspace.resolvedUserId}
                    jobProfileId={score?.job_profile_id ?? candidate.job_profile_id}
                    jobCriteria={jobCriteria}
                    saving={workspace.savingScorecard}
                    onSave={workspace.saveScorecard}
                  />
                )}

                {activeTab === "interview" && (
                  <InterviewGuidePanel
                    guide={workspace.interviewGuide}
                    jobProfileId={score?.job_profile_id ?? candidate.job_profile_id}
                    generating={workspace.generatingGuide}
                    error={workspace.guideError}
                    onGenerate={(mode) => workspace.generateGuide(language, mode)}
                  />
                )}

                {activeTab === "history" && (
                  <div className="history-panel">
                    <label className="detail-label">{t("cvVersionsTitle")}</label>
                    <div className="notes-list" style={{ marginBottom: "0.75rem" }}>
                      <div className="note-item">
                        <div className="note-meta">
                          <span>v{candidate.cv_version ?? 1} ({t("currentVersionLabel")})</span>
                          <span>{candidate.file_name}</span>
                        </div>
                      </div>
                      {workspace.cvVersions.map((ver) => (
                        <div key={ver.id} className="note-item">
                          <div className="note-meta">
                            <span>v{ver.version_number}</span>
                            <span>{ver.file_name}</span>
                          </div>
                          <div className="note-footer">
                            <span className="note-date">
                              {new Date(ver.created_at).toLocaleDateString()}
                            </span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={async () => {
                                try {
                                  const url = await getSignedUrl(ver.storage_path);
                                  if (url) {
                                    window.open(url, "_blank", "noopener,noreferrer");
                                  }
                                } catch (err) {
                                  console.error("[CandidateDetailModal] Signed URL error:", err);
                                }
                              }}
                            >
                              {t("openVersionBtn")}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <label className="detail-label">{t("stageTimelineTitle")}</label>
                    {workspace.stageEvents.length === 0 ? (
                      <p className="detail-empty">{t("noStageHistoryYet")}</p>
                    ) : (
                      <div className="notes-list">
                        {workspace.stageEvents.map((ev) => (
                          <div key={ev.id} className="note-item">
                            <p className="note-content">
                              {ev.from_stage
                                ? `${getTranslatedStage(ev.from_stage)} → ${getTranslatedStage(ev.to_stage)}`
                                : getTranslatedStage(ev.to_stage)}
                            </p>
                            <span className="note-date">
                              {new Date(ev.created_at).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="detail-footer">
                <div className="detail-footer-actions">
                  <button
                    className="btn btn-ghost"
                    onClick={handleToggleResume}
                  >
                    {t("viewResumeBtn")} →
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm detail-email-btn"
                    onClick={() => setShowSendEmailModal(true)}
                  >
                    ✉ {t("sendEmailBtn")}
                  </button>
                  <a
                    href={`/api/documents/export-dsar?id=${encodeURIComponent(candidate.id)}`}
                    download={`gdpr-dsar-${candidate.id}.json`}
                    className="btn btn-ghost btn-sm"
                    id="export-gdpr-dsar-btn"
                  >
                    ⬇ Export GDPR (JSON)
                  </a>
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

