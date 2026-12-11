import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import LogoMark from "./LogoMark";
import LanguageSelector from "./LanguageSelector";
import { useLanguage } from "../context/LanguageContext";
import { LANDING_COPY } from "../context/locales/landingPageLocales";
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
  const { language } = useLanguage();
  const copy = LANDING_COPY[language] ?? LANDING_COPY.en;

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
              <li><a href="#demo">{copy.nav.demo}</a></li>
              <li><a href="#workflow">{copy.nav.workflow}</a></li>
              <li><a href="#views">{copy.nav.views}</a></li>
              <li><a href="#faq">{copy.nav.faq}</a></li>
              <li><Link href="/apply">{copy.nav.openPositions}</Link></li>
            </ul>
          </nav>
          <div className="lp-topbar-actions">
            <div className="lp-lang-tile">
              <LanguageSelector id="lp-lang-selector" />
            </div>
            <button
              type="button"
              className="lp-nav-action"
              onClick={() => onOpenAuth("login")}
            >
              {copy.nav.signIn}
            </button>
          </div>
        </header>

        {/* Hero: Two-by-two board */}
        <section id="top" className="lp-hero-grid" aria-label="Introduction">
          <div className="lp-hero-name">
            <h1>{copy.hero.title}</h1>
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
              <p>{copy.hero.darkTile}</p>
            </div>

            <div className="lp-hero-accent-tile lp-reveal" style={{ ["--reveal-delay" as string]: "130ms" }}>
              <p>{copy.hero.accentTile}</p>
              <button
                type="button"
                className="lp-btn-dark"
                onClick={() => onOpenAuth("signup")}
              >
                {copy.hero.cta}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Section 1: showcase — Live demo with controls */}
      <section id="demo" className="lp-showcase-section">
        <div className="lp-showcase-inner">
          <div className="lp-showcase-head lp-reveal">
            <h2>{copy.demo.title}</h2>
            <p>{copy.demo.subtitle}</p>
          </div>

          <div className="lp-showcase-panel lp-reveal" style={{ ["--reveal-delay" as string]: "80ms" }}>
            {/* Left 62%: real data-ui fragment */}
            <div className="lp-showcase-demo" data-ui>
              <div className="lp-demo-header">
                <span className="lp-demo-role">
                  {jobRole === "frontend" ? copy.demo.frontendRole : copy.demo.dataRole}
                </span>
                <span className="lp-demo-count">
                  {copy.demo.countLabel
                    .replace("{{shown}}", String(filteredCandidates.length))
                    .replace("{{total}}", String(DEMO_POOLS[jobRole].length))}
                </span>
              </div>

              <div className="lp-demo-list">
                {filteredCandidates.length === 0 ? (
                  <div className="lp-demo-dossier">
                    <div className="lp-demo-dossier-title">
                      {copy.demo.emptyTitle.replace("{{score}}", String(minScore))}
                    </div>
                    <div className="lp-demo-dossier-text">{copy.demo.emptySub}</div>
                  </div>
                ) : (
                  filteredCandidates.map((cand) => {
                    const isCurrent = activeCandidate?.id === cand.id;
                    const stageLabel = copy.demo.stages[cand.stage as keyof typeof copy.demo.stages] ?? cand.stage;
                    const displayName = blindMode
                      ? cand.blindId.replace("Candidate", copy.demo.blindPrefix)
                      : cand.name;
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
                          <div className="lp-demo-cand-name">{displayName}</div>
                          <div className="lp-demo-cand-meta">
                            {viewMode === "cards"
                              ? `${cand.years} ${copy.demo.yrs} · ${cand.education} · ${cand.skills.slice(0, 3).join(", ")}`
                              : `${cand.roleTitle} · ${cand.years} ${copy.demo.yrs}`}
                          </div>
                        </div>
                        <span className="lp-demo-stage">{stageLabel}</span>
                      </button>
                    );
                  })
                )}
              </div>

              {activeCandidate && (
                <div className="lp-demo-dossier">
                  <div className="lp-demo-dossier-title">
                    {blindMode
                      ? activeCandidate.blindId.replace("Candidate", copy.demo.blindPrefix)
                      : activeCandidate.name}{" "}
                    — {activeCandidate.score}/100
                  </div>
                  <div className="lp-demo-dossier-text">
                    <strong>{copy.demo.strengths}</strong> {activeCandidate.strengths}
                  </div>
                  <div className="lp-demo-dossier-text">
                    <strong>{copy.demo.alerts}</strong> {activeCandidate.alerts}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="lp-demo-footer-link"
                onClick={() => onOpenAuth("login")}
              >
                {copy.demo.openWorkspace}
              </button>
            </div>

            {/* Right 38%: 6 working controls */}
            <div className="lp-showcase-controls">
              <div className="lp-ctrl-list">
                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">{copy.demo.ctrlBlind}</span>
                  <button
                    type="button"
                    className={`lp-ctrl-toggle ${blindMode ? "is-on" : ""}`}
                    onClick={() => setBlindMode((v) => !v)}
                    aria-pressed={blindMode}
                  >
                    {blindMode ? copy.demo.on : copy.demo.off}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <label htmlFor="lp-role-select" className="lp-ctrl-label">{copy.demo.ctrlRole}</label>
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
                    <option value="frontend">{copy.demo.frontendRole}</option>
                    <option value="data">{copy.demo.dataRole}</option>
                  </select>
                </div>

                <div className="lp-ctrl-row">
                  <label htmlFor="lp-min-score" className="lp-ctrl-label">
                    {copy.demo.ctrlMinScore.replace("{{score}}", String(minScore))}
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
                  <span className="lp-ctrl-label">{copy.demo.ctrlView}</span>
                  <button
                    type="button"
                    className="lp-ctrl-toggle"
                    onClick={() => setViewMode((v) => (v === "cards" ? "table" : "cards"))}
                  >
                    {viewMode === "cards" ? copy.demo.cards : copy.demo.table}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">{copy.demo.ctrlSort}</span>
                  <button
                    type="button"
                    className="lp-ctrl-toggle"
                    onClick={() => setSortBy((s) => (s === "score" ? "years" : "score"))}
                  >
                    {sortBy === "score" ? copy.demo.score : copy.demo.experience}
                  </button>
                </div>

                <div className="lp-ctrl-row">
                  <span className="lp-ctrl-label">{copy.demo.ctrlSelected}</span>
                  <button
                    type="button"
                    className={`lp-ctrl-toggle ${selectedOnly ? "is-on" : ""}`}
                    onClick={() => setSelectedOnly((v) => !v)}
                    aria-pressed={selectedOnly}
                  >
                    {selectedOnly ? copy.demo.on : copy.demo.off}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="lp-showcase-hint">{copy.demo.hint}</p>
        </div>
      </section>

      {/* Section 2: how-it-works — Stages as one bar */}
      <section id="workflow" className="lp-stages-section">
        <h2 className="lp-reveal">{copy.workflow.title}</h2>
        <div className="lp-stages-bar" data-ui>
          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 12, ["--reveal-delay" as string]: "0ms" }}>
            <div className="lp-stage-block lp-stage-block--1">
              <span>{copy.workflow.step1Tag}</span>
            </div>
            <p className="lp-stage-clause">{copy.workflow.step1Text}</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 28, ["--reveal-delay" as string]: "70ms" }}>
            <div className="lp-stage-block lp-stage-block--2">
              <span>{copy.workflow.step2Tag}</span>
            </div>
            <p className="lp-stage-clause">{copy.workflow.step2Text}</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 35, ["--reveal-delay" as string]: "140ms" }}>
            <div className="lp-stage-block lp-stage-block--3">
              <span>{copy.workflow.step3Tag}</span>
            </div>
            <p className="lp-stage-clause">{copy.workflow.step3Text}</p>
          </div>

          <div className="lp-stage-col lp-reveal" style={{ flexGrow: 25, ["--reveal-delay" as string]: "210ms" }}>
            <div className="lp-stage-block lp-stage-block--4">
              <span>{copy.workflow.step4Tag}</span>
            </div>
            <p className="lp-stage-clause">{copy.workflow.step4Text}</p>
          </div>
        </div>
      </section>

      {/* Section 3: features — Staggered fragment cells */}
      <section id="views" className="lp-features-section">
        <h2 className="lp-reveal">{copy.features.title}</h2>
        <div className="lp-features-grid">
          <article className="lp-feature-cell lp-reveal" style={{ ["--reveal-delay" as string]: "0ms" }}>
            <div className="lp-feature-copy">
              <h3>{copy.features.cardsTitle}</h3>
              <p>{copy.features.cardsDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <strong>Elena Rostova</strong>
                <span className="lp-frag-pill lp-frag-pill--pink">91 / 100</span>
              </div>
              <div className="lp-frag-row">
                <span>7 {copy.demo.yrs} · MSc Computer Science</span>
                <span>{copy.demo.stages.Shortlist}</span>
              </div>
              <div className="lp-frag-row">
                <span>React · TypeScript · Next.js</span>
                <span>{copy.features.pagePreview}</span>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "70ms" }}>
            <div className="lp-feature-copy">
              <h3>{copy.features.tableTitle}</h3>
              <p>{copy.features.tableDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <strong>{copy.features.candidateCol}</strong>
                <strong>{copy.features.scoreCol}</strong>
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
              <h3>{copy.features.kanbanTitle}</h3>
              <p>{copy.features.kanbanDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-cols">
                <div className="lp-frag-box">
                  <strong>{copy.demo.stages.Review} (4)</strong>
                  Marco Bellini · 84
                </div>
                <div className="lp-frag-box">
                  <strong>{copy.demo.stages.Interview} (2)</strong>
                  Elena Rostova · 91
                </div>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "60ms" }}>
            <div className="lp-feature-copy">
              <h3>{copy.features.compareTitle}</h3>
              <p>{copy.features.compareDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-cols">
                <div className="lp-frag-box">
                  <strong>91 · Rostova</strong>
                  7 {copy.demo.yrs} · Design systems
                </div>
                <div className="lp-frag-box">
                  <strong>84 · Bellini</strong>
                  5 {copy.demo.yrs} · Playwright QA
                </div>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell lp-reveal" style={{ ["--reveal-delay" as string]: "130ms" }}>
            <div className="lp-feature-copy">
              <h3>{copy.features.searchTitle}</h3>
              <p>{copy.features.searchDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <span>Postgres row-level security</span>
                <span className="lp-frag-pill">3 {copy.features.matchesLabel}</span>
              </div>
              <div className="lp-frag-row">
                <span>WCAG accessibility audits</span>
                <span className="lp-frag-pill">2 {copy.features.matchesLabel}</span>
              </div>
            </div>
          </article>

          <article className="lp-feature-cell is-flipped lp-reveal" style={{ ["--reveal-delay" as string]: "200ms" }}>
            <div className="lp-feature-copy">
              <h3>{copy.features.exportTitle}</h3>
              <p>{copy.features.exportDesc}</p>
            </div>
            <div className="lp-fragment" data-ui>
              <div className="lp-frag-row">
                <span>{copy.features.exportLabel}</span>
                <span className="lp-frag-pill lp-frag-pill--pink">{copy.features.readyLabel}</span>
              </div>
              <div className="lp-frag-row">
                <span>{copy.features.langsLabel}</span>
                <span>EN · IT · ES · FR · DE</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Section 4: proof — Large marks on tiles */}
      <section className="lp-proof-section" aria-label="Architecture and compliance">
        <div className="lp-proof-grid">
          <div className="lp-proof-head lp-reveal">
            <h2>{copy.proof.title}</h2>
            <p>{copy.proof.subtitle}</p>
          </div>

          {copy.proof.items.map((item, idx) => (
            <div
              key={item.mark}
              className="lp-proof-tile lp-reveal"
              style={{ ["--reveal-delay" as string]: `${60 * (idx + 1)}ms` }}
            >
              <div className="lp-proof-mark">{item.mark}</div>
              <p className="lp-proof-note">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: faq — A band per question */}
      <section id="faq" className="lp-faq-section">
        <div className="lp-faq-banner lp-reveal">
          <h2>{copy.faq.title}</h2>
        </div>

        {copy.faq.items.map((item, idx) => (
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
            <h2>{copy.cta.title}</h2>
            <p>{copy.cta.subtitle}</p>
            <button
              type="button"
              className="lp-btn-dark"
              onClick={() => onOpenAuth("signup")}
            >
              {copy.cta.button}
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
              <h3>{copy.footer.workspace}</h3>
              <ul>
                <li><a href="#demo">{copy.footer.liveDemo}</a></li>
                <li><a href="#workflow">{copy.nav.workflow}</a></li>
                <li><a href="#views">{copy.nav.views}</a></li>
                <li><a href="#faq">{copy.nav.faq}</a></li>
                <li><Link href="/apply">{copy.nav.openPositions}</Link></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>{copy.footer.account}</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenAuth("login")}>{copy.footer.signIn}</button></li>
                <li><button type="button" onClick={() => onOpenAuth("signup")}>{copy.footer.createAccount}</button></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>{copy.footer.compliance}</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenLegalModal?.("privacy")}>{copy.footer.privacy}</button></li>
                <li><button type="button" onClick={() => onOpenLegalModal?.("terms")}>{copy.footer.terms}</button></li>
                <li><button type="button" onClick={() => onOpenLegalModal?.("ai")}>{copy.footer.aiDisclosure}</button></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h3>{copy.footer.legal}</h3>
              <ul>
                <li><button type="button" onClick={() => onOpenLegalModal?.("impressum")}>{copy.footer.impressum}</button></li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-info">
            <p>{copy.footer.tagline}</p>
            <p>{copy.footer.imageryNote}</p>
          </div>
        </div>

        <div className="lp-footer-bottom">
          <span className="lp-footer-copy">© 2026 Candidate Screener</span>
          <button
            type="button"
            className="lp-btn-accent-sm"
            onClick={() => onOpenAuth("login")}
          >
            {copy.nav.signIn}
          </button>
        </div>
      </footer>
    </div>
  );
}
