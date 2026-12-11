import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

export type LegalTab = "privacy" | "terms" | "impressum" | "ai";

interface Props {
  initialTab?: LegalTab;
  onClose: () => void;
}

export type LegalLayoutMode = "drawer" | "center";

export default function LegalModal({ initialTab = "privacy", onClose }: Props) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [layoutMode, setLayoutMode] = useState<LegalLayoutMode>(() => {
    if (typeof window === "undefined") {
      return "drawer";
    }
    const saved = localStorage.getItem("legal_modal_layout");
    return saved === "center" || saved === "drawer" ? saved : "drawer";
  });
  const { t, language } = useLanguage();

  const toggleLayoutMode = () => {
    const next: LegalLayoutMode = layoutMode === "drawer" ? "center" : "drawer";
    setLayoutMode(next);
    localStorage.setItem("legal_modal_layout", next);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      className={`legal-overlay legal-overlay--${layoutMode}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className={`legal-panel legal-panel--${layoutMode}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="legal-header">
          <div>
            <h2 id="legal-modal-title">
              ⚖️ {t("legalCenterTitle")}
            </h2>
            <span className="legal-subtitle">
              {language === "it"
                ? "Conformità normativa europea: GDPR, EU AI Act, DSA & ePrivacy"
                : "European Regulatory Compliance: GDPR, EU AI Act, DSA & ePrivacy"}
            </span>
          </div>

          <div className="legal-header-actions">
            <button
              type="button"
              className="legal-mode-toggle"
              onClick={toggleLayoutMode}
              title={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
              aria-label={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
            >
              {layoutMode === "drawer" ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <line x1="3" y1="9" x2="21" y2="9"/>
                    <line x1="9" y1="21" x2="9" y2="9"/>
                  </svg>
                  <span>{t("legalCenterBadge")}</span>
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <line x1="15" y1="3" x2="15" y2="21"/>
                  </svg>
                  <span>{t("legalSideBadge")}</span>
                </>
              )}
            </button>
            <button className="legal-close-btn" onClick={onClose} aria-label={t("closeBtn")} title={t("closeBtn")}>
              ✕
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div role="tablist" className="legal-tablist">
          <button
            role="tab"
            aria-selected={activeTab === "privacy"}
            className={`btn btn-sm ${activeTab === "privacy" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("privacy")}
          >
            🛡️ {t("tabPrivacy")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "terms"}
            className={`btn btn-sm ${activeTab === "terms" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("terms")}
          >
            📄 {t("tabTerms")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "impressum"}
            className={`btn btn-sm ${activeTab === "impressum" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("impressum")}
          >
            🏛️ {t("tabImpressum")}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "ai"}
            className={`btn btn-sm ${activeTab === "ai" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActiveTab("ai")}
          >
            🤖 {t("tabAiAct")}
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="legal-content">
          {activeTab === "privacy" && (
            <section tabIndex={0} aria-label="Privacy Policy">
              {language === "it" ? (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    Informativa sul Trattamento dei Dati Personali (Regolamento UE 2016/679 - GDPR)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Ultimo aggiornamento: Settembre 2026
                  </p>

                  <h4>1. Ruoli del Trattamento (Titolare e Responsabile)</h4>
                  <p>
                    Ai sensi del GDPR:
                    <br />
                    • <strong>Il Cliente / Datore di lavoro / Recruiter</strong> agisce in qualità di{" "}
                    <strong>Titolare del Trattamento (Data Controller)</strong> per tutti i dati dei candidati e CV caricati nella piattaforma.
                    <br />
                    • <strong>La nostra Società / Piattaforma</strong> opera in qualità di{" "}
                    <strong>Responsabile del Trattamento (Data Processor)</strong> ai sensi dell'Art. 28 del GDPR, fornendo l'infrastruttura tecnologica e di elaborazione.
                  </p>

                  <h4>2. Categorie di Dati Personali Trattati</h4>
                  <p>
                    • <strong>Dati professionali dei candidati:</strong> nome, recapiti (email, telefono), storia lavorativa, formazione, competenze tecniche e sintesi professionale estratte dai curricula forniti in formato PDF.
                    <br />
                    • <strong>Dati anagrafici e di viaggio facoltativi (Minimizzazione dei dati):</strong> Numero di passaporto ed età vengono estratti esclusivamente su esplicita attivazione del recruiter per specifiche posizioni che richiedono visti, viaggi o limiti legali di età. In caso contrario, tali campi non vengono né estratti né conservati.
                    <br />
                    • <strong>Dati degli utenti del sistema:</strong> credenziali di autenticazione aziendale (email, nome, ruolo di accesso).
                  </p>

                  <h4>3. Basi Giuridiche del Trattamento</h4>
                  <p>
                    • <strong>Esecuzione di misure precontrattuali (Art. 6(1)(b) GDPR):</strong> valutazione della candidatura ai fini dell'eventuale instaurazione del rapporto di lavoro.
                    <br />
                    • <strong>Legittimo interesse del Titolare (Art. 6(1)(f) GDPR):</strong> gestione efficiente, comparativa e non discriminatoria delle candidature professionali.
                  </p>

                  <h4>4. Conservazione dei Dati & Cancellazione Automatica</h4>
                  <p>
                    In ossequio al principio di limitazione della conservazione (Art. 5(1)(e) GDPR), i dati dei candidati (documenti PDF, miniature, dati estratti e valutazioni IA) sono soggetti a cancellazione automatica programmata decorsi <strong>6 mesi</strong> dal loro caricamento, salvo cancellazione manuale anticipata effettuata dal recruiter o dal candidato.
                  </p>

                  <h4>5. Sub-responsabili e Trasferimenti Internazionali di Dati</h4>
                  <p>
                    • I database e lo storage file sono ospitati su infrastrutture cloud <strong>AWS Amplify Gen3 e AWS S3 collocate all'interno dell'Unione Europea</strong> (Regione <code>eu-north-1</code>, Stoccolma).
                    <br />
                    • L'analisi semantica e il calcolo del punteggio avvengono tramite <strong>Mistral AI (UE — Francia)</strong> oppure, su configurazione dell'utente, tramite <strong>NVIDIA NIM / Amazon Nova (extra-UE, USA)</strong> nel rispetto delle Clausole Contrattuali Standard (SCC) o del Data Privacy Framework UE-USA. È possibile attivare la modalità di restrizione IA UE nelle Impostazioni per limitare l'elaborazione ai soli server europei.
                  </p>

                  <h4>6. Diritti dell'Interessato</h4>
                  <p>
                    I candidati possono esercitare in qualsiasi momento i diritti sanciti dagli Artt. 15-22 del GDPR: accesso ai propri dati, rettifica, cancellazione ("diritto all'oblio"), limitazione del trattamento, portabilità in formato strutturato (CSV/JSON), nonché il <strong>diritto di non essere sottoposti a decisioni basate unicamente sul trattamento automatizzato</strong> (Art. 22 GDPR).
                  </p>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    Privacy & Personal Data Notice (Regulation (EU) 2016/679 - GDPR)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Last updated: September 2026
                  </p>

                  <h4>1. Roles in Data Processing (Controller & Processor)</h4>
                  <p>
                    Pursuant to the GDPR:
                    <br />
                    • <strong>The Client / Employer / Recruiter</strong> acts as the{" "}
                    <strong>Data Controller</strong> for all candidate resumes and applicant details uploaded to the platform.
                    <br />
                    • <strong>Candidate Screener</strong> acts as the{" "}
                    <strong>Data Processor</strong> under Article 28 of the GDPR, providing cloud infrastructure and algorithmic assistance.
                  </p>

                  <h4>2. Categories of Personal Data Processed</h4>
                  <p>
                    • <strong>Professional Candidate Data:</strong> Full name, contact details (email, phone), employment history, education level, technical skills, and candidate summary extracted from uploaded PDF resumes.
                    <br />
                    • <strong>Optional Travel & Regulatory Data (Data Minimization):</strong> Passport numbers and candidate age are strictly extracted only when the recruiter explicitly enables the Travel Verification toggle for jobs requiring visas or statutory age compliance. By default, these fields are ignored and kept null.
                    <br />
                    • <strong>User Account Data:</strong> Recruiter email, name, authentication session tokens, and system roles.
                  </p>

                  <h4>3. Legal Bases for Processing</h4>
                  <p>
                    • <strong>Pre-contractual Measures (Art. 6(1)(b) GDPR):</strong> Evaluating qualifications upon candidate application for prospective employment.
                    <br />
                    • <strong>Legitimate Interests (Art. 6(1)(f) GDPR):</strong> Objective, structured, and standardized candidate screening.
                  </p>

                  <h4>4. Data Retention & Automatic Purge</h4>
                  <p>
                    In accordance with the Storage Limitation principle (Art. 5(1)(e) GDPR), candidate profiles, resumes, and AI evaluations are automatically purged from both database and private storage <strong>6 months</strong> after upload, unless manually deleted earlier.
                  </p>

                  <h4>5. Sub-processors & International Data Transfers</h4>
                  <p>
                    • Database and private file storage are hosted on <strong>AWS Amplify Gen3 & AWS S3 infrastructure in EU regions</strong> (<code>eu-north-1</code>, Stockholm).
                    <br />
                    • Inference and scoring are executed via <strong>Mistral AI (EU — France)</strong> or, when selected by the user, <strong>NVIDIA NIM / Amazon Nova (Non-EU — US)</strong> under European Commission Standard Contractual Clauses (SCCs) and EU-US Data Privacy Framework safeguards. Users can enable EU AI Restriction Mode in Settings to restrict inference exclusively to EU-hosted servers.
                  </p>

                  <h4>6. Candidate Rights</h4>
                  <p>
                    Candidates have full rights under GDPR Articles 15-22: Right of access, rectification, erasure, restriction, data portability, and the <strong>right not to be subjected to decisions based solely on automated processing</strong> (Art. 22).
                  </p>
                </>
              )}
            </section>
          )}

          {activeTab === "terms" && (
            <section tabIndex={0} aria-label="Terms of Service">
              {language === "it" ? (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>Termini di Servizio (B2B SaaS)</h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Validi per lo Spazio Economico Europeo (SEE)
                  </p>

                  <h4>1. Oggetto e Natura del Servizio</h4>
                  <p>
                    Candidate Screener fornisce una soluzione software di ausilio e ordinamento delle candidature. La piattaforma è concepita esclusivamente come <strong>strumento di supporto alle decisioni (decision-support tool)</strong> e non sostituisce il giudizio e la valutazione discrezionale dei selezionatori umani.
                  </p>

                  <h4>2. Obblighi del Selezionatore (Deployer)</h4>
                  <p>
                    Il Cliente si impegna a:
                    <br />
                    • Trattare le candidature nel pieno rispetto dei principi di non discriminazione (Direttiva UE 2000/78/CE).
                    <br />
                    • Garantire che ogni decisione di colloquio, assunzione o scarto venga <strong>confermata da un operatore umano</strong> prima della comunicazione al candidato.
                    <br />
                    • Caricare esclusivamente curricula per i quali sussiste una valida base giuridica di trattamento.
                  </p>

                  <h4>3. Limitazione di Responsabilità</h4>
                  <p>
                    I punteggi e i riepiloghi generati dai modelli linguistici sono stime probabilistiche fornite a mero titolo orientativo. Il Fornitore non risponde di eventuali errori o omissioni nei curricula né di decisioni di selezione assunte dal Cliente.
                  </p>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>Terms of Service (B2B SaaS)</h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Applicable within the European Economic Area (EEA)
                  </p>

                  <h4>1. Nature of Service</h4>
                  <p>
                    Candidate Screener is a recruitment decision-support platform. The software provides structured ranking and summary assistance. It is <strong>not an autonomous hiring tool</strong>; final employment decisions must always be made by authorized human professionals.
                  </p>

                  <h4>2. Deployer Responsibilities</h4>
                  <p>
                    Customers using this service agree to:
                    <br />
                    • Comply with European anti-discrimination laws (Directive 2000/78/EC).
                    <br />
                    • Ensure mandatory human review before any applicant is rejected or hired.
                    <br />
                    • Maintain lawful basis and provide candidates with mandatory GDPR privacy notices.
                  </p>

                  <h4>3. Limitation of Liability</h4>
                  <p>
                    AI scores are probabilistic estimations based on resume text. The provider accepts no liability for hiring decisions or omissions originating from third-party resume content.
                  </p>
                </>
              )}
            </section>
          )}

          {activeTab === "impressum" && (
            <section tabIndex={0} aria-label="Legal Notice">
              {language === "it" ? (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    Note Legali & Informazioni Societarie (Art. 5 Direttiva 2000/31/CE & Digital Services Act)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Identificazione del Prestatore del Servizio
                  </p>

                  <div style={{ background: "rgba(255,255,255,0.03)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--border)" }}>
                    <p style={{ margin: "0.3rem 0" }}><strong>Denominazione Sociale:</strong> Candidate Screener EU Technologies S.r.l.</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Sede Legale:</strong> Via dell'Innovazione 12, 20126 Milano (MI), Italia</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Registro Imprese / C.C.I.A.A.:</strong> REA MI-2849102</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Partita IVA / Codice Fiscale:</strong> IT 10928374651</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Email di Contatto:</strong> compliance@candidatescreener.eu</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Punto di Contatto DSA (Art. 11/12 Regolamento UE 2022/2065):</strong> dsa-pointofcontact@candidatescreener.eu</p>
                  </div>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    Legal Notice & Impressum (Directive 2000/31/EC & Digital Services Act)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Service Provider Disclosure
                  </p>

                  <div style={{ background: "rgba(255,255,255,0.03)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--border)" }}>
                    <p style={{ margin: "0.3rem 0" }}><strong>Entity Name:</strong> Candidate Screener EU Technologies Ltd.</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Registered Office:</strong> Innovation Way 12, Milan / Dublin, European Union</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Commercial Register:</strong> Companies Registration Office (CRO) / CCIAA</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>EU VAT Identification Number:</strong> EU 10928374651</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>Official Contact:</strong> compliance@candidatescreener.eu</p>
                    <p style={{ margin: "0.3rem 0" }}><strong>DSA Single Point of Contact (Arts. 11 & 12 Reg. (EU) 2022/2065):</strong> dsa-pointofcontact@candidatescreener.eu</p>
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === "ai" && (
            <section tabIndex={0} aria-label="AI Act Transparency & Instructions">
              {language === "it" ? (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    Informativa Trasparenza IA & Istruzioni d'Uso (Regolamento UE 2024/1689 - EU AI Act)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Classificazione: Sistema di IA ad Alto Rischio (Allegato III, Punto 4(a))
                  </p>

                  <div style={{ background: "rgba(99, 102, 241, 0.08)", borderLeft: "4px solid var(--primary)", padding: "12px", borderRadius: "4px", marginBottom: "1rem" }}>
                    <strong>Scopo Dichiarato:</strong> Supporto all'organizzazione e al primo vaglio oggettivo dei curricula rispetto ai requisiti di mansione definiti dal selezionatore.
                  </div>

                  <h4>1. Istruzioni Obbligatorie per i Recruiter (Deployer)</h4>
                  <p>
                    • <strong>Supervisione Umana Obbligatoria (Art. 14):</strong> L'applicazione include un pannello dedicato di "Forzatura Umana". Il recruiter è tenuto a revisionare la scheda del candidato e validare il punteggio o annotare osservazioni prima di procedere alle fasi di colloquio o scarto.
                    <br />
                    • <strong>Nessun Rifiuto Automatico:</strong> Il sistema ordina i candidati per facilità di consultazione ma non invia comunicazioni automatiche di scarto. La decisione di avanzamento è di esclusiva pertinenza del team di selezione.
                    <br />
                    • <strong>Valutazione Cieca (Blind Screening):</strong> Si raccomanda di utilizzare la modalità "Valutazione Cieca" durante il primo esame comparativo per neutralizzare qualsiasi pregiudizio inconscio basato su nomi, recapiti o fotografie.
                  </p>

                  <h4>2. Parametri e Logica Algoritmica</h4>
                  <p>
                    Il prompt del modello linguistico è vincolato con rigide istruzioni che impongono di valutare unicamente:
                    <br />
                    • Esperienza professionale e coerenza del percorso.
                    <br />
                    • Competenze tecniche ed operative.
                    <br />
                    • Titoli di studio e certificazioni pertinenti.
                    <br />
                    Il modello è esplicitamente istruito a ignorare qualsiasi riferimento a età, genere, orientamento, nazionalità o sembianze fisiche.
                  </p>

                  <h4>3. Registro delle Operazioni di IA (Art. 12)</h4>
                  <p>
                    Tutte le operazioni di estrazione dati e calcolo del punteggio vengono registrate in modo immutabile nella tabella <code>public.ai_model_logs</code> con marca temporale, identificativo del modello e parametri esecutivi, a garanzia di piena tracciabilità e verificabilità per gli audit di conformità.
                  </p>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "1.1rem", marginBottom: "0.5rem" }}>
                    AI Transparency & Deployer Instructions (EU AI Act - Regulation (EU) 2024/1689)
                  </h3>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "1rem" }}>
                    Classification: High-Risk AI System (Annex III, Point 4(a) - Employment & Worker Selection)
                  </p>

                  <div style={{ background: "rgba(99, 102, 241, 0.08)", borderLeft: "4px solid var(--primary)", padding: "12px", borderRadius: "4px", marginBottom: "1rem" }}>
                    <strong>Intended Purpose:</strong> Objective ranking and qualification-matching assistance for recruiters against user-defined job requirements.
                  </div>

                  <h4>1. Mandatory Deployer Instructions (Article 13 & 26)</h4>
                  <p>
                    • <strong>Human Oversight (Art. 14):</strong> The platform provides a "Human Override" interface. Deployers are legally required to examine candidate details and confirm the assessment prior to formal interview or rejection decisions.
                    <br />
                    • <strong>No Automated Disqualification:</strong> The platform does not autonomously reject applicants. Scores serve as a sorting aid; final decisions remain strictly human.
                    <br />
                    • <strong>Blind Screening:</strong> Recruiters are strongly encouraged to enable "Blind Screening" during initial evaluations to neutralize unconscious biases related to candidate names, photos, or demographics.
                  </p>

                  <h4>2. Algorithmic Guardrails & Criteria</h4>
                  <p>
                    The underlying LLM inference prompt is constrained to assess only:
                    <br />
                    • Professional experience length and relevance.
                    <br />
                    • Explicit skills and tools listed.
                    <br />
                    • Education credentials and certifications.
                    <br />
                    Prompts explicitly forbid evaluating age, gender, appearance, or non-occupational personal data.
                  </p>

                  <h4>3. Automatic Logging & Audit Trail (Art. 12)</h4>
                  <p>
                    Every classification and scoring execution is logged in <code>public.ai_model_logs</code> with model identifiers, timestamps, and parameters, ensuring regulatory auditability.
                  </p>
                </>
              )}
            </section>
          )}
        </div>

        {/* Modal Footer */}
        <div className="legal-footer">
          <div className="legal-footer-info">
            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span>🇪🇺</span>
              <span>{language === "it" ? "Regolamento UE 2016/679 & EU AI Act" : "EU Reg. 2016/679 & EU AI Act"}</span>
            </span>
          </div>
          <div className="legal-footer-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={toggleLayoutMode}
              title={layoutMode === "drawer" ? t("legalViewCenter") : t("legalViewSide")}
            >
              {layoutMode === "drawer" ? `⊞ ${t("legalViewCenter")}` : `◨ ${t("legalViewSide")}`}
            </button>
            <button className="btn btn-primary" onClick={onClose}>
              {t("closeBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
