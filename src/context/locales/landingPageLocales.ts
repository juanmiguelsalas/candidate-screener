import type { Language } from "../../lib/i18n";

export interface LandingCopy {
  nav: {
    demo: string;
    workflow: string;
    views: string;
    faq: string;
    openPositions: string;
    signIn: string;
  };
  hero: {
    title: string;
    darkTile: string;
    accentTile: string;
    cta: string;
  };
  demo: {
    title: string;
    subtitle: string;
    frontendRole: string;
    dataRole: string;
    countLabel: string;
    emptyTitle: string;
    emptySub: string;
    strengths: string;
    alerts: string;
    openWorkspace: string;
    ctrlBlind: string;
    ctrlRole: string;
    ctrlMinScore: string;
    ctrlView: string;
    ctrlSort: string;
    ctrlSelected: string;
    on: string;
    off: string;
    cards: string;
    table: string;
    score: string;
    experience: string;
    yrs: string;
    hint: string;
    blindPrefix: string;
    stages: {
      Shortlist: string;
      Review: string;
      Applied: string;
      Interview: string;
    };
  };
  workflow: {
    title: string;
    step1Tag: string;
    step1Text: string;
    step2Tag: string;
    step2Text: string;
    step3Tag: string;
    step3Text: string;
    step4Tag: string;
    step4Text: string;
  };
  features: {
    title: string;
    cardsTitle: string;
    cardsDesc: string;
    tableTitle: string;
    tableDesc: string;
    kanbanTitle: string;
    kanbanDesc: string;
    compareTitle: string;
    compareDesc: string;
    searchTitle: string;
    searchDesc: string;
    exportTitle: string;
    exportDesc: string;
    pagePreview: string;
    candidateCol: string;
    scoreCol: string;
    matchesLabel: string;
    exportLabel: string;
    readyLabel: string;
    langsLabel: string;
  };
  proof: {
    title: string;
    subtitle: string;
    items: Array<{ mark: string; note: string }>;
  };
  faq: {
    title: string;
    items: Array<{ question: string; answer: string }>;
  };
  cta: {
    title: string;
    subtitle: string;
    button: string;
  };
  footer: {
    workspace: string;
    liveDemo: string;
    account: string;
    signIn: string;
    createAccount: string;
    compliance: string;
    privacy: string;
    terms: string;
    aiDisclosure: string;
    legal: string;
    impressum: string;
    tagline: string;
    imageryNote: string;
  };
}

