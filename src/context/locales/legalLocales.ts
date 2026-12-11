import type { Language } from "../../lib/i18n";

export interface LegalContent {
  subtitle: string;
  footerBadge: string;
  privacy: {
    title: string;
    updated: string;
    rolesTitle: string;
    rolesController: string;
    rolesProcessor: string;
    categoriesTitle: string;
    catProfessional: string;
    catTravel: string;
    catUsers: string;
    basesTitle: string;
    basisContract: string;
    basisInterest: string;
    retentionTitle: string;
    retentionBody: string;
    subprocessorsTitle: string;
    subHosting: string;
    subAi: string;
    rightsTitle: string;
    rightsBody: string;
  };
  terms: {
    title: string;
    scope: string;
    natureTitle: string;
    natureBody: string;
    deployerTitle: string;
    deployerIntro: string;
    deployerAntiDiscrim: string;
    deployerHumanReview: string;
    deployerLawfulBasis: string;
    liabilityTitle: string;
    liabilityBody: string;
  };
  impressum: {
    title: string;
    subtitle: string;
    entityLabel: string;
    entityValue: string;
    officeLabel: string;
    officeValue: string;
    registerLabel: string;
    registerValue: string;
    vatLabel: string;
    vatValue: string;
    contactLabel: string;
    dsaLabel: string;
  };
  ai: {
    title: string;
    classification: string;
    purposeLabel: string;
    purposeBody: string;
    instructionsTitle: string;
    instHuman: string;
    instNoAuto: string;
    instBlind: string;
    guardrailsTitle: string;
    guardrailsIntro: string;
    guardrailExp: string;
    guardrailSkills: string;
    guardrailEdu: string;
    guardrailsForbid: string;
    loggingTitle: string;
    loggingBody: string;
  };
}

