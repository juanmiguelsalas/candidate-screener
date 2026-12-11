import { useState, useEffect } from "react";
import { useLanguage, type Language } from "../context/LanguageContext";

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
    const fallbackName: Record<Language, string> = {
      en: "Candidate",
      it: "Candidato",
      es: "Candidato",
      fr: "Candidat",
      de: "Bewerber",
    };
    const name = candidateName || fallbackName[language];
    const position = jobTitle ? ` (${jobTitle})` : "";

    const templates: Record<Language, Record<Exclude<TemplateKey, "custom">, { subject: string; body: string }>> = {
      en: {
        interview: {
          subject: `Interview Invitation${position} - ${name}`,
          body: `Dear ${name},\n\nThank you for applying for our job opening${position}. We were impressed by your background and credentials, and we would like to invite you for an interview.\n\nPlease let us know your general availability for a short call or meeting in the upcoming days.\n\nBest regards,\nHiring Team`,
        },
        phone_screen: {
          subject: `Phone Screening Request${position} - ${name}`,
          body: `Dear ${name},\n\nWe would like to schedule a brief 10-15 minute phone call to discuss your application and background${position}.\n\nPlease let us know what dates and times work best for you this week.\n\nBest regards,\nHiring Team`,
        },
        offer: {
          subject: `Job Offer${position} - ${name}`,
          body: `Dear ${name},\n\nWe are delighted to extend an offer of employment for the position${position}!\n\nWe were thoroughly impressed during the interview process. We look forward to receiving your response and discussing the next steps.\n\nBest regards,\nHiring Team`,
        },
        rejection: {
          subject: `Update regarding your application${position}`,
          body: `Dear ${name},\n\nThank you for taking the time to apply and interview for the position${position}.\n\nAfter careful review, we have decided to move forward with other candidates whose experience more closely matches our current requirements.\n\nWe wish you all the best in your job search and future professional endeavors.\n\nBest regards,\nHiring Team`,
        },
        followup: {
          subject: `Follow-up on application${position} - ${name}`,
          body: `Dear ${name},\n\nWe are following up regarding your application${position}. We would like to request a quick update or clarification on a few details.\n\nPlease feel free to reply at your earliest convenience.\n\nBest regards,\nHiring Team`,
        },
      },
      it: {
        interview: {
          subject: `Invito a Colloquio${position} - ${name}`,
          body: `Gentile ${name},\n\nGrazie per esserti candidato per la nostra posizione aperta${position}. Siamo rimasti piacevolmente colpit* dal tuo profilo e vorremmo invitarti a sostenere un colloquio conoscitivo.\n\nTi preghiamo di indicarci la tua disponibilità per un incontro (online o in sede) nei prossimi giorni.\n\nCordiali saluti,\nTeam Selezione`,
        },
        phone_screen: {
          subject: `Screening Telefonico${position} - ${name}`,
          body: `Gentile ${name},\n\nVorremmo organizzare una breve chiamata conoscitiva di 10-15 minuti in merito alla tua candidatura${position}.\n\nQuali orari o giorni ti sarebbero più comodi per questa settimana?\n\nCordiali saluti,\nTeam Selezione`,
        },
        offer: {
          subject: `Offerta di Lavoro${position} - ${name}`,
          body: `Gentile ${name},\n\nSiamo felici di comunicarti che vorremmo estenderti un'offerta formale di lavoro per la posizione${position}!\n\nSiamo rimasti estremamente soddisfatti del tuo percorso di selezione. Ti contatteremo a breve per definire tutti i dettagli contrattuali.\n\nCordiali saluti,\nTeam Selezione`,
        },
        rejection: {
          subject: `Aggiornamento sulla candidatura${position}`,
          body: `Gentile ${name},\n\nTi ringraziamo per il tempo dedicato alla nostra selezione per la posizione${position}.\n\nDopo un'attenta valutazione, ti informiamo che abbiamo deciso di proseguire con altri candidati il cui profilo risulta più in linea con le nostre attuali esigenze.\n\nTi auguriamo il meglio per il tuo percorso professionale futuro.\n\nCordiali saluti,\nTeam Selezione`,
        },
        followup: {
          subject: `Richiesta informazioni candidatura${position} - ${name}`,
          body: `Gentile ${name},\n\nTi contattiamo per un breve aggiornamento sulla tua candidatura${position}. Vorremmo chiederti alcune informazioni aggiuntive prima di completare la valutazione.\n\nFacci sapere quando ti è possibile rispondere o sentirci.\n\nCordiali saluti,\nTeam Selezione`,
        },
      },
      es: {
        interview: {
          subject: `Invitación a entrevista${position} - ${name}`,
          body: `Estimado/a ${name},\n\nGracias por postularte a nuestra vacante${position}. Nos ha impresionado tu perfil y nos gustaría invitarte a una entrevista.\n\nPor favor, indícanos tu disponibilidad para una breve llamada o reunión en los próximos días.\n\nUn cordial saludo,\nEquipo de Selección`,
        },
        phone_screen: {
          subject: `Solicitud de llamada inicial${position} - ${name}`,
          body: `Estimado/a ${name},\n\nNos gustaría programar una breve llamada de 10-15 minutos para comentar tu candidatura y experiencia${position}.\n\n¿Qué días y horarios te vendrían mejor esta semana?\n\nUn cordial saludo,\nEquipo de Selección`,
        },
        offer: {
          subject: `Oferta de empleo${position} - ${name}`,
          body: `Estimado/a ${name},\n\n¡Nos complace enormemente hacerte llegar una oferta formal de empleo para el puesto${position}!\n\nQuedamos muy satisfechos durante el proceso de selección. Esperamos tu respuesta para comentar los próximos pasos.\n\nUn cordial saludo,\nEquipo de Selección`,
        },
        rejection: {
          subject: `Actualización sobre tu candidatura${position}`,
          body: `Estimado/a ${name},\n\nGracias por tu tiempo e interés en nuestra vacante${position}.\n\nTras una cuidadosa revisión, hemos decidido continuar con otros perfiles que se ajustan más a nuestras necesidades actuales.\n\nTe deseamos mucho éxito en tu búsqueda y futuro profesional.\n\nUn cordial saludo,\nEquipo de Selección`,
        },
        followup: {
          subject: `Seguimiento de candidatura${position} - ${name}`,
          body: `Estimado/a ${name},\n\nNos ponemos en contacto contigo para hacer seguimiento de tu candidatura${position}. Nos gustaría solicitarte una breve aclaración sobre algunos detalles.\n\nQuedamos a la espera de tu respuesta cuando te sea posible.\n\nUn cordial saludo,\nEquipo de Selección`,
        },
      },
      fr: {
        interview: {
          subject: `Invitation à un entretien${position} - ${name}`,
          body: `Bonjour ${name},\n\nMerci d'avoir postulé à notre offre${position}. Votre parcours a retenu toute notre attention et nous souhaiterions vous inviter à un entretien.\n\nMerci de nous indiquer vos disponibilités pour un échange dans les prochains jours.\n\nCordialement,\nL'équipe Recrutement`,
        },
        phone_screen: {
          subject: `Demande d'appel téléphonique${position} - ${name}`,
          body: `Bonjour ${name},\n\nNous aimerions planifier un bref appel de 10 à 15 minutes afin d'échanger sur votre candidature${position}.\n\nQuels créneaux vous conviendraient le mieux cette semaine ?\n\nCordialement,\nL'équipe Recrutement`,
        },
        offer: {
          subject: `Offre d'emploi${position} - ${name}`,
          body: `Bonjour ${name},\n\nNous sommes ravis de vous proposer une offre d'emploi pour le poste${position} !\n\nVotre profil nous a pleinement convaincus tout au long du processus. Nous restons à votre disposition pour la suite.\n\nCordialement,\nL'équipe Recrutement`,
        },
        rejection: {
          subject: `Mise à jour concernant votre candidature${position}`,
          body: `Bonjour ${name},\n\nNous vous remercions pour l'intérêt porté à notre offre${position}.\n\nAprès étude attentive, nous avons décidé de poursuivre avec d'autres profils correspondant davantage à nos besoins actuels.\n\nNous vous souhaitons pleine réussite dans la suite de votre parcours.\n\nCordialement,\nL'équipe Recrutement`,
        },
        followup: {
          subject: `Suivi de votre candidature${position} - ${name}`,
          body: `Bonjour ${name},\n\nNous revenons vers vous concernant votre candidature${position} afin d'obtenir quelques précisions complémentaires.\n\nN'hésitez pas à nous répondre dès que possible.\n\nCordialement,\nL'équipe Recrutement`,
        },
      },
      de: {
        interview: {
          subject: `Einladung zum Gespräch${position} - ${name}`,
          body: `Hallo ${name},\n\nvielen Dank für Ihre Bewerbung${position}. Ihr Profil hat uns überzeugt und wir möchten Sie gerne zu einem Gespräch einladen.\n\nBitte teilen Sie uns Ihre Verfügbarkeit für ein kurzes Telefonat oder Treffen in den nächsten Tagen mit.\n\nMit freundlichen Grüßen,\nIhr Recruiting-Team`,
        },
        phone_screen: {
          subject: `Anfrage für Telefonscreening${position} - ${name}`,
          body: `Hallo ${name},\n\nwir würden gerne ein kurzes 10–15-minütiges Telefonat zu Ihrer Bewerbung${position} vereinbaren.\n\nWelche Tage und Uhrzeiten passen Ihnen diese Woche am besten?\n\nMit freundlichen Grüßen,\nIhr Recruiting-Team`,
        },
        offer: {
          subject: `Stellenangebot${position} - ${name}`,
          body: `Hallo ${name},\n\nwir freuen uns sehr, Ihnen ein formelles Stellenangebot für die Position${position} zu unterbreiten!\n\nSie haben uns im gesamten Auswahlprozess überzeugt. Wir freuen uns auf Ihre Rückmeldung.\n\nMit freundlichen Grüßen,\nIhr Recruiting-Team`,
        },
        rejection: {
          subject: `Rückmeldung zu Ihrer Bewerbung${position}`,
          body: `Hallo ${name},\n\nvielen Dank für Ihre Zeit und Ihr Interesse an der Position${position}.\n\nNach sorgfältiger Prüfung haben wir uns entschieden, den Prozess mit anderen Bewerbenden fortzusetzen, deren Erfahrung noch besser zu unseren aktuellen Anforderungen passt.\n\nWir wünschen Ihnen weiterhin viel Erfolg.\n\nMit freundlichen Grüßen,\nIhr Recruiting-Team`,
        },
        followup: {
          subject: `Rückfrage zu Ihrer Bewerbung${position} - ${name}`,
          body: `Hallo ${name},\n\nwir melden uns bezüglich Ihrer Bewerbung${position} mit einer kurzen Rückfrage zu einigen Details.\n\nBitte antworten Sie uns gerne bei Gelegenheit.\n\nMit freundlichen Grüßen,\nIhr Recruiting-Team`,
        },
      },
    };

    if (tpl === "custom") {
      return;
    }

    const chosen = templates[language][tpl];
    setSubject(chosen.subject);
    setBody(chosen.body);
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
