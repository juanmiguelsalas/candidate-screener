import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  candidateName: string;
  candidateEmail?: string | null;
  candidateId: string;
  jobTitle?: string;
  onClose: () => void;
  onAddNote?: (candidateId: string, content: string) => Promise<unknown>;
}

type TemplateKey = "custom" | "interview" | "phone_screen" | "offer" | "rejection" | "followup";

export default function SendEmailModal({
  candidateName,
  candidateEmail,
  candidateId,
  jobTitle,
  onClose,
  onAddNote,
}: Props) {
  const { t, language } = useLanguage();
  const [recipientEmail, setRecipientEmail] = useState(candidateEmail || "");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateKey>("interview");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [logAsNote, setLogAsNote] = useState(true);
  const [copiedToast, setCopiedToast] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Generate template default content based on language and template key
  const applyTemplate = (tpl: TemplateKey, emailToUse: string = recipientEmail) => {
    const isIt = language === "it";
    const name = candidateName || (isIt ? "Candidato" : "Candidate");
    const position = jobTitle ? ` (${jobTitle})` : "";

    switch (tpl) {
      case "interview":
        setSubject(
          isIt
            ? `Invito a Colloquio${position} - ${name}`
            : `Interview Invitation${position} - ${name}`
        );
        setBody(
          isIt
            ? `Gentile ${name},\n\nGrazie per esserti candidato per la nostra posizione aperta${position}. Siamo rimasti piacevolmente colpit* dal tuo profilo e vorremmo invitarti a sostenere un colloquio conoscitivo.\n\nTi preghiamo di indicarci la tua disponibilità per un incontro (online o in sede) nei prossimi giorni.\n\nCordiali saluti,\nTeam Selezione`
            : `Dear ${name},\n\nThank you for applying for our job opening${position}. We were impressed by your background and credentials, and we would like to invite you for an interview.\n\nPlease let us know your general availability for a short call or meeting in the upcoming days.\n\nBest regards,\nHiring Team`
        );
        break;

      case "phone_screen":
        setSubject(
          isIt
            ? `Screening Telefonico${position} - ${name}`
            : `Phone Screening Request${position} - ${name}`
        );
        setBody(
          isIt
            ? `Gentile ${name},\n\nVorremmo organizzare una breve chiamata conoscitiva di 10-15 minuti in merito alla tua candidatura${position}.\n\nQuali orari o giorni ti sarebbero più comodi per questa settimana?\n\nCordiali saluti,\nTeam Selezione`
            : `Dear ${name},\n\nWe would like to schedule a brief 10-15 minute phone call to discuss your application and background${position}.\n\nPlease let us know what dates and times work best for you this week.\n\nBest regards,\nHiring Team`
        );
        break;

      case "offer":
        setSubject(
          isIt
            ? `Offerta di Lavoro${position} - ${name}`
            : `Job Offer${position} - ${name}`
        );
        setBody(
          isIt
            ? `Gentile ${name},\n\nSiamo felici di comunicarti che vorremmo estenderti un'offerta formale di lavoro per la posizione${position}!\n\nSiamo rimasti estremamente soddisfatti del tuo percorso di selezione. Ti contatteremo a breve per definire tutti i dettagli contrattuali.\n\nCordiali saluti,\nTeam Selezione`
            : `Dear ${name},\n\nWe are delighted to extend an offer of employment for the position${position}!\n\nWe were thoroughly impressed during the interview process. We look forward to receiving your response and discussing the next steps.\n\nBest regards,\nHiring Team`
        );
        break;

      case "rejection":
        setSubject(
          isIt
            ? `Aggiornamento sulla candidatura${position}`
            : `Update regarding your application${position}`
        );
        setBody(
          isIt
            ? `Gentile ${name},\n\nTi ringraziamo per il tempo dedicato alla nostra selezione per la posizione${position}.\n\nDopo un'attenta valutazione, ti informiamo che abbiamo deciso di proseguire con altri candidati il cui profilo risulta più in linea con le nostre attuali esigenze.\n\nTi auguriamo il meglio per il tuo percorso professionale futuro.\n\nCordiali saluti,\nTeam Selezione`
            : `Dear ${name},\n\nThank you for taking the time to apply and interview for the position${position}.\n\nAfter careful review, we have decided to move forward with other candidates whose experience more closely matches our current requirements.\n\nWe wish you all the best in your job search and future professional endeavors.\n\nBest regards,\nHiring Team`
        );
        break;

      case "followup":
        setSubject(
          isIt
            ? `Richiesta informazioni candidatura${position} - ${name}`
            : `Follow-up on application${position} - ${name}`
        );
        setBody(
          isIt
            ? `Gentile ${name},\n\nTi contattiamo per un breve aggiornamento sulla tua candidatura${position}. Vorremmo chiederti alcune informazioni aggiuntive prima di completare la valutazione.\n\nFacci sapere quando ti è possibile rispondere o sentirci.\n\nCordiali saluti,\nTeam Selezione`
            : `Dear ${name},\n\nWe are following up regarding your application${position}. We would like to request a quick update or clarification on a few details.\n\nPlease feel free to reply at your earliest convenience.\n\nBest regards,\nHiring Team`
        );
        break;

      case "custom":
      default:
        break;
    }
  };

  useEffect(() => {
    applyTemplate("interview");
  }, []);

  const handleTemplateChange = (tpl: TemplateKey) => {
    setSelectedTemplate(tpl);
    if (tpl !== "custom") {
      applyTemplate(tpl);
    }
  };

  const handleLogNote = async () => {
    if (logAsNote && onAddNote && recipientEmail.trim()) {
      const noteText = t("emailLoggedNote", {
        email: recipientEmail.trim(),
        subject: subject.trim() || "(No Subject)",
        body: body.trim(),
      });
      try {
        await onAddNote(candidateId, noteText);
      } catch (err) {
        console.error("Failed to log email note:", err);
      }
    }
  };

  const handleOpenMailApp = async () => {
    if (!recipientEmail.trim()) {
      alert(t("noEmailAvailable"));
      return;
    }
    setIsSubmitting(true);

    const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${encodeURIComponent(
      subject.trim()
    )}&body=${encodeURIComponent(body.trim())}`;

    window.location.href = mailtoUrl;

    await handleLogNote();
    setIsSubmitting(false);
    onClose();
  };

  const handleCopyMessage = async () => {
    const fullText = `To: ${recipientEmail}\nSubject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 3000);
      await handleLogNote();
    } catch (err) {
      console.error("Clipboard copy failed:", err);
      alert(fullText);
    }
  };

  return (
    <div className="detail-overlay" style={{ zIndex: 1100 }} onClick={onClose}>
      <div
        className="detail-modal send-email-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "600px", width: "90%", padding: "24px" }}
      >
        <button className="detail-close" onClick={onClose} title={t("closeBtn")}>
          ✕
        </button>

        <div className="send-email-header" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            className="send-email-icon"
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              background: "rgba(99, 102, 241, 0.15)",
              color: "var(--accent-hover, #818cf8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.2rem",
              fontWeight: "bold",
            }}
          >
            ✉
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700 }}>
              {t("composeEmailTitle")}
            </h3>
            <p style={{ margin: "2px 0 0 0", fontSize: "0.85rem", opacity: 0.7 }}>
              {candidateName} {jobTitle ? `• ${jobTitle}` : ""}
            </p>
          </div>
        </div>

        <div className="send-email-body" style={{ marginTop: "16px" }}>
          {/* Recipient Email */}
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {t("emailRecipient")}
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={t("enterCandidateEmail")}
              className="email-input-field"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "6px",
                background: "rgba(0, 0, 0, 0.25)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "var(--text)",
                fontSize: "0.9rem",
              }}
            />
          </div>

          {/* Template Selection */}
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {t("emailTemplate")}
            </label>
            <div
              className="template-pills"
              style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}
            >
              {(
                [
                  ["interview", t("tplInterview")],
                  ["phone_screen", t("tplPhoneScreen")],
                  ["offer", t("tplOffer")],
                  ["rejection", t("tplRejection")],
                  ["followup", t("tplFollowUp")],
                  ["custom", t("tplCustom")],
                ] as [TemplateKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleTemplateChange(key)}
                  className={`btn-pill-template ${
                    selectedTemplate === key ? "active" : ""
                  }`}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "20px",
                    border: "1px solid",
                    borderColor:
                      selectedTemplate === key
                        ? "var(--accent-color, #6366f1)"
                        : "rgba(255, 255, 255, 0.15)",
                    background:
                      selectedTemplate === key
                        ? "rgba(99, 102, 241, 0.2)"
                        : "rgba(255, 255, 255, 0.04)",
                    color:
                      selectedTemplate === key
                        ? "var(--accent-hover, #818cf8)"
                        : "var(--text-muted)",
                    fontSize: "0.8rem",
                    fontWeight: 500,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {t("emailSubject")}
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t("emailSubject")}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "6px",
                background: "rgba(0, 0, 0, 0.25)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "var(--text)",
                fontSize: "0.9rem",
              }}
            />
          </div>

          {/* Body */}
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label
              style={{
                fontSize: "0.8rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "6px",
              }}
            >
              {t("emailBody")}
            </label>
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("emailBody")}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "6px",
                background: "rgba(0, 0, 0, 0.25)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "var(--text)",
                fontSize: "0.9rem",
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Log as note checkbox */}
          {onAddNote && (
            <div style={{ marginBottom: "16px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.83rem",
                  cursor: "pointer",
                  color: "var(--text)",
                }}
              >
                <input
                  type="checkbox"
                  checked={logAsNote}
                  onChange={(e) => setLogAsNote(e.target.checked)}
                />
                <span>{t("logAsNoteCheckbox")}</span>
              </label>
            </div>
          )}

          {copiedToast && (
            <div
              style={{
                marginBottom: "12px",
                padding: "8px 12px",
                borderRadius: "6px",
                background: "rgba(16, 185, 129, 0.15)",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                color: "#10b981",
                fontSize: "0.85rem",
                fontWeight: 500,
              }}
            >
              ✓ {t("emailCopiedToast")}
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div
          className="send-email-footer"
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            marginTop: "20px",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            paddingTop: "16px",
          }}
        >
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            style={{ padding: "8px 16px" }}
          >
            {t("cancel")}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={handleCopyMessage}
            style={{ padding: "8px 16px", display: "flex", alignItems: "center", gap: "6px" }}
          >
            📋 {t("copyEmailMessage")}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenMailApp}
            disabled={isSubmitting || !recipientEmail.trim()}
            style={{ padding: "8px 16px", display: "flex", alignItems: "center", gap: "6px" }}
          >
            ✉ {t("openInEmailClient")}
          </button>
        </div>
      </div>
    </div>
  );
}