export const LEGAL_CONTENT: Record<Language, LegalContent> = {
  en: {
    subtitle: "European Regulatory Compliance: GDPR, EU AI Act, DSA & ePrivacy",
    footerBadge: "EU Reg. 2016/679 & EU AI Act",
    privacy: {
      title: "Privacy & Personal Data Notice (Regulation (EU) 2016/679 - GDPR)",
      updated: "Last updated: September 2026",
      rolesTitle: "1. Roles in Data Processing (Controller & Processor)",
      rolesController: "The Client / Employer / Recruiter acts as the Data Controller for all candidate resumes and applicant details uploaded to the platform.",
      rolesProcessor: "Candidate Screener acts as the Data Processor under Article 28 of the GDPR, providing cloud infrastructure and algorithmic assistance.",
      categoriesTitle: "2. Categories of Personal Data Processed",
      catProfessional: "Professional Candidate Data: Full name, contact details (email, phone), employment history, education level, technical skills, and candidate summary extracted from uploaded PDF resumes.",
      catTravel: "Optional Travel & Regulatory Data (Data Minimization): Passport numbers and candidate age are strictly extracted only when the recruiter explicitly enables the Travel Verification toggle for jobs requiring visas or statutory age compliance. By default, these fields are ignored and kept null.",
      catUsers: "User Account Data: Recruiter email, name, authentication session tokens, and system roles.",
      basesTitle: "3. Legal Bases for Processing",
      basisContract: "Pre-contractual Measures (Art. 6(1)(b) GDPR): Evaluating qualifications upon candidate application for prospective employment.",
      basisInterest: "Legitimate Interests (Art. 6(1)(f) GDPR): Objective, structured, and standardized candidate screening.",
      retentionTitle: "4. Data Retention & Automatic Purge",
      retentionBody: "In accordance with the Storage Limitation principle (Art. 5(1)(e) GDPR), candidate profiles, resumes, and AI evaluations are automatically purged from both database and private storage 6 months after upload, unless manually deleted earlier.",
      subprocessorsTitle: "5. Sub-processors & International Data Transfers",
      subHosting: "Database and private file storage are hosted on AWS Amplify Gen3 & AWS S3 infrastructure in EU regions (eu-north-1, Stockholm).",
      subAi: "Inference and scoring are executed via Mistral AI (EU — France) or, when selected by the user, NVIDIA NIM / Amazon Nova (Non-EU — US) under European Commission Standard Contractual Clauses (SCCs) and EU-US Data Privacy Framework safeguards. Users can enable EU AI Restriction Mode in Settings to restrict inference exclusively to EU-hosted servers.",
      rightsTitle: "6. Candidate Rights",
      rightsBody: "Candidates have full rights under GDPR Articles 15-22: Right of access, rectification, erasure, restriction, data portability, and the right not to be subjected to decisions based solely on automated processing (Art. 22).",
    },
    terms: {
      title: "Terms of Service (B2B SaaS)",
      scope: "Applicable within the European Economic Area (EEA)",
      natureTitle: "1. Nature of Service",
      natureBody: "Candidate Screener is a recruitment decision-support platform. The software provides structured ranking and summary assistance. It is not an autonomous hiring tool; final employment decisions must always be made by authorized human professionals.",
      deployerTitle: "2. Deployer Responsibilities",
      deployerIntro: "Customers using this service agree to:",
      deployerAntiDiscrim: "Comply with European anti-discrimination laws (Directive 2000/78/EC).",
      deployerHumanReview: "Ensure mandatory human review before any applicant is rejected or hired.",
      deployerLawfulBasis: "Maintain lawful basis and provide candidates with mandatory GDPR privacy notices.",
      liabilityTitle: "3. Limitation of Liability",
      liabilityBody: "AI scores are probabilistic estimations based on resume text. The provider accepts no liability for hiring decisions or omissions originating from third-party resume content.",
    },
    impressum: {
      title: "Legal Notice & Impressum (Directive 2000/31/EC & Digital Services Act)",
      subtitle: "Service Provider Disclosure",
      entityLabel: "Entity Name:",
      entityValue: "Candidate Screener EU Technologies Ltd.",
      officeLabel: "Registered Office:",
      officeValue: "Innovation Way 12, Milan / Dublin, European Union",
      registerLabel: "Commercial Register:",
      registerValue: "Companies Registration Office (CRO) / CCIAA",
      vatLabel: "EU VAT Identification Number:",
      vatValue: "EU 10928374651",
      contactLabel: "Official Contact:",
      dsaLabel: "DSA Single Point of Contact (Arts. 11 & 12 Reg. (EU) 2022/2065):",
    },
    ai: {
      title: "AI Transparency & Deployer Instructions (EU AI Act - Regulation (EU) 2024/1689)",
      classification: "Classification: High-Risk AI System (Annex III, Point 4(a) - Employment & Worker Selection)",
      purposeLabel: "Intended Purpose:",
      purposeBody: "Objective ranking and qualification-matching assistance for recruiters against user-defined job requirements.",
      instructionsTitle: "1. Mandatory Deployer Instructions (Article 13 & 26)",
      instHuman: "Human Oversight (Art. 14): The platform provides a \"Human Override\" interface. Deployers are legally required to examine candidate details and confirm the assessment prior to formal interview or rejection decisions.",
      instNoAuto: "No Automated Disqualification: The platform does not autonomously reject applicants. Scores serve as a sorting aid; final decisions remain strictly human.",
      instBlind: "Blind Screening: Recruiters are strongly encouraged to enable \"Blind Screening\" during initial evaluations to neutralize unconscious biases related to candidate names, photos, or demographics.",
      guardrailsTitle: "2. Algorithmic Guardrails & Criteria",
      guardrailsIntro: "The underlying LLM inference prompt is constrained to assess only:",
      guardrailExp: "Professional experience length and relevance.",
      guardrailSkills: "Explicit skills and tools listed.",
      guardrailEdu: "Education credentials and certifications.",
      guardrailsForbid: "Prompts explicitly forbid evaluating age, gender, appearance, or non-occupational personal data.",
      loggingTitle: "3. Automatic Logging & Audit Trail (Art. 12)",
      loggingBody: "Every classification and scoring execution is logged in public.ai_model_logs with model identifiers, timestamps, and parameters, ensuring regulatory auditability.",
    },
  },
  it: {
    subtitle: "Conformità normativa europea: GDPR, EU AI Act, DSA & ePrivacy",
    footerBadge: "Regolamento UE 2016/679 & EU AI Act",
    privacy: {
      title: "Informativa sul Trattamento dei Dati Personali (Regolamento UE 2016/679 - GDPR)",
      updated: "Ultimo aggiornamento: Settembre 2026",
      rolesTitle: "1. Ruoli del Trattamento (Titolare e Responsabile)",
      rolesController: "Il Cliente / Datore di lavoro / Recruiter agisce in qualità di Titolare del Trattamento (Data Controller) per tutti i dati dei candidati e CV caricati nella piattaforma.",
      rolesProcessor: "La nostra Società / Piattaforma opera in qualità di Responsabile del Trattamento (Data Processor) ai sensi dell'Art. 28 del GDPR, fornendo l'infrastruttura tecnologica e di elaborazione.",
      categoriesTitle: "2. Categorie di Dati Personali Trattati",
      catProfessional: "Dati professionali dei candidati: nome, recapiti (email, telefono), storia lavorativa, formazione, competenze tecniche e sintesi professionale estratte dai curricula forniti in formato PDF.",
      catTravel: "Dati anagrafici e di viaggio facoltativi (Minimizzazione dei dati): Numero di passaporto ed età vengono estratti esclusivamente su esplicita attivazione del recruiter per specifiche posizioni che richiedono visti, viaggi o limiti legali di età. In caso contrario, tali campi non vengono né estratti né conservati.",
      catUsers: "Dati degli utenti del sistema: credenziali di autenticazione aziendale (email, nome, ruolo di accesso).",
      basesTitle: "3. Basi Giuridiche del Trattamento",
      basisContract: "Esecuzione di misure precontrattuali (Art. 6(1)(b) GDPR): valutazione della candidatura ai fini dell'eventuale instaurazione del rapporto di lavoro.",
      basisInterest: "Legittimo interesse del Titolare (Art. 6(1)(f) GDPR): gestione efficiente, comparativa e non discriminatoria delle candidature professionali.",
      retentionTitle: "4. Conservazione dei Dati & Cancellazione Automatica",
      retentionBody: "In ossequio al principio di limitazione della conservazione (Art. 5(1)(e) GDPR), i dati dei candidati (documenti PDF, miniature, dati estratti e valutazioni IA) sono soggetti a cancellazione automatica programmata decorsi 6 mesi dal loro caricamento, salvo cancellazione manuale anticipata effettuata dal recruiter o dal candidato.",
      subprocessorsTitle: "5. Sub-responsabili e Trasferimenti Internazionali di Dati",
      subHosting: "I database e lo storage file sono ospitati su infrastrutture cloud AWS Amplify Gen3 e AWS S3 collocate all'interno dell'Unione Europea (Regione eu-north-1, Stoccolma).",
      subAi: "L'analisi semantica e il calcolo del punteggio avvengono tramite Mistral AI (UE — Francia) oppure, su configurazione dell'utente, tramite NVIDIA NIM / Amazon Nova (extra-UE, USA) nel rispetto delle Clausole Contrattuali Standard (SCC) o del Data Privacy Framework UE-USA. È possibile attivare la modalità di restrizione IA UE nelle Impostazioni per limitare l'elaborazione ai soli server europei.",
      rightsTitle: "6. Diritti dell'Interessato",
      rightsBody: "I candidati possono esercitare in qualsiasi momento i diritti sanciti dagli Artt. 15-22 del GDPR: accesso ai propri dati, rettifica, cancellazione (\"diritto all'oblio\"), limitazione del trattamento, portabilità in formato strutturato (CSV/JSON), nonché il diritto di non essere sottoposti a decisioni basate unicamente sul trattamento automatizzato (Art. 22 GDPR).",
    },
    terms: {
      title: "Termini di Servizio (B2B SaaS)",
      scope: "Validi per lo Spazio Economico Europeo (SEE)",
      natureTitle: "1. Oggetto e Natura del Servizio",
      natureBody: "Candidate Screener fornisce una soluzione software di ausilio e ordinamento delle candidature. La piattaforma è concepita esclusivamente come strumento di supporto alle decisioni (decision-support tool) e non sostituisce il giudizio e la valutazione discrezionale dei selezionatori umani.",
      deployerTitle: "2. Obblighi del Selezionatore (Deployer)",
      deployerIntro: "Il Cliente si impegna a:",
      deployerAntiDiscrim: "Trattare le candidature nel pieno rispetto dei principi di non discriminazione (Direttiva UE 2000/78/CE).",
      deployerHumanReview: "Garantire che ogni decisione di colloquio, assunzione o scarto venga confermata da un operatore umano prima della comunicazione al candidato.",
      deployerLawfulBasis: "Caricare esclusivamente curricula per i quali sussiste una valida base giuridica di trattamento.",
      liabilityTitle: "3. Limitazione di Responsabilità",
      liabilityBody: "I punteggi e i riepiloghi generati dai modelli linguistici sono stime probabilistiche fornite a mero titolo orientativo. Il Fornitore non risponde di eventuali errori o omissioni nei curricula né di decisioni di selezione assunte dal Cliente.",
    },
    impressum: {
      title: "Note Legali & Informazioni Societarie (Art. 5 Direttiva 2000/31/CE & Digital Services Act)",
      subtitle: "Identificazione del Prestatore del Servizio",
      entityLabel: "Denominazione Sociale:",
      entityValue: "Candidate Screener EU Technologies S.r.l.",
      officeLabel: "Sede Legale:",
      officeValue: "Via dell'Innovazione 12, 20126 Milano (MI), Italia",
      registerLabel: "Registro Imprese / C.C.I.A.A.:",
      registerValue: "REA MI-2849102",
      vatLabel: "Partita IVA / Codice Fiscale:",
      vatValue: "IT 10928374651",
      contactLabel: "Email di Contatto:",
      dsaLabel: "Punto di Contatto DSA (Art. 11/12 Regolamento UE 2022/2065):",
    },
    ai: {
      title: "Informativa Trasparenza IA & Istruzioni d'Uso (Regolamento UE 2024/1689 - EU AI Act)",
      classification: "Classificazione: Sistema di IA ad Alto Rischio (Allegato III, Punto 4(a))",
      purposeLabel: "Scopo Dichiarato:",
      purposeBody: "Supporto all'organizzazione e al primo vaglio oggettivo dei curricula rispetto ai requisiti di mansione definiti dal selezionatore.",
      instructionsTitle: "1. Istruzioni Obbligatorie per i Recruiter (Deployer)",
      instHuman: "Supervisione Umana Obbligatoria (Art. 14): L'applicazione include un pannello dedicato di \"Forzatura Umana\". Il recruiter è tenuto a revisionare la scheda del candidato e validare il punteggio o annotare osservazioni prima di procedere alle fasi di colloquio o scarto.",
      instNoAuto: "Nessun Rifiuto Automatico: Il sistema ordina i candidati per facilità di consultazione ma non invia comunicazioni automatiche di scarto. La decisione di avanzamento è di esclusiva pertinenza del team di selezione.",
      instBlind: "Valutazione Cieca (Blind Screening): Si raccomanda di utilizzare la modalità \"Valutazione Cieca\" durante il primo esame comparativo per neutralizzare qualsiasi pregiudizio inconscio basato su nomi, recapiti o fotografie.",
      guardrailsTitle: "2. Parametri e Logica Algoritmica",
      guardrailsIntro: "Il prompt del modello linguistico è vincolato con rigide istruzioni che impongono di valutare unicamente:",
      guardrailExp: "Esperienza professionale e coerenza del percorso.",
      guardrailSkills: "Competenze tecniche ed operative.",
      guardrailEdu: "Titoli di studio e certificazioni pertinenti.",
      guardrailsForbid: "Il modello è esplicitamente istruito a ignorare qualsiasi riferimento a età, genere, orientamento, nazionalità o sembianze fisiche.",
      loggingTitle: "3. Registro delle Operazioni di IA (Art. 12)",
      loggingBody: "Tutte le operazioni di estrazione dati e calcolo del punteggio vengono registrate in modo immutabile nella tabella public.ai_model_logs con marca temporale, identificativo del modello e parametri esecutivi, a garanzia di piena tracciabilità e verificabilità per gli audit di conformità.",
    },
  },
  es: {
    subtitle: "Cumplimiento normativo europeo: RGPD, Ley de IA de la UE, DSA y ePrivacy",
    footerBadge: "Reglamento UE 2016/679 y EU AI Act",
    privacy: {
      title: "Aviso de Privacidad y Datos Personales (Reglamento UE 2016/679 - RGPD)",
      updated: "Última actualización: Septiembre 2026",
      rolesTitle: "1. Roles en el Tratamiento (Responsable y Encargado)",
      rolesController: "El Cliente / Empleador / Reclutador actúa como Responsable del Tratamiento (Data Controller) de todos los currículums y datos de candidatos subidos a la plataforma.",
      rolesProcessor: "Candidate Screener actúa como Encargado del Tratamiento (Data Processor) conforme al Art. 28 del RGPD, proporcionando infraestructura cloud y asistencia algorítmica.",
      categoriesTitle: "2. Categorías de Datos Personales Tratados",
      catProfessional: "Datos profesionales del candidato: nombre completo, contacto (correo, teléfono), historial laboral, formación, habilidades técnicas y resumen profesional extraídos de los CV en PDF.",
      catTravel: "Datos opcionales de viaje y normativa (Minimización de datos): El número de pasaporte y la edad solo se extraen cuando el reclutador activa explícitamente la verificación de viaje para puestos que requieren visado o edad legal. Por defecto, se omiten y permanecen nulos.",
      catUsers: "Datos de cuenta de usuario: correo del reclutador, nombre, tokens de sesión y roles del sistema.",
      basesTitle: "3. Bases Jurídicas del Tratamiento",
      basisContract: "Medidas precontractuales (Art. 6(1)(b) RGPD): evaluación de cualificaciones tras la candidatura a un empleo.",
      basisInterest: "Interés legítimo (Art. 6(1)(f) RGPD): cribado objetivo, estructurado y estandarizado de candidatos.",
      retentionTitle: "4. Conservación de Datos y Eliminación Automática",
      retentionBody: "Conforme al principio de limitación del plazo de conservación (Art. 5(1)(e) RGPD), los perfiles, currículums y evaluaciones IA se eliminan automáticamente de la base de datos y del almacenamiento privado a los 6 meses de su subida, salvo borrado manual previo.",
      subprocessorsTitle: "5. Subencargados y Transferencias Internacionales",
      subHosting: "La base de datos y el almacenamiento de archivos se alojan en infraestructura AWS Amplify Gen3 y AWS S3 dentro de la Unión Europea (región eu-north-1, Estocolmo).",
      subAi: "La inferencia y puntuación se ejecutan mediante Mistral AI (UE — Francia) o, si el usuario lo selecciona, NVIDIA NIM / Amazon Nova (fuera de la UE — EE. UU.) bajo Cláusulas Contractuales Tipo (SCC) de la Comisión Europea y el Marco de Privacidad de Datos UE-EE. UU. Se puede activar el modo de restricción IA UE en Ajustes.",
      rightsTitle: "6. Derechos del Candidato",
      rightsBody: "Los candidatos tienen todos los derechos de los Arts. 15-22 del RGPD: acceso, rectificación, supresión, limitación, portabilidad de datos y el derecho a no ser objeto de decisiones basadas únicamente en el tratamiento automatizado (Art. 22).",
    },
    terms: {
      title: "Términos de Servicio (B2B SaaS)",
      scope: "Aplicable en el Espacio Económico Europeo (EEE)",
      natureTitle: "1. Naturaleza del Servicio",
      natureBody: "Candidate Screener es una plataforma de apoyo a la toma de decisiones en selección. No es una herramienta de contratación autónoma; las decisiones finales de empleo deben tomarlas siempre profesionales humanos autorizados.",
      deployerTitle: "2. Responsabilidades del Responsable de Despliegue",
      deployerIntro: "Los clientes que utilizan este servicio se comprometen a:",
      deployerAntiDiscrim: "Cumplir las leyes europeas contra la discriminación (Directiva 2000/78/CE).",
      deployerHumanReview: "Garantizar una revisión humana obligatoria antes de descartar o contratar a cualquier candidato.",
      deployerLawfulBasis: "Mantener una base jurídica lícita y proporcionar a los candidatos los avisos de privacidad RGPD obligatorios.",
      liabilityTitle: "3. Limitación de Responsabilidad",
      liabilityBody: "Las puntuaciones IA son estimaciones probabilísticas basadas en el texto del CV. El proveedor no asume responsabilidad por decisiones de contratación u omisiones derivadas del contenido de terceros.",
    },
    impressum: {
      title: "Aviso Legal e Impressum (Directiva 2000/31/CE y Ley de Servicios Digitales)",
      subtitle: "Identificación del Prestador de Servicios",
      entityLabel: "Razón Social:",
      entityValue: "Candidate Screener EU Technologies Ltd.",
      officeLabel: "Domicilio Social:",
      officeValue: "Innovation Way 12, Milán / Dublín, Unión Europea",
      registerLabel: "Registro Mercantil:",
      registerValue: "Companies Registration Office (CRO) / CCIAA",
      vatLabel: "Número de IVA intracomunitario:",
      vatValue: "EU 10928374651",
      contactLabel: "Contacto Oficial:",
      dsaLabel: "Punto de Contacto Único DSA (Arts. 11 y 12 Reg. (UE) 2022/2065):",
    },
    ai: {
      title: "Transparencia IA e Instrucciones de Uso (Ley de IA de la UE - Reglamento (UE) 2024/1689)",
      classification: "Clasificación: Sistema de IA de Alto Riesgo (Anexo III, Punto 4(a) - Empleo y selección de personal)",
      purposeLabel: "Finalidad Prevista:",
      purposeBody: "Asistencia objetiva para ordenar y comparar cualificaciones frente a los requisitos definidos por el reclutador.",
      instructionsTitle: "1. Instrucciones Obligatorias para Reclutadores (Arts. 13 y 26)",
      instHuman: "Supervisión Humana (Art. 14): La plataforma ofrece una interfaz de \"Ajuste Humano\". Los responsables deben revisar los detalles del candidato y confirmar la evaluación antes de entrevistas o descartes.",
      instNoAuto: "Sin Descarte Automático: La plataforma no rechaza candidatos de forma autónoma. Las puntuaciones sirven como ayuda de ordenación; las decisiones finales son estrictamente humanas.",
      instBlind: "Cribado Ciego: Se recomienda activar el \"Cribado Ciego\" en las evaluaciones iniciales para neutralizar sesgos inconscientes relacionados con nombres, fotos o datos demográficos.",
      guardrailsTitle: "2. Salvaguardas Algorítmicas y Criterios",
      guardrailsIntro: "El prompt del modelo lingüístico está restringido a evaluar únicamente:",
      guardrailExp: "Duración y relevancia de la experiencia profesional.",
      guardrailSkills: "Habilidades y herramientas explícitas.",
      guardrailEdu: "Titulaciones académicas y certificaciones.",
      guardrailsForbid: "Los prompts prohíben explícitamente evaluar edad, género, apariencia o datos personales no laborales.",
      loggingTitle: "3. Registro Automático y Trazabilidad (Art. 12)",
      loggingBody: "Cada clasificación y puntuación se registra en public.ai_model_logs con identificador de modelo, marca de tiempo y parámetros, garantizando la auditabilidad normativa.",
    },
  },
  fr: {
    subtitle: "Conformité réglementaire européenne : RGPD, AI Act, DSA & ePrivacy",
    footerBadge: "Règl. UE 2016/679 & EU AI Act",
    privacy: {
      title: "Politique de confidentialité et données personnelles (Règlement UE 2016/679 - RGPD)",
      updated: "Dernière mise à jour : Septembre 2026",
      rolesTitle: "1. Rôles dans le traitement (Responsable et Sous-traitant)",
      rolesController: "Le Client / Employeur / Recruteur agit en qualité de Responsable du traitement (Data Controller) pour tous les CV et données de candidats importés sur la plateforme.",
      rolesProcessor: "Candidate Screener agit en qualité de Sous-traitant (Data Processor) au titre de l'article 28 du RGPD, fournissant l'infrastructure cloud et l'assistance algorithmique.",
      categoriesTitle: "2. Catégories de données personnelles traitées",
      catProfessional: "Données professionnelles des candidats : nom complet, coordonnées (e-mail, téléphone), parcours professionnel, niveau d'études, compétences techniques et résumé extraits des CV PDF.",
      catTravel: "Données facultatives de voyage et réglementaires (Minimisation) : le numéro de passeport et l'âge ne sont extraits que si le recruteur active explicitement la vérification voyage pour les postes exigeant un visa ou un âge légal. Par défaut, ces champs restent nuls.",
      catUsers: "Données de compte utilisateur : e-mail du recruteur, nom, jetons de session et rôles système.",
      basesTitle: "3. Bases légales du traitement",
      basisContract: "Mesures précontractuelles (Art. 6(1)(b) RGPD) : évaluation des qualifications suite à une candidature à un emploi.",
      basisInterest: "Intérêts légitimes (Art. 6(1)(f) RGPD) : présélection objective, structurée et standardisée des candidatures.",
      retentionTitle: "4. Conservation des données et purge automatique",
      retentionBody: "Conformément au principe de limitation de la conservation (Art. 5(1)(e) RGPD), les profils, CV et évaluations IA sont automatiquement supprimés de la base de données et du stockage privé 6 mois après l'importation, sauf suppression manuelle anticipée.",
      subprocessorsTitle: "5. Sous-traitants ultérieurs et transferts internationaux",
      subHosting: "La base de données et le stockage des fichiers sont hébergés sur AWS Amplify Gen3 et AWS S3 dans l'Union européenne (région eu-north-1, Stockholm).",
      subAi: "L'inférence et l'évaluation sont exécutées via Mistral AI (UE — France) ou, selon le choix de l'utilisateur, NVIDIA NIM / Amazon Nova (hors UE — États-Unis) sous Clauses Contractuelles Types (CCT) de la Commission européenne et Data Privacy Framework UE-USA. Le mode de restriction IA UE est activable dans les Paramètres.",
      rightsTitle: "6. Droits des candidats",
      rightsBody: "Les candidats disposent de tous les droits prévus aux articles 15 à 22 du RGPD : accès, rectification, effacement, limitation, portabilité des données et droit de ne pas faire l'objet d'une décision fondée exclusivement sur un traitement automatisé (Art. 22).",
    },
    terms: {
      title: "Conditions d'utilisation (B2B SaaS)",
      scope: "Applicables dans l'Espace économique européen (EEE)",
      natureTitle: "1. Nature du service",
      natureBody: "Candidate Screener est une plateforme d'aide à la décision en recrutement. Il ne s'agit pas d'un outil d'embauche autonome ; les décisions finales doivent toujours être prises par des professionnels humains habilités.",
      deployerTitle: "2. Responsabilités du déployeur",
      deployerIntro: "Les clients utilisant ce service s'engagent à :",
      deployerAntiDiscrim: "Respecter les lois européennes contre les discriminations (Directive 2000/78/CE).",
      deployerHumanReview: "Assurer une révision humaine obligatoire avant tout refus ou recrutement.",
      deployerLawfulBasis: "Disposer d'une base légale et fournir aux candidats les notices d'information RGPD obligatoires.",
      liabilityTitle: "3. Limitation de responsabilité",
      liabilityBody: "Les scores IA sont des estimations probabilistes basées sur le texte du CV. Le fournisseur décline toute responsabilité quant aux décisions d'embauche ou omissions issues de contenus tiers.",
    },
    impressum: {
      title: "Mentions légales & Impressum (Directive 2000/31/CE & Digital Services Act)",
      subtitle: "Identification du prestataire de services",
      entityLabel: "Dénomination sociale :",
      entityValue: "Candidate Screener EU Technologies Ltd.",
      officeLabel: "Siège social :",
      officeValue: "Innovation Way 12, Milan / Dublin, Union européenne",
      registerLabel: "Registre du commerce :",
      registerValue: "Companies Registration Office (CRO) / CCIAA",
      vatLabel: "Numéro de TVA intracommunautaire :",
      vatValue: "EU 10928374651",
      contactLabel: "Contact officiel :",
      dsaLabel: "Point de contact unique DSA (Art. 11 & 12 Règl. (UE) 2022/2065) :",
    },
    ai: {
      title: "Transparence IA & Instructions de déploiement (EU AI Act - Règlement (UE) 2024/1689)",
      classification: "Classification : Système d'IA à haut risque (Annexe III, Point 4(a) - Emploi et sélection)",
      purposeLabel: "Finalité prévue :",
      purposeBody: "Aide objective au classement et à l'appariement des qualifications par rapport aux critères définis par le recruteur.",
      instructionsTitle: "1. Instructions obligatoires pour les déployeurs (Art. 13 & 26)",
      instHuman: "Contrôle humain (Art. 14) : La plateforme fournit une interface d'« Ajustement humain ». Les déployeurs sont légalement tenus d'examiner les détails du candidat et de valider l'évaluation avant tout entretien ou refus.",
      instNoAuto: "Aucune disqualification automatique : La plateforme ne rejette aucun candidat de façon autonome. Les scores servent d'aide au tri ; les décisions finales restent strictement humaines.",
      instBlind: "Tri anonyme : Il est vivement recommandé d'activer le « Tri anonyme » lors des premières évaluations afin de neutraliser les biais inconscients liés aux noms, photos ou données démographiques.",
      guardrailsTitle: "2. Garde-fous algorithmiques et critères",
      guardrailsIntro: "Le prompt d'inférence LLM est contraint d'évaluer uniquement :",
      guardrailExp: "La durée et la pertinence de l'expérience professionnelle.",
      guardrailSkills: "Les compétences et outils explicitement mentionnés.",
      guardrailEdu: "Les diplômes et certifications.",
      guardrailsForbid: "Les prompts interdisent explicitement d'évaluer l'âge, le genre, l'apparence ou toute donnée personnelle non professionnelle.",
      loggingTitle: "3. Journalisation automatique et piste d'audit (Art. 12)",
      loggingBody: "Chaque classification et évaluation est enregistrée dans public.ai_model_logs avec l'identifiant du modèle, l'horodatage et les paramètres, garantissant la traçabilité réglementaire.",
    },
  },
  de: {
    subtitle: "Europäische Compliance: DSGVO, EU AI Act, DSA & ePrivacy",
    footerBadge: "EU-VO 2016/679 & EU AI Act",
    privacy: {
      title: "Datenschutzhinweis (Verordnung (EU) 2016/679 - DSGVO)",
      updated: "Letzte Aktualisierung: September 2026",
      rolesTitle: "1. Rollen bei der Datenverarbeitung (Verantwortlicher & Auftragsverarbeiter)",
      rolesController: "Der Kunde / Arbeitgeber / Recruiter handelt als Verantwortlicher (Data Controller) für alle hochgeladenen Lebensläufe und Bewerberdaten.",
      rolesProcessor: "Candidate Screener handelt als Auftragsverarbeiter (Data Processor) gemäß Art. 28 DSGVO und stellt die Cloud-Infrastruktur sowie algorithmische Unterstützung bereit.",
      categoriesTitle: "2. Kategorien verarbeiteter personenbezogener Daten",
      catProfessional: "Berufliche Bewerberdaten: Vollständiger Name, Kontaktdaten (E-Mail, Telefon), beruflicher Werdegang, Bildungsabschluss, technische Fähigkeiten und Zusammenfassung aus hochgeladenen PDF-Lebensläufen.",
      catTravel: "Optionale Reise- & regulatorische Daten (Datenminimierung): Passnummern und Alter werden ausschließlich extrahiert, wenn der Recruiter die Reiseprüfung für Stellen mit Visums- oder gesetzlichen Altersvorgaben explizit aktiviert. Standardmäßig bleiben diese Felder null.",
      catUsers: "Benutzerkontodaten: E-Mail, Name, Sitzungs-Tokens und Systemrollen der Recruiter.",
      basesTitle: "3. Rechtsgrundlagen der Verarbeitung",
      basisContract: "Vorvertragliche Maßnahmen (Art. 6 Abs. 1 lit. b DSGVO): Prüfung der Qualifikationen im Rahmen einer Bewerbung.",
      basisInterest: "Berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO): Objektive, strukturierte und standardisierte Vorauswahl von Bewerbungen.",
      retentionTitle: "4. Datenspeicherung & automatische Löschung",
      retentionBody: "Gemäß dem Grundsatz der Speicherbegrenzung (Art. 5 Abs. 1 lit. e DSGVO) werden Bewerberprofile, Lebensläufe und KI-Bewertungen 6 Monate nach dem Upload automatisch aus Datenbank und privatem Speicher gelöscht, sofern keine frühere manuelle Löschung erfolgt.",
      subprocessorsTitle: "5. Unterauftragsverarbeiter & internationale Datentransfers",
      subHosting: "Datenbank und Dateispeicher werden auf AWS Amplify Gen3 & AWS S3 innerhalb der Europäischen Union (Region eu-north-1, Stockholm) betrieben.",
      subAi: "Inferenz und Bewertung erfolgen über Mistral AI (EU — Frankreich) oder bei Nutzerauswahl über NVIDIA NIM / Amazon Nova (Nicht-EU — USA) unter Standardvertragsklauseln (SCC) der EU-Kommission und dem EU-US Data Privacy Framework. In den Einstellungen lässt sich der EU-KI-Modus aktivieren.",
      rightsTitle: "6. Rechte der betroffenen Personen",
      rightsBody: "Bewerbende haben alle Rechte nach Art. 15–22 DSGVO: Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit sowie das Recht, nicht einer ausschließlich auf automatisierter Verarbeitung beruhenden Entscheidung unterworfen zu werden (Art. 22).",
    },
    terms: {
      title: "Nutzungsbedingungen (B2B SaaS)",
      scope: "Gültig im Europäischen Wirtschaftsraum (EWR)",
      natureTitle: "1. Art des Dienstes",
      natureBody: "Candidate Screener ist eine Plattform zur Entscheidungsunterstützung im Recruiting. Es handelt sich um kein autonomes Einstellungswerkzeug; endgültige Personalentscheidungen müssen stets von autorisierten Menschen getroffen werden.",
      deployerTitle: "2. Pflichten der Betreiber (Deployer)",
      deployerIntro: "Kunden verpflichten sich bei der Nutzung:",
      deployerAntiDiscrim: "Europäische Antidiskriminierungsgesetze (Richtlinie 2000/78/EG) einzuhalten.",
      deployerHumanReview: "Vor jeder Absage oder Einstellung eine verpflichtende menschliche Prüfung sicherzustellen.",
      deployerLawfulBasis: "Eine gültige Rechtsgrundlage vorzuhalten und Bewerbenden die Pflichthinweise nach DSGVO bereitzustellen.",
      liabilityTitle: "3. Haftungsbeschränkung",
      liabilityBody: "KI-Scores sind probabilistische Schätzungen auf Basis des Lebenslauftexts. Der Anbieter übernimmt keine Haftung für Einstellungsentscheidungen oder Auslassungen in Drittinhalten.",
    },
    impressum: {
      title: "Impressum & Rechtliche Hinweise (Richtlinie 2000/31/EG & Digital Services Act)",
      subtitle: "Anbieterkennzeichnung",
      entityLabel: "Unternehmensname:",
      entityValue: "Candidate Screener EU Technologies Ltd.",
      officeLabel: "Sitz:",
      officeValue: "Innovation Way 12, Mailand / Dublin, Europäische Union",
      registerLabel: "Handelsregister:",
      registerValue: "Companies Registration Office (CRO) / CCIAA",
      vatLabel: "EU-USt-IdNr.:",
      vatValue: "EU 10928374651",
      contactLabel: "Offizieller Kontakt:",
      dsaLabel: "Zentrale DSA-Kontaktstelle (Art. 11 & 12 VO (EU) 2022/2065):",
    },
    ai: {
      title: "KI-Transparenz & Betreiberhinweise (EU AI Act - Verordnung (EU) 2024/1689)",
      classification: "Klassifizierung: Hochrisiko-KI-System (Anhang III, Nr. 4(a) – Beschäftigung & Personalauswahl)",
      purposeLabel: "Zweckbestimmung:",
      purposeBody: "Objektive Sortier- und Qualifikationsabgleich-Unterstützung für Recruiter anhand benutzerdefinierter Stellenanforderungen.",
      instructionsTitle: "1. Verpflichtende Betreiberhinweise (Art. 13 & 26)",
      instHuman: "Menschliche Aufsicht (Art. 14): Die Plattform bietet eine Oberfläche zur „Manuellen Anpassung“. Betreiber sind verpflichtet, Bewerberdetails zu prüfen und Bewertungen vor Einladungen oder Absagen zu bestätigen.",
      instNoAuto: "Keine automatische Disqualifizierung: Die Plattform lehnt keine Bewerbenden autonom ab. Scores dienen als Sortierhilfe; endgültige Entscheidungen bleiben rein menschlich.",
      instBlind: "Anonymes Screening: Es wird dringend empfohlen, bei Erstprüfungen das „Anonyme Screening“ zu aktivieren, um unbewusste Vorurteile durch Namen, Fotos oder Demografie zu vermeiden.",
      guardrailsTitle: "2. Algorithmische Leitplanken & Kriterien",
      guardrailsIntro: "Der LLM-Prompt ist darauf beschränkt, ausschließlich Folgendes zu bewerten:",
      guardrailExp: "Dauer und Relevanz der Berufserfahrung.",
      guardrailSkills: "Explizit aufgeführte Fähigkeiten und Tools.",
      guardrailEdu: "Bildungsabschlüsse und Zertifizierungen.",
      guardrailsForbid: "Prompts untersagen ausdrücklich die Bewertung von Alter, Geschlecht, Aussehen oder nicht-beruflichen Daten.",
      loggingTitle: "3. Automatische Protokollierung & Audit-Trail (Art. 12)",
      loggingBody: "Jede Klassifizierung und Bewertung wird mit Modellkennung, Zeitstempel und Parametern in public.ai_model_logs protokolliert, um volle Prüfbarkeit zu gewährleisten.",
    },
  },
};
