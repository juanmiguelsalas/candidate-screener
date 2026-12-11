import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import LogoMark from "./LogoMark";
import "./LandingPage.css";

interface DemoCandidate {
  id: string;
  name: string;
  blindId: string;
  roleTitle: string;
  years: number;
  education: string;
  skills: string[];
  score: number;
  stage: string;
  selected: boolean;
  strengths: string;
  alerts: string;
}

const DEMO_POOLS: Record<"frontend" | "data", DemoCandidate[]> = {
  frontend: [
    {
      id: "c1",
      name: "Elena Rostova",
      blindId: "Candidate A",
      roleTitle: "Senior React & TypeScript",
      years: 7,
      education: "MSc Computer Science",
      skills: ["React", "TypeScript", "Next.js", "Accessibility"],
      score: 91,
      stage: "Shortlist",
      selected: true,
      strengths: "Seven years leading React and Next.js design systems; strong WCAG audit record.",
      alerts: "No GraphQL production experience listed.",
    },
    {
      id: "c2",
      name: "Marco Bellini",
      blindId: "Candidate B",
      roleTitle: "Frontend Engineer",
      years: 5,
      education: "BSc Software Engineering",
      skills: ["TypeScript", "React", "Playwright", "CSS"],
      score: 84,
      stage: "Review",
      selected: true,
      strengths: "Built end-to-end Playwright suites and reduced bundle size by 34%.",
      alerts: "Limited team mentoring history.",
    },
    {
      id: "c3",
      name: "Sora Takahashi",
      blindId: "Candidate C",
      roleTitle: "UI Developer",
      years: 3,
      education: "BDes Digital Media",
      skills: ["HTML", "CSS", "React", "Figma"],
      score: 68,
      stage: "Applied",
      selected: false,
      strengths: "Strong interaction prototyping and CSS layout precision.",
      alerts: "Three years experience; role asks for five plus.",
    },
  ],
  data: [
    {
      id: "d1",
      name: "Tariq Al-Mansoor",
      blindId: "Candidate A",
      roleTitle: "Staff Data Engineer",
      years: 8,
      education: "MSc Data Systems",
      skills: ["Postgres", "Python", "Spark", "dbt"],
      score: 94,
      stage: "Interview",
      selected: true,
      strengths: "Designed row-level multi-tenant Postgres pipelines at 40M rows/day.",
      alerts: "Availability starts in 60 days.",
    },
    {
      id: "d2",
      name: "Nadia Novak",
      blindId: "Candidate B",
      roleTitle: "Analytics Engineer",
      years: 4,
      education: "BSc Applied Mathematics",
      skills: ["SQL", "dbt", "Python", "Airflow"],
      score: 79,
      stage: "Review",
      selected: false,
      strengths: "Clean SQL modeling and automated schema regression checks.",
      alerts: "No streaming ingestion listed.",
    },
    {
      id: "d3",
      name: "Lucas Ferreira",
      blindId: "Candidate C",
      roleTitle: "Junior Data Analyst",
      years: 2,
      education: "BSc Economics",
      skills: ["SQL", "Python", "CSV", "Tableau"],
      score: 61,
      stage: "Applied",
      selected: false,
      strengths: "Solid exploratory reporting and SQL fundamentals.",
      alerts: "Missing distributed compute and warehouse orchestration.",
    },
  ],
};

const FAQ_ITEMS = [
  {
    question: "What happens to scanned PDFs?",
    answer:
      "Text is extracted directly in your browser with pdfjs-dist across up to 20 pages. Scanned image-only PDFs without a selectable text layer are flagged immediately rather than silently misread.",
  },
  {
    question: "Does AI decide who gets hired?",
    answer:
      "No. Every 0–100 score is a sorting aid accompanied by written strengths and alerts. Prompts exclude age, gender, and physical appearance, and final shortlisting always stays with your team.",
  },
  {
    question: "How long are resumes stored?",
    answer:
      "Candidate profiles, uploaded PDFs, and AI scores are automatically deleted six months after upload to enforce GDPR data minimization and retention limits.",
  },
  {
    question: "Which AI models can we run?",
    answer:
      "Any OpenAI-compatible chat model on NVIDIA NIM, including Meta Llama 3.1 70B Instruct and Nemotron, configured through your deployment settings.",
  },
  {
    question: "Can multiple recruiters share a workspace?",
    answer:
      "Yes. Administrators invite team members, assign roles, and share job openings while Postgres row-level security isolates every organization's candidate pool.",
  },
];