export const LANDING_COPY: Record<Language, LandingCopy> = {
  en: {
    nav: {
      demo: "Demo",
      workflow: "Workflow",
      views: "Views",
      faq: "FAQ",
      openPositions: "Open Positions",
      signIn: "Sign in",
    },
    hero: {
      title: "Screener",
      darkTile: "Upload PDF resumes, extract structured skills, and rank candidates per job opening.",
      accentTile: "Blind screening hides photos and names. Every score lists strengths and alerts.",
      cta: "Open workspace",
    },
    demo: {
      title: "Inspect the scoring desk",
      subtitle: "Toggle blind screening, switch the open role, or raise the minimum score to see how the workspace filters real PDFs.",
      frontendRole: "Frontend Lead",
      dataRole: "Data Engineer",
      countLabel: "{{shown}} of {{total}} candidates",
      emptyTitle: "No candidates match {{score}}+",
      emptySub: "Lower the minimum score or turn off Selected only.",
      strengths: "Strengths:",
      alerts: "Alerts:",
      openWorkspace: "Open full workspace",
      ctrlBlind: "Blind screening",
      ctrlRole: "Job opening",
      ctrlMinScore: "Min score ({{score}})",
      ctrlView: "View mode",
      ctrlSort: "Sort order",
      ctrlSelected: "Selected only",
      on: "On",
      off: "Off",
      cards: "Cards",
      table: "Table",
      score: "Score",
      experience: "Experience",
      yrs: "yrs",
      hint: "Click any control or candidate row to inspect the live scoring breakdown.",
      blindPrefix: "Candidate",
      stages: {
        Shortlist: "Shortlist",
        Review: "Review",
        Applied: "Applied",
        Interview: "Interview",
      },
    },
    workflow: {
      title: "From PDF to shortlist",
      step1Tag: "2 sec",
      step1Text: "First, pdfjs-dist extracts up to 20 pages of text in your browser.",
      step2Tag: "8 sec",
      step2Text: "Second, AI parses experience, skills, and education once per resume.",
      step3Tag: "12 sec",
      step3Text: "Third, each candidate is scored 0–100 against your role requirements.",
      step4Tag: "Your call",
      step4Text: "Fourth, you compare finalists, toggle blind mode, and move stages in Kanban.",
    },
    features: {
      title: "Built for hiring teams",
      cardsTitle: "Cards with PDF preview",
      cardsDesc: "Inspect the rendered first page beside extracted skills, education, and score ring.",
      tableTitle: "Dense comparative table",
      tableDesc: "Sort the entire pool by score, experience, education, or pipeline stage in one view.",
      kanbanTitle: "Kanban stage board",
      kanbanDesc: "Drag candidates across Applied, Review, Interview, and Offer without losing scores.",
      compareTitle: "Side-by-side compare",
      compareDesc: "Open two candidates together to weigh years of experience, strengths, and alerts.",
      searchTitle: "Semantic search",
      searchDesc: "Query your resume pool in plain language instead of brittle exact-keyword matches.",
      exportTitle: "CSV export and multi-language UI",
      exportDesc: "Export filtered shortlists to CSV and run the workspace in multiple languages.",
      pagePreview: "Page 1 preview",
      candidateCol: "Candidate",
      scoreCol: "Score",
      matchesLabel: "matches",
      exportLabel: "Export shortlist.csv",
      readyLabel: "Ready",
      langsLabel: "Workspace languages",
    },
    proof: {
      title: "Privacy by design",
      subtitle: "Built-in safeguards enforced at the prompt, storage, and database layers.",
      items: [
        { mark: "No age or gender", note: "Scoring prompts ignore demographics and appearance." },
        { mark: "60s signed URLs", note: "Private storage bucket with short-lived download links." },
        { mark: "6-month retention", note: "Uploaded resumes and scores auto-delete after six months." },
        { mark: "20-page PDF parser", note: "Browser-side pdfjs-dist extraction before upload." },
        { mark: "NVIDIA NIM API", note: "Configurable Llama 3.1 70B or Nemotron endpoints." },
        { mark: "Row-level isolation", note: "Postgres RLS keeps each team's openings private." },
      ],
    },
    faq: {
      title: "Common questions",
      items: [
        {
          question: "What happens to scanned PDFs?",
          answer: "Text is extracted directly in your browser with pdfjs-dist across up to 20 pages. Scanned image-only PDFs without a selectable text layer are flagged immediately rather than silently misread.",
        },
        {
          question: "Does AI decide who gets hired?",
          answer: "No. Every 0–100 score is a sorting aid accompanied by written strengths and alerts. Prompts exclude age, gender, and physical appearance, and final shortlisting always stays with your team.",
        },
        {
          question: "How long are resumes stored?",
          answer: "Candidate profiles, uploaded PDFs, and AI scores are automatically deleted six months after upload to enforce GDPR data minimization and retention limits.",
        },
        {
          question: "Which AI models can we run?",
          answer: "Any OpenAI-compatible chat model on NVIDIA NIM, including Meta Llama 3.1 70B Instruct and Nemotron, configured through your deployment settings.",
        },
        {
          question: "Can multiple recruiters share a workspace?",
          answer: "Yes. Administrators invite team members, assign roles, and share job openings while Postgres row-level security isolates every organization's candidate pool.",
        },
      ],
    },
    cta: {
      title: "Start screening resumes",
      subtitle: "Sign in or create an account to define your first job opening and upload a batch of PDFs.",
      button: "Open workspace",
    },
    footer: {
      workspace: "Workspace",
      liveDemo: "Live demo",
      account: "Account",
      signIn: "Sign in",
      createAccount: "Create account",
      compliance: "Compliance",
      privacy: "Privacy",
      terms: "Terms",
      aiDisclosure: "AI disclosure",
      legal: "Legal",
      impressum: "Impressum",
      tagline: "Candidate Screener — Multi-user PDF resume ranking.",
      imageryNote: "Studio imagery generated for this workspace preview.",
    },
  },
  it: {
    nav: {
      demo: "Demo",
      workflow: "Flusso",
      views: "Viste",
      faq: "FAQ",
      openPositions: "Posizioni aperte",
      signIn: "Accedi",
    },
    hero: {
      title: "Screener",
      darkTile: "Carica CV in PDF, estrai competenze strutturate e classifica i candidati per ogni posizione.",
      accentTile: "Lo screening cieco nasconde foto e nomi. Ogni punteggio mostra punti di forza e avvisi.",
      cta: "Apri workspace",
    },
    demo: {
      title: "Esplora la scrivania di valutazione",
      subtitle: "Attiva la valutazione cieca, cambia posizione o alza il punteggio minimo per vedere come il workspace filtra i PDF.",
      frontendRole: "Frontend Lead",
      dataRole: "Data Engineer",
      countLabel: "{{shown}} di {{total}} candidati",
      emptyTitle: "Nessun candidato con {{score}}+",
      emptySub: "Abbassa il punteggio minimo o disattiva Solo selezionati.",
      strengths: "Punti di forza:",
      alerts: "Avvisi:",
      openWorkspace: "Apri workspace completo",
      ctrlBlind: "Valutazione cieca",
      ctrlRole: "Posizione aperta",
      ctrlMinScore: "Punteggio min ({{score}})",
      ctrlView: "Vista",
      ctrlSort: "Ordina per",
      ctrlSelected: "Solo selezionati",
      on: "Attiva",
      off: "Disattiva",
      cards: "Schede",
      table: "Tabella",
      score: "Punteggio",
      experience: "Esperienza",
      yrs: "anni",
      hint: "Clicca qualsiasi controllo o candidato per esplorare il dettaglio del punteggio.",
      blindPrefix: "Candidato",
      stages: {
        Shortlist: "Shortlist",
        Review: "Revisione",
        Applied: "Candidato",
        Interview: "Colloquio",
      },
    },
    workflow: {
      title: "Dal PDF alla shortlist",
      step1Tag: "2 sec",
      step1Text: "Primo, pdfjs-dist estrae fino a 20 pagine di testo direttamente nel browser.",
      step2Tag: "8 sec",
      step2Text: "Secondo, l'IA analizza esperienza, competenze e formazione una sola volta per CV.",
      step3Tag: "12 sec",
      step3Text: "Terzo, ogni candidato riceve un punteggio 0–100 rispetto ai requisiti del ruolo.",
      step4Tag: "Decidi tu",
      step4Text: "Quarto, confronti i finalisti, attivi la modalità cieca e gestisci le fasi in Kanban.",
    },
    features: {
      title: "Progettato per i team di selezione",
      cardsTitle: "Schede con anteprima PDF",
      cardsDesc: "Esamina la prima pagina del PDF accanto a competenze, formazione e punteggio.",
      tableTitle: "Tabella comparativa densa",
      tableDesc: "Ordina l'intero pool per punteggio, esperienza, istruzione o fase in una vista.",
      kanbanTitle: "Bacheca Kanban",
      kanbanDesc: "Trascina i candidati tra Candidato, Revisione, Colloquio e Offerta.",
      compareTitle: "Confronto affiancato",
      compareDesc: "Apri due candidati insieme per confrontare anni di esperienza, punti di forza e avvisi.",
      searchTitle: "Ricerca semantica",
      searchDesc: "Interroga i CV in linguaggio naturale invece di rigide parole chiave esatte.",
      exportTitle: "Export CSV e UI multilingua",
      exportDesc: "Esporta le shortlist filtrate in CSV e usa il workspace in più lingue.",
      pagePreview: "Anteprima pag. 1",
      candidateCol: "Candidato",
      scoreCol: "Punteggio",
      matchesLabel: "risultati",
      exportLabel: "Esporta shortlist.csv",
      readyLabel: "Pronto",
      langsLabel: "Lingue workspace",
    },
    proof: {
      title: "Privacy by design",
      subtitle: "Garanzie integrate a livello di prompt, archiviazione e database.",
      items: [
        { mark: "Niente età o genere", note: "I prompt ignorano dati demografici e aspetto fisico." },
        { mark: "URL firmati 60s", note: "Bucket privato con link di download a breve scadenza." },
        { mark: "Conservazione 6 mesi", note: "CV e punteggi vengono eliminati automaticamente dopo 6 mesi." },
        { mark: "Parser PDF 20 pagine", note: "Estrazione lato browser con pdfjs-dist prima dell'upload." },
        { mark: "API NVIDIA NIM", note: "Endpoint configurabili Llama 3.1 70B o Nemotron." },
        { mark: "Isolamento per riga", note: "Postgres RLS mantiene private le posizioni di ogni team." },
      ],
    },
    faq: {
      title: "Domande frequenti",
      items: [
        {
          question: "Cosa succede con i PDF scansionati?",
          answer: "Il testo viene estratto nel browser con pdfjs-dist fino a 20 pagine. I PDF solo immagine senza livello testuale vengono segnalati subito.",
        },
        {
          question: "L'IA decide chi viene assunto?",
          answer: "No. Ogni punteggio 0–100 è un supporto all'ordinamento con punti di forza e avvisi. La decisione finale resta sempre al team umano.",
        },
        {
          question: "Per quanto tempo vengono conservati i CV?",
          answer: "Profili, PDF caricati e punteggi IA vengono eliminati automaticamente dopo sei mesi per rispettare i limiti GDPR.",
        },
        {
          question: "Quali modelli IA possiamo usare?",
          answer: "Qualsiasi modello compatibile OpenAI su NVIDIA NIM, inclusi Meta Llama 3.1 70B Instruct e Nemotron.",
        },
        {
          question: "Più recruiter possono condividere un workspace?",
          answer: "Sì. Gli amministratori invitano i membri e assegnano i ruoli, mentre Postgres RLS isola i dati di ogni organizzazione.",
        },
      ],
    },
    cta: {
      title: "Inizia a valutare i CV",
      subtitle: "Accedi o crea un account per definire la tua prima posizione aperta e caricare i PDF.",
      button: "Apri workspace",
    },
    footer: {
      workspace: "Workspace",
      liveDemo: "Demo live",
      account: "Account",
      signIn: "Accedi",
      createAccount: "Crea account",
      compliance: "Conformità",
      privacy: "Privacy",
      terms: "Termini",
      aiDisclosure: "Informativa IA",
      legal: "Note legali",
      impressum: "Impressum",
      tagline: "Candidate Screener — Classificazione CV PDF multi-utente.",
      imageryNote: "Immagini di studio generate per l'anteprima del workspace.",
    },
  },
  es: {
    nav: {
      demo: "Demo",
      workflow: "Flujo",
      views: "Vistas",
      faq: "FAQ",
      openPositions: "Vacantes abiertas",
      signIn: "Iniciar sesión",
    },
    hero: {
      title: "Screener",
      darkTile: "Sube currículums en PDF, extrae habilidades estructuradas y clasifica candidatos por vacante.",
      accentTile: "El cribado ciego oculta fotos y nombres. Cada puntuación detalla fortalezas y alertas.",
      cta: "Abrir espacio de trabajo",
    },
    demo: {
      title: "Explora la mesa de evaluación",
      subtitle: "Activa el cribado ciego, cambia el puesto o sube la puntuación mínima para ver cómo filtra el sistema.",
      frontendRole: "Frontend Lead",
      dataRole: "Data Engineer",
      countLabel: "{{shown}} de {{total}} candidatos",
      emptyTitle: "Ningún candidato supera {{score}}+",
      emptySub: "Baja la puntuación mínima o desactiva Solo seleccionados.",
      strengths: "Fortalezas:",
      alerts: "Alertas:",
      openWorkspace: "Abrir espacio completo",
      ctrlBlind: "Cribado ciego",
      ctrlRole: "Vacante",
      ctrlMinScore: "Puntuación mín. ({{score}})",
      ctrlView: "Vista",
      ctrlSort: "Ordenar por",
      ctrlSelected: "Solo seleccionados",
      on: "Activado",
      off: "Desactivado",
      cards: "Tarjetas",
      table: "Tabla",
      score: "Puntuación",
      experience: "Experiencia",
      yrs: "años",
      hint: "Haz clic en cualquier control o candidato para inspeccionar el desglose en vivo.",
      blindPrefix: "Candidato",
      stages: {
        Shortlist: "Preseleccionado",
        Review: "Revisión",
        Applied: "Postulado",
        Interview: "Entrevista",
      },
    },
    workflow: {
      title: "Del PDF a la lista corta",
      step1Tag: "2 seg",
      step1Text: "Primero, pdfjs-dist extrae hasta 20 páginas de texto en tu navegador.",
      step2Tag: "8 seg",
      step2Text: "Segundo, la IA analiza experiencia, habilidades y formación una vez por CV.",
      step3Tag: "12 seg",
      step3Text: "Tercero, cada candidato recibe una puntuación 0–100 frente a tus requisitos.",
      step4Tag: "Tú decides",
      step4Text: "Cuarto, comparas finalistas, activas el modo ciego y mueves etapas en Kanban.",
    },
    features: {
      title: "Diseñado para equipos de selección",
      cardsTitle: "Tarjetas con vista previa PDF",
      cardsDesc: "Inspecciona la primera página junto a habilidades, formación y puntuación.",
      tableTitle: "Tabla comparativa densa",
      tableDesc: "Ordena todo el grupo por puntuación, experiencia, formación o etapa en una vista.",
      kanbanTitle: "Tablero Kanban de etapas",
      kanbanDesc: "Arrastra candidatos entre Postulado, Revisión, Entrevista y Oferta sin perder notas.",
      compareTitle: "Comparación lado a lado",
      compareDesc: "Abre dos candidatos juntos para comparar experiencia, fortalezas y alertas.",
      searchTitle: "Búsqueda semántica",
      searchDesc: "Consulta tus currículums en lenguaje natural en lugar de palabras clave rígidas.",
      exportTitle: "Exportación CSV e interfaz multilingüe",
      exportDesc: "Exporta listas filtradas a CSV y trabaja en varios idiomas.",
      pagePreview: "Vista previa pág. 1",
      candidateCol: "Candidato",
      scoreCol: "Puntuación",
      matchesLabel: "coincidencias",
      exportLabel: "Exportar shortlist.csv",
      readyLabel: "Listo",
      langsLabel: "Idiomas del espacio",
    },
    proof: {
      title: "Privacidad desde el diseño",
      subtitle: "Salvaguardas integradas en las capas de prompt, almacenamiento y base de datos.",
      items: [
        { mark: "Sin edad ni género", note: "Los prompts ignoran datos demográficos y apariencia." },
        { mark: "URLs firmadas de 60s", note: "Almacenamiento privado con enlaces de descarga efímeros." },
        { mark: "Retención de 6 meses", note: "Currículums y puntuaciones se eliminan automáticamente a los 6 meses." },
        { mark: "Parser PDF 20 págs.", note: "Extracción en el navegador con pdfjs-dist antes de subir." },
        { mark: "API NVIDIA NIM", note: "Endpoints configurables Llama 3.1 70B o Nemotron." },
        { mark: "Aislamiento por fila", note: "Postgres RLS mantiene privadas las vacantes de cada equipo." },
      ],
    },
    faq: {
      title: "Preguntas frecuentes",
      items: [
        {
          question: "¿Qué ocurre con los PDF escaneados?",
          answer: "El texto se extrae en tu navegador con pdfjs-dist hasta 20 páginas. Los PDF solo imagen sin capa de texto se marcan de inmediato.",
        },
        {
          question: "¿La IA decide quién es contratado?",
          answer: "No. Cada puntuación 0–100 es una ayuda de ordenación con fortalezas y alertas. La decisión final siempre pertenece a tu equipo.",
        },
        {
          question: "¿Cuánto tiempo se almacenan los currículums?",
          answer: "Perfiles, PDFs y puntuaciones IA se eliminan automáticamente a los seis meses para cumplir con el RGPD.",
        },
        {
          question: "¿Qué modelos de IA podemos usar?",
          answer: "Cualquier modelo compatible con OpenAI en NVIDIA NIM, incluidos Meta Llama 3.1 70B Instruct y Nemotron.",
        },
        {
          question: "¿Pueden varios reclutadores compartir un espacio?",
          answer: "Sí. Los administradores invitan miembros y asignan roles mientras Postgres RLS aísla los datos de cada organización.",
        },
      ],
    },
    cta: {
      title: "Empieza a evaluar currículums",
      subtitle: "Inicia sesión o crea una cuenta para definir tu primera vacante y subir un lote de PDFs.",
      button: "Abrir espacio de trabajo",
    },
    footer: {
      workspace: "Espacio",
      liveDemo: "Demo en vivo",
      account: "Cuenta",
      signIn: "Iniciar sesión",
      createAccount: "Crear cuenta",
      compliance: "Cumplimiento",
      privacy: "Privacidad",
      terms: "Términos",
      aiDisclosure: "Transparencia IA",
      legal: "Legal",
      impressum: "Aviso legal",
      tagline: "Candidate Screener — Clasificación multiusuario de CV en PDF.",
      imageryNote: "Imágenes de estudio generadas para esta vista previa.",
    },
  },
  fr: {
    nav: {
      demo: "Démo",
      workflow: "Flux",
      views: "Vues",
      faq: "FAQ",
      openPositions: "Postes ouverts",
      signIn: "Connexion",
    },
    hero: {
      title: "Screener",
      darkTile: "Importez des CV PDF, extrayez les compétences clés et classez les candidats par offre.",
      accentTile: "Le tri anonyme masque photos et noms. Chaque score détaille points forts et alertes.",
      cta: "Ouvrir l'espace",
    },
    demo: {
      title: "Inspectez le bureau d'évaluation",
      subtitle: "Activez le tri anonyme, changez de poste ou montez le score minimal pour voir le filtrage en direct.",
      frontendRole: "Frontend Lead",
      dataRole: "Data Engineer",
      countLabel: "{{shown}} sur {{total}} candidats",
      emptyTitle: "Aucun candidat avec {{score}}+",
      emptySub: "Baissez le score minimal ou désactivez Sélectionnés uniquement.",
      strengths: "Points forts :",
      alerts: "Alertes :",
      openWorkspace: "Ouvrir l'espace complet",
      ctrlBlind: "Tri anonyme",
      ctrlRole: "Offre d'emploi",
      ctrlMinScore: "Score min ({{score}})",
      ctrlView: "Affichage",
      ctrlSort: "Tri par",
      ctrlSelected: "Sélectionnés uniquement",
      on: "Activé",
      off: "Désactivé",
      cards: "Cartes",
      table: "Tableau",
      score: "Score",
      experience: "Expérience",
      yrs: "ans",
      hint: "Cliquez sur un contrôle ou un candidat pour inspecter le détail du score.",
      blindPrefix: "Candidat",
      stages: {
        Shortlist: "Présélection",
        Review: "Examen",
        Applied: "Postulé",
        Interview: "Entretien",
      },
    },
    workflow: {
      title: "Du PDF à la shortlist",
      step1Tag: "2 sec",
      step1Text: "D'abord, pdfjs-dist extrait jusqu'à 20 pages de texte dans votre navigateur.",
      step2Tag: "8 sec",
      step2Text: "Ensuite, l'IA analyse expérience, compétences et diplômes une fois par CV.",
      step3Tag: "12 sec",
      step3Text: "Puis, chaque candidat est noté de 0 à 100 selon vos critères.",
      step4Tag: "À vous",
      step4Text: "Enfin, vous comparez les finalistes, activez le mode anonyme et gérez le Kanban.",
    },
    features: {
      title: "Conçu pour les équipes RH",
      cardsTitle: "Cartes avec aperçu PDF",
      cardsDesc: "Consultez la première page à côté des compétences, de la formation et du score.",
      tableTitle: "Tableau comparatif dense",
      tableDesc: "Triez tout le vivier par score, expérience, diplôme ou étape en une vue.",
      kanbanTitle: "Tableau Kanban des étapes",
      kanbanDesc: "Glissez les candidats entre Postulé, Examen, Entretien et Offre.",
      compareTitle: "Comparaison côte à côte",
      compareDesc: "Comparez deux profils ensemble : expérience, points forts et alertes.",
      searchTitle: "Recherche sémantique",
      searchDesc: "Interrogez vos CV en langage naturel plutôt qu'avec des mots-clés rigides.",
      exportTitle: "Export CSV et interface multilingue",
      exportDesc: "Exportez vos sélections en CSV et utilisez l'espace en plusieurs langues.",
      pagePreview: "Aperçu page 1",
      candidateCol: "Candidat",
      scoreCol: "Score",
      matchesLabel: "résultats",
      exportLabel: "Exporter shortlist.csv",
      readyLabel: "Prêt",
      langsLabel: "Langues de l'espace",
    },
    proof: {
      title: "Confidentialité dès la conception",
      subtitle: "Garde-fous intégrés aux niveaux prompt, stockage et base de données.",
      items: [
        { mark: "Sans âge ni genre", note: "Les prompts ignorent les données démographiques et l'apparence." },
        { mark: "URL signées 60s", note: "Stockage privé avec liens de téléchargement éphémères." },
        { mark: "Rétention 6 mois", note: "Les CV et scores sont purgés automatiquement après six mois." },
        { mark: "Parseur PDF 20 pages", note: "Extraction côté navigateur via pdfjs-dist avant envoi." },
        { mark: "API NVIDIA NIM", note: "Points de terminaison Llama 3.1 70B ou Nemotron configurables." },
        { mark: "Isolation par ligne", note: "Postgres RLS garde les offres de chaque équipe privées." },
      ],
    },
    faq: {
      title: "Questions fréquentes",
      items: [
        {
          question: "Que se passe-t-il pour les PDF scannés ?",
          answer: "Le texte est extrait dans le navigateur avec pdfjs-dist sur 20 pages max. Les PDF sans couche texte sont signalés immédiatement.",
        },
        {
          question: "L'IA décide-t-elle qui est recruté ?",
          answer: "Non. Chaque score 0–100 est une aide au tri accompagnée de points forts et d'alertes. La décision finale reste humaine.",
        },
        {
          question: "Combien de temps les CV sont-ils conservés ?",
          answer: "Les profils, PDF et scores IA sont automatiquement supprimés six mois après l'importation conformément au RGPD.",
        },
        {
          question: "Quels modèles d'IA peut-on utiliser ?",
          answer: "Tout modèle compatible OpenAI sur NVIDIA NIM, y compris Meta Llama 3.1 70B Instruct et Nemotron.",
        },
        {
          question: "Plusieurs recruteurs peuvent-ils partager un espace ?",
          answer: "Oui. Les administrateurs invitent les membres et attribuent les rôles tandis que Postgres RLS isole chaque organisation.",
        },
      ],
    },
    cta: {
      title: "Commencez à trier vos CV",
      subtitle: "Connectez-vous ou créez un compte pour définir votre première offre et importer des PDF.",
      button: "Ouvrir l'espace",
    },
    footer: {
      workspace: "Espace",
      liveDemo: "Démo live",
      account: "Compte",
      signIn: "Connexion",
      createAccount: "Créer un compte",
      compliance: "Conformité",
      privacy: "Confidentialité",
      terms: "Conditions",
      aiDisclosure: "Transparence IA",
      legal: "Mentions",
      impressum: "Impressum",
      tagline: "Candidate Screener — Classement multi-utilisateurs de CV PDF.",
      imageryNote: "Visuels de studio générés pour cet aperçu.",
    },
  },
  de: {
    nav: {
      demo: "Demo",
      workflow: "Ablauf",
      views: "Ansichten",
      faq: "FAQ",
      openPositions: "Offene Stellen",
      signIn: "Anmelden",
    },
    hero: {
      title: "Screener",
      darkTile: "PDF-Lebensläufe hochladen, strukturierte Fähigkeiten extrahieren und Bewerbende je Stelle ranken.",
      accentTile: "Anonymes Screening verbirgt Fotos und Namen. Jeder Score nennt Stärken und Hinweise.",
      cta: "Workspace öffnen",
    },
    demo: {
      title: "Bewertungsdesk testen",
      subtitle: "Schalten Sie anonymes Screening um, wechseln Sie die Stelle oder erhöhen Sie den Mindest-Score.",
      frontendRole: "Frontend Lead",
      dataRole: "Data Engineer",
      countLabel: "{{shown}} von {{total}} Bewerbenden",
      emptyTitle: "Keine Treffer ab {{score}}+",
      emptySub: "Senken Sie den Mindest-Score oder deaktivieren Sie Nur ausgewählte.",
      strengths: "Stärken:",
      alerts: "Hinweise:",
      openWorkspace: "Vollständigen Workspace öffnen",
      ctrlBlind: "Anonymes Screening",
      ctrlRole: "Stellenangebot",
      ctrlMinScore: "Min. Score ({{score}})",
      ctrlView: "Ansicht",
      ctrlSort: "Sortierung",
      ctrlSelected: "Nur ausgewählte",
      on: "Ein",
      off: "Aus",
      cards: "Karten",
      table: "Tabelle",
      score: "Score",
      experience: "Erfahrung",
      yrs: "J.",
      hint: "Klicken Sie auf eine Steuerung oder Zeile, um die Live-Bewertung zu prüfen.",
      blindPrefix: "Bewerber",
      stages: {
        Shortlist: "Shortlist",
        Review: "Prüfung",
        Applied: "Beworben",
        Interview: "Interview",
      },
    },
    workflow: {
      title: "Vom PDF zur Shortlist",
      step1Tag: "2 Sek.",
      step1Text: "Erstens extrahiert pdfjs-dist bis zu 20 Seiten Text direkt im Browser.",
      step2Tag: "8 Sek.",
      step2Text: "Zweitens analysiert KI Erfahrung, Fähigkeiten und Ausbildung einmal pro Lebenslauf.",
      step3Tag: "12 Sek.",
      step3Text: "Drittens erhält jeder Bewerber einen Score von 0–100 anhand Ihrer Anforderungen.",
      step4Tag: "Ihre Wahl",
      step4Text: "Viertens vergleichen Sie Finalisten, nutzen den Blind-Modus und verschieben Phasen im Kanban.",
    },
    features: {
      title: "Für Recruiting-Teams gebaut",
      cardsTitle: "Karten mit PDF-Vorschau",
      cardsDesc: "Prüfen Sie die erste Seite neben Fähigkeiten, Ausbildung und Score-Ring.",
      tableTitle: "Kompakte Vergleichstabelle",
      tableDesc: "Sortieren Sie den gesamten Pool nach Score, Erfahrung, Ausbildung oder Phase.",
      kanbanTitle: "Kanban-Phasenboard",
      kanbanDesc: "Ziehen Sie Bewerbende über Beworben, Prüfung, Interview und Angebot.",
      compareTitle: "Direktvergleich",
      compareDesc: "Öffnen Sie zwei Profile nebeneinander für Erfahrung, Stärken und Hinweise.",
      searchTitle: "Semantische Suche",
      searchDesc: "Durchsuchen Sie Lebensläufe in natürlicher Sprache statt starrer Stichworte.",
      exportTitle: "CSV-Export & mehrsprachige UI",
      exportDesc: "Exportieren Sie gefilterte Shortlists als CSV und nutzen Sie mehrere Sprachen.",
      pagePreview: "Seite 1 Vorschau",
      candidateCol: "Bewerber",
      scoreCol: "Score",
      matchesLabel: "Treffer",
      exportLabel: "shortlist.csv exportieren",
      readyLabel: "Bereit",
      langsLabel: "Workspace-Sprachen",
    },
    proof: {
      title: "Privacy by Design",
      subtitle: "Integrierte Schutzmechanismen auf Prompt-, Speicher- und Datenbankebene.",
      items: [
        { mark: "Kein Alter/Geschlecht", note: "Prompts ignorieren Demografie und äußeres Erscheinungsbild." },
        { mark: "60s signierte URLs", note: "Privater Speicher-Bucket mit kurzlebigen Download-Links." },
        { mark: "6 Monate Speicherung", note: "Lebensläufe und Scores werden nach 6 Monaten automatisch gelöscht." },
        { mark: "20-Seiten-PDF-Parser", note: "Browserseitige pdfjs-dist-Extraktion vor dem Upload." },
        { mark: "NVIDIA NIM API", note: "Konfigurierbare Llama 3.1 70B- oder Nemotron-Endpunkte." },
        { mark: "Row-Level-Isolation", note: "Postgres RLS schützt die Stellen jedes Teams." },
      ],
    },
    faq: {
      title: "Häufige Fragen",
      items: [
        {
          question: "Was passiert mit gescannten PDFs?",
          answer: "Text wird im Browser mit pdfjs-dist über bis zu 20 Seiten extrahiert. Reine Bild-PDFs ohne Textebene werden sofort markiert.",
        },
        {
          question: "Entscheidet die KI über Einstellungen?",
          answer: "Nein. Jeder 0–100-Score ist eine Sortierhilfe mit Stärken und Hinweisen. Die finale Entscheidung bleibt immer bei Ihrem Team.",
        },
        {
          question: "Wie lange werden Lebensläufe gespeichert?",
          answer: "Bewerberprofile, PDFs und KI-Scores werden gemäß DSGVO sechs Monate nach Upload automatisch gelöscht.",
        },
        {
          question: "Welche KI-Modelle können wir nutzen?",
          answer: "Jedes OpenAI-kompatible Chat-Modell auf NVIDIA NIM, einschließlich Meta Llama 3.1 70B Instruct und Nemotron.",
        },
        {
          question: "Können mehrere Recruiter gemeinsam arbeiten?",
          answer: "Ja. Administratoren laden Teammitglieder ein und vergeben Rollen, während Postgres RLS jede Organisation isoliert.",
        },
      ],
    },
    cta: {
      title: "Lebenslauf-Screening starten",
      subtitle: "Melden Sie sich an oder erstellen Sie ein Konto für Ihre erste Stelle und PDF-Uploads.",
      button: "Workspace öffnen",
    },
    footer: {
      workspace: "Workspace",
      liveDemo: "Live-Demo",
      account: "Konto",
      signIn: "Anmelden",
      createAccount: "Konto erstellen",
      compliance: "Compliance",
      privacy: "Datenschutz",
      terms: "Bedingungen",
      aiDisclosure: "KI-Transparenz",
      legal: "Rechtliches",
      impressum: "Impressum",
      tagline: "Candidate Screener — Multi-User PDF-Bewerbungsranking.",
      imageryNote: "Studiobilder für diese Workspace-Vorschau generiert.",
    },
  },
};
