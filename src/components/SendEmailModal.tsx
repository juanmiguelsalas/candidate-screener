import { useState, useEffect } from "react";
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
  const applyTemplate = (tpl: TemplateKey) => {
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

  useEffect(() => {
    if (!copiedToast) {
      return;
    }
    const timer = setTimeout(() => setCopiedToast(false), 3000);
    return () => clearTimeout(timer);
  }, [copiedToast]);

  const handleCopyMessage = async () => {
    const fullText = `To: ${recipientEmail}\nSubject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedToast(true);
      await handleLogNote();
    } catch (err) {
      console.error("Clipboard copy failed:", err);
      alert(fullText);
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="send-email-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="send-email-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="detail-close" onClick={onClose} title={t("closeBtn")} aria-label={t("closeBtn")}>
          ✕
        </button>

        <div className="send-email-header">
          <div className="send-email-icon">
            ✉
          </div>
          <div className="send-email-title-wrap">
            <h3>{t("composeEmailTitle")}</h3>
            <p>
              {candidateName} {jobTitle ? `• ${jobTitle}` : ""}
            </p>
          </div>
        </div>

        <div className="send-email-body">
          {/* Recipient Email */}
          <div className="form-group">
            <label className="send-email-label">
              {t("emailRecipient")}
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={t("enterCandidateEmail")}
              className="email-input-field"
            />
          </div>

          {/* Template Selection */}
          <div className="form-group">
            <label className="send-email-label">
              {t("emailTemplate")}
            </label>
            <div className="template-pills">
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
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="form-group">
            <label className="send-email-label">
              {t("emailSubject")}
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t("emailSubject")}
            />
          </div>

          {/* Body */}
          <div className="form-group">
            <label className="send-email-label">
              {t("emailBody")}
            </label>
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("emailBody")}
            />
          </div>

          {/* Log as note checkbox */}
          {onAddNote && (
            <div className="send-email-log-wrap">
              <label className="send-email-checkbox-label">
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
            <div className="send-email-toast">
              ✓ {t("emailCopiedToast")}
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div className="send-email-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
          >
            {t("cancel")}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={handleCopyMessage}
          >
            📋 {t("copyEmailMessage")}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenMailApp}
            disabled={isSubmitting || !recipientEmail.trim()}
          >
            ✉ {t("openInEmailClient")}
          </button>
        </div>
      </div>
    </div>
  );
}