const FOOTER_LETTERS = [
  { char: "S", height: "100%", variant: "default" },
  { char: "C", height: "78%", variant: "accent" },
  { char: "R", height: "92%", variant: "default" },
  { char: "E", height: "68%", variant: "paper" },
  { char: "E", height: "86%", variant: "default" },
  { char: "N", height: "74%", variant: "accent" },
  { char: "E", height: "96%", variant: "default" },
  { char: "R", height: "82%", variant: "paper" },
];

interface LandingPageProps {
  onOpenAuth: (mode?: "login" | "signup") => void;
  onOpenLegalModal?: (tab?: "privacy" | "terms" | "impressum" | "ai") => void;
}

export default function LandingPage({ onOpenAuth, onOpenLegalModal }: LandingPageProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Interactive showcase state
  const [blindMode, setBlindMode] = useState(false);
  const [jobRole, setJobRole] = useState<"frontend" | "data">("frontend");
  const [minScore, setMinScore] = useState(60);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [sortBy, setSortBy] = useState<"score" | "years">("score");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [activeId, setActiveId] = useState<string>("c1");

  const filteredCandidates = useMemo(() => {
    const list = DEMO_POOLS[jobRole]
      .filter((c) => c.score >= minScore)
      .filter((c) => (selectedOnly ? c.selected : true))
      .slice()
      .sort((a, b) => (sortBy === "score" ? b.score - a.score : b.years - a.years));
    return list;
  }, [jobRole, minScore, selectedOnly, sortBy]);

  const activeCandidate = useMemo(() => {
    return (
      filteredCandidates.find((c) => c.id === activeId) ??
      filteredCandidates[0] ??
      null
    );
  }, [filteredCandidates, activeId]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }

    const targets = Array.from(root.querySelectorAll<HTMLElement>(".lp-reveal"));
    if (targets.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add("is-visible");
      } else {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="lp-root">
      <div className="lp-board-wrap">
        {/* Top Row: 60px tile bar */}
        <header className="lp-topbar">
          <a href="#top" className="lp-mark-tile" aria-label="Candidate Screener home">
            <LogoMark variant="notched-cs" size={60} />
          </a>
          <nav className="lp-nav-tile" aria-label="Primary">
            <span className="lp-nav-brand">Candidate Screener</span>
            <ul className="lp-nav-links">
              <li><a href="#demo">Demo</a></li>
              <li><a href="#workflow">Workflow</a></li>
              <li><a href="#views">Views</a></li>
              <li><a href="#faq">FAQ</a></li>
              <li><Link href="/apply">Open Positions</Link></li>
            </ul>
          </nav>
          <button
            type="button"
            className="lp-nav-action"
            onClick={() => onOpenAuth("login")}
          >
            Sign in
          </button>
        </header>

        {/* Hero: Two-by-two board */}
        <section id="top" className="lp-hero-grid" aria-label="Introduction">
          <div className="lp-hero-name">
            <h1>Screener</h1>
          </div>

          <div className="lp-hero-photo-a">
            <div className="lp-shutter-clip">
              <img
                src="/images/desk-dossier.jpg"
                alt="Overhead view of neat white paper resume stacks on an oak desk"
                width={1200}
                height={900}
              />
            </div>
          </div>

          <div className="lp-hero-photo-b">
            <img
              src="/images/studio-light.jpg"
              alt="Quiet glass and concrete studio workspace with diffused daylight"
              width={1200}
              height={900}
            />
          </div>

          <div className="lp-hero-bottom-right">
            <div className="lp-hero-dark-tile lp-reveal" style={{ ["--reveal-delay" as string]: "60ms" }}>
              <p>Upload PDF resumes, extract structured skills, and rank candidates per job opening.</p>
            </div>

            <div className="lp-hero-accent-tile lp-reveal" style={{ ["--reveal-delay" as string]: "130ms" }}>
              <p>Blind screening hides photos and names. Every score lists strengths and alerts.</p>
              <button
                type="button"
                className="lp-btn-dark"
                onClick={() => onOpenAuth("signup")}
              >
                Open workspace
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Section 1: showcase — Live demo with controls */}
      <section id="demo" className="lp-showcase-section">
        <div className="lp-showcase-inner">
          <div className="lp-showcase-head lp-reveal">
            <h2>Inspect the scoring desk</h2>
            <p>
              Toggle blind screening, switch the open role, or raise the minimum score to see how the workspace filters real PDFs.
            </p>
          </div>

          <div className="lp-showcase-panel lp-reveal" style={{ ["--reveal-delay" as string]: "80ms" }}>
            {/* Left 62%: real data-ui fragment */}
            <div className="lp-showcase-demo" data-ui>
              <div className="lp-demo-header">
                <span className="lp-demo-role">
                  {jobRole === "frontend" ? "Frontend Lead" : "Data Engineer"}
                </span>
                <span className="lp-demo-count">
                  {filteredCandidates.length} of {DEMO_POOLS[jobRole].length} candidates
                </span>
              </div>

              <div className="lp-demo-list">
                {filteredCandidates.length === 0 ? (
                  <div className="lp-demo-dossier">
                    <div className="lp-demo-dossier-title">No candidates match {minScore}+</div>
                    <div className="lp-demo-dossier-text">Lower the minimum score or turn off Selected only.</div>
                  </div>
                ) : (
                  filteredCandidates.map((cand) => {
                    const isCurrent = activeCandidate?.id === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        className={`lp-demo-row ${isCurrent ? "is-active" : ""}`}
                        onClick={() => setActiveId(cand.id)}
                      >
                        <span className={`lp-demo-score ${cand.score >= 85 ? "is-top" : ""}`}>
                          {cand.score}
                        </span>
                        <div>
                          <div className="lp-demo-cand-name">
                            {blindMode ? cand.blindId : cand.name}
                          </div>
                          <div className="lp-demo-cand-meta">
                            {viewMode === "cards"
                              ? `${cand.years} yrs · ${cand.education} · ${cand.skills.slice(0, 3).join(", ")}`
                              : `${cand.roleTitle} · ${cand.years} yrs`}
                          </div>
                        </div>
                        <span className="lp-demo-stage">{cand.stage}</span>
                      </button>
                    );
                  })
                )}
              </div>

              {activeCandidate && (
                <div className="lp-demo-dossier">
                  <div className="lp-demo-dossier-title">
                    {blindMode ? activeCandidate.blindId : activeCandidate.name} — {activeCandidate.score}/100
                  </div>
                  <div className="lp-demo-dossier-text">
                    <strong>Strengths:</strong> {activeCandidate.strengths}
                  </div>
                  <div className="lp-demo-dossier-text">
                    <strong>Alerts:</strong> {activeCandidate.alerts}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="lp-demo-footer-link"
                onClick={() => onOpenAuth("login")}
              >
                Open full workspace
              </button>
            </div>

            {/* Right 38%: 6 working controls */}
            <div className="lp-showcase-controls">
              <div className="lp-ctrl-list">
                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">Blind screening</span>
                  <button
                    type="button"
                    className={`lp-ctrl-toggle ${blindMode ? "is-on" : ""}`}
                    onClick={() => setBlindMode((v) => !v)}
                    aria-pressed={blindMode}
                  >
                    {blindMode ? "On" : "Off"}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <label htmlFor="lp-role-select" className="lp-ctrl-label">Job opening</label>
                  <select
                    id="lp-role-select"
                    className="lp-ctrl-select"
                    value={jobRole}
                    onChange={(e) => {
                      const next = e.target.value as "frontend" | "data";
                      setJobRole(next);
                      setActiveId(DEMO_POOLS[next][0].id);
                    }}
                  >
                    <option value="frontend">Frontend Lead</option>
                    <option value="data">Data Engineer</option>
                  </select>
                </div>

                <div className="lp-ctrl-row">
                  <label htmlFor="lp-min-score" className="lp-ctrl-label">
                    Min score ({minScore})
                  </label>
                  <input
                    id="lp-min-score"
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={minScore}
                    onChange={(e) => setMinScore(Number(e.target.value))}
                    className="lp-ctrl-range"
                  />
                </div>

                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">View mode</span>
                  <button
                    type="button"
                    className="lp-ctrl-toggle"
                    onClick={() => setViewMode((v) => (v === "cards" ? "table" : "cards"))}
                  >
                    {viewMode === "cards" ? "Cards" : "Table"}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">Sort order</span>
                  <button
                    type="button"
                    className="lp-ctrl-toggle"
                    onClick={() => setSortBy((s) => (s === "score" ? "years" : "score"))}
                  >
                    {sortBy === "score" ? "Score" : "Experience"}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">Selected only</span>
                  <button
                    type="button"
                    className={`lp-ctrl-toggle ${selectedOnly ? "is-on" : ""}`}
                    onClick={() => setSelectedOnly((v) => !v)}
                    aria-pressed={selectedOnly}
                  >
                    {selectedOnly ? "On" : "Off"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="lp-showcase-hint">Click any control or candidate row to inspect the live scoring breakdown.</p>
        </div>
      </section>

      {/* Section 2: how-it-works — Stages as one bar */}
      <section id="workflow" className="lp-stages-section">
        <h2 className="lp-reveal">From PDF to shortlist</h2>
        <div className="lp-stages-bar" data-ui>
          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 12, ["--reveal-delay" as string]: "0ms" }}>
            <div className="lp-stage-block lp-stage-block--1">
              <span>2 sec</span>
            </div>
            <p className="lp-stage-clause">First, pdfjs-dist extracts up to 20 pages of text in your browser.</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 28, ["--reveal-delay" as string]: "70ms" }}>
            <div className="lp-stage-block lp-stage-block--2">
              <span>8 sec</span>
            </div>
            <p className="lp-stage-clause">Second, AI parses experience, skills, and education once per resume.</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 35, ["--reveal-delay" as string]: "140ms" }}>
            <div className="lp-stage-block lp-stage-block--3">
              <span>12 sec</span>
            </div>
            <p className="lp-stage-clause">Third, each candidate is scored 0–100 against your role requirements.</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 25, ["--reveal-delay" as string]: "210ms" }}>
            <div className="lp-stage-block lp-stage-block--4">
              <span>Your call</span>
            </div>
            <p className="lp-stage-clause">Fourth, you compare finalists, toggle blind mode, and move stages in Kanban.</p>
          </div>
        </div>
      </section>

      {/* Section 3: features — Staggered fragment cells */}
      <section id="views" className="lp-features-section">
        <h2 className="lp-reveal">Built for hiring teams</h2>
        <div className="lp-features-grid">
          <article className="lp-feature-cell lp-reveal" style={{ ["--reveal-delay" as string]: "0ms" }}>
            <div className="lp-feature-copy">
              <h3>Cards with PDF preview</h3>
              <p>Inspect the rendered first page beside extracted skills, education, and score ring.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <strong>Elena Rostova</strong>
                <span className="lp-frag-pill lp-frag-pill--pink">91 / 100</span>
              </div>
              <div className="lp-frag-row">
                <span>7 yrs · MSc Computer Science</span>
                <span>Shortlist</span>
              </div>
              <div className="lp-frag-row">
                <span>React · TypeScript · Next.js</span>
                <span>Page 1 preview</span>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "70ms" }}>
            <div className="lp-feature-copy">
              <h3>Dense comparative table</h3>
              <p>Sort the entire pool by score, experience, education, or pipeline stage in one view.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <strong>Candidate</strong>
                <strong>Score</strong>
              </div>
              <div className="lp-frag-row">
                <span>Tariq Al-Mansoor</span>
                <span>94</span>
              </div>
              <div className="lp-frag-row">
                <span>Elena Rostova</span>
                <span>91</span>
              </div>
              <div className="lp-frag-row">
                <span>Marco Bellini</span>
                <span>84</span>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell lp-reveal" style={{ ["--reveal-delay" as string]: "140ms" }}>
            <div className="lp-feature-copy">
              <h3>Kanban stage board</h3>
              <p>Drag candidates across Applied, Review, Interview, and Offer without losing scores.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-cols">
                <div className="lp-frag-box">
                  <strong>Review (4)</strong>
                  Marco Bellini · 84
                </div>
                <div className="lp-frag-box">
                  <strong>Interview (2)</strong>
                  Elena Rostova · 91
                </div>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "60ms" }}>
            <div className="lp-feature-copy">
              <h3>Side-by-side compare</h3>
              <p>Open two candidates together to weigh years of experience, strengths, and alerts.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-cols">
                <div className="lp-frag-box">
                  <strong>91 · Rostova</strong>
                  7 yrs · Design systems
                </div>
                <div className="lp-frag-box">
                  <strong>84 · Bellini</strong>
                  5 yrs · Playwright QA
                </div>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell lp-reveal" style={{ ["--reveal-delay" as string]: "130ms" }}>
            <div className="lp-feature-copy">
              <h3>Semantic search</h3>
              <p>Query your resume pool in plain language instead of brittle exact-keyword matches.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <span>Postgres row-level security</span>
                <span className="lp-frag-pill">3 matches</span>
              </div>
              <div className="lp-frag-row">
                <span>WCAG accessibility audits</span>
                <span className="lp-frag-pill">2 matches</span>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "200ms" }}>
            <div className="lp-feature-copy">
              <h3>CSV export and multi-language UI</h3>
              <p>Export filtered shortlists to CSV and run the workspace in multiple languages.</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <span>Export shortlist.csv</span>
                <span className="lp-frag-pill lp-frag-pill--pink">Ready</span>
              </div>
              <div className="lp-frag-row">
                <span>Workspace languages</span>
                <span>EN · IT · ES · +</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Section 4: proof — Large marks on tiles */}
      <section className="lp-proof-section" aria-label="Architecture and compliance">
        <div className="lp-proof-grid">
          <div className="lp-proof-head lp-reveal">
            <h2>Privacy by design</h2>
            <p>Built-in safeguards enforced at the prompt, storage, and database layers.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "60ms" }}>
            <div className="lp-proof-mark">No age or gender</div>
            <p className="lp-proof-note">Scoring prompts ignore demographics and appearance.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "120ms" }}>
            <div className="lp-proof-mark">60s signed URLs</div>
            <p className="lp-proof-note">Private storage bucket with short-lived download links.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "80ms" }}>
            <div className="lp-proof-mark">6-month retention</div>
            <p className="lp-proof-note">Uploaded resumes and scores auto-delete after six months.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "140ms" }}>
            <div className="lp-proof-mark">20-page PDF parser</div>
            <p className="lp-proof-note">Browser-side pdfjs-dist extraction before upload.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "200ms" }}>
            <div className="lp-proof-mark">NVIDIA NIM API</div>
            <p className="lp-proof-note">Configurable Llama 3.1 70B or Nemotron endpoints.</p>
          </div>

          <div className="lp-proof-tile lp-reveal" style={{ ["--reveal-delay" as string]: "260ms" }}>
            <div className="lp-proof-mark">Row-level isolation</div>
            <p className="lp-proof-note">Postgres RLS keeps each team's openings private.</p>
          </div>
        </div>
      </section>

      {/* Section 5: faq — A band per question */}
      <section id="faq" className="lp-faq-section">
        <div className="lp-faq-banner lp-reveal">
          <h2>Common questions</h2>
        </div>

        {FAQ_ITEMS.map((item, idx) => (
          <div
            key={item.question}
            className={`lp-faq-band ${idx % 2 === 1 ? "is-alt" : ""} lp-reveal`}
          >
            <h3 className="lp-faq-q">{item.question}</h3>
            <p className="lp-faq-a">{item.answer}</p>
          </div>
        ))}
      </section>

      {/* Section 6: cta — The action tile */}
      <section className="lp-cta-section" aria-label="Get started">
        <div className="lp-cta-row">
          <div className="lp-cta-flank-left">
            <img
              src="/images/studio-light.jpg"
              alt="Minimal studio interior in daylight"
              width={400}
              height={360}
              loading="lazy"
            />
          </div>

          <div className="lp-cta-center lp-reveal">
            <h2>Start screening resumes</h2>
            <p>
              Sign in or create an account to define your first job opening and upload a batch of PDFs.
            </p>
            <button
              type="button"
              className="lp-btn-dark"
              onClick={() => onOpenAuth("signup")}
            >
              Open workspace
            </button>
          </div>

          <div className="lp-cta-flank-right" aria-hidden="true" />
        </div>
      </section>

      {/* Section 7: footer — The mark, built large */}
      <footer className="lp-footer">
        <div className="lp-footer-blocks" aria-hidden="true">
          {FOOTER_LETTERS.map((item, i) => (
            <div
              key={`${item.char}-${i}`}
              className={`lp-letter-block ${
                item.variant === "accent"
                  ? "is-accent"
                  : item.variant === "paper"
                  ? "is-paper"
                  : ""
              }`}
              style={{ height: item.height }}
            >
              {item.char}
            </div>
          ))}
        </div>

        <div className="lp-footer-grid">
          <div className="lp-footer-cols">
            <div className="lp-footer-col">
              <h3>Workspace</h3>
              <ul>
                <li><a href="#demo">Live demo</a></li>
                <li><a href="#workflow">Workflow</a></li>
                <li><a href="#views">Views</a></li>
                <li><a href="#faq">FAQ</a></li>
                <li><Link href="/apply">Open Positions</Link></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>Account</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenAuth("login")}>Sign in</button></li>
                <li><button type="button" onClick={() => onOpenAuth("signup")}>Create account</button></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>Compliance</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenLegalModal?.("privacy")}>Privacy</button></li>
                <li><button type="button" onClick={() => onOpenLegalModal?.("terms")}>Terms</button></li>
                <li><button type="button" onClick={() => onOpenLegalModal?.("ai")}>AI disclosure</button></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>Legal</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenLegalModal?.("impressum")}>Impressum</button></li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-info">
            <p>Candidate Screener — Multi-user PDF resume ranking.</p>
            <p>Studio imagery generated for this workspace preview.</p>
          </div>
        </div>

        <div className="lp-footer-bottom">
          <span className="lp-footer-copy">© 2026 Candidate Screener</span>
          <button
            type="button"
            className="lp-btn-accent-sm"
            onClick={() => onOpenAuth("login")}
          >
            Sign in
          </button>
        </div>
      </footer>
    </div>
  );
}
