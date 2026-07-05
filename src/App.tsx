import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./hooks/useAuth";
import { useJobOpenings } from "./hooks/useJobOpenings";
import { useUpload } from "./hooks/useUpload";
import { useScoring } from "./hooks/useScoring";
import { useCandidates, CandidateFilters, EMPTY_FILTERS, SortField, SortDir } from "./hooks/useCandidates";
import { useBatchSelection } from "./hooks/useBatchSelection";
import { useRealtimeSync } from "./hooks/useRealtimeSync";
import { exportCandidatesCsv } from "./lib/exportCsv";
import AuthScreen from "./components/AuthScreen";
import Sidebar from "./components/Sidebar";
import CandidateCards from "./components/CandidateCards";
import CandidateTable from "./components/CandidateTable";
import FilterBar from "./components/FilterBar";
import KanbanBoard from "./components/KanbanBoard";

type View = "cards" | "table" | "kanban";

function LogoIcon({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="56" height="56" rx="14" fill="url(#logo-grad)" />
      <text x="50%" y="54%" dominantBaseline="middle" textAnchor="middle"
        fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="22" fill="#fff"
        letterSpacing="-0.5">CS</text>
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818cf8" />
          <stop offset="1" stopColor="#6366f1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** Check if we're on a mobile-width viewport */
function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 768;
}

export default function App() {
  // ── Auth ──
  const auth = useAuth();
  const { session, authLoading, handleLogout } = auth;

  // ── View & layout ──
  const [view, setView] = useState<View>("cards");
  const [sidebarOpen, setSidebarOpen] = useState(() => !isMobileViewport());
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // ── Filters & sort ──
  const [filters, setFilters] = useState<CandidateFilters>(EMPTY_FILTERS);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showFilters, setShowFilters] = useState(false);

  // ── Job Openings ──
  const jobs = useJobOpenings(session);
  const { jobOpening, loadJobOpenings } = jobs;

  useEffect(() => { loadJobOpenings(); }, [loadJobOpenings]);

  // ── Realtime refresh ──
  const triggerRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);
  useRealtimeSync(session?.user.id ?? null, triggerRefresh);

  // ── Candidates (single instance shared by all views) ──
  const candidates = useCandidates(
    session?.user.id ?? "",
    refreshKey,
    jobOpening,
    selectedOnly,
    triggerRefresh,
    filters,
    sortField,
    sortDir
  );

  // ── Upload ──
  const upload = useUpload(
    session,
    jobOpening,
    candidates.sortedCandidates.map((c) => c.file_name),
    triggerRefresh
  );

  // ── Scoring ──
  const scoring = useScoring(session, jobOpening, triggerRefresh);

  // ── Batch selection (single instance shared by all views) ──
  const batch = useBatchSelection();

  // ── CSV export ──
  const [exportingCsv, setExportingCsv] = useState(false);

  function handleExportCsv() {
    try {
      setExportingCsv(true);
      exportCandidatesCsv(candidates.sortedCandidates, candidates.scores, jobOpening?.titulo ?? null);
    } catch (err) {
      console.error("CSV export failed:", err);
    } finally {
      setExportingCsv(false);
    }
  }

  // ── Page title ──
  useEffect(() => {
    document.title = jobOpening
      ? `${jobOpening.titulo} — Candidate Screener`
      : "Candidate Screener — AI-Powered Recruitment";
  }, [jobOpening]);

  /** Close the sidebar if on mobile */
  function closeSidebarOnMobile() {
    if (isMobileViewport()) setSidebarOpen(false);
  }

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  }

  function onLogout() {
    handleLogout();
    jobs.resetJobs();
  }

  // ── Loading splash ──
  if (authLoading) {
    return (
      <div className="splash">
        <div className="splash-spinner" />
      </div>
    );
  }

  // ── Auth screen ──
  if (!session) {
    return <AuthScreen {...auth} LogoIcon={LogoIcon} />;
  }

  // ── Main app layout ──
  return (
    <div className="app-layout">
      <header className="app-header">
        <div className="header-brand">
          <button
            id="sidebar-toggle"
            className="btn-sidebar-toggle"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
          >
            <span className={`hamburger ${sidebarOpen ? '' : 'hamburger--closed'}`}>
              <span /><span /><span />
            </span>
          </button>
          <span className="header-icon"><LogoIcon size={28} /></span>
          <span className="header-title">Candidate Screener</span>
        </div>
        <div className="header-actions">
          <div className="header-user-badge">
            <span className="header-avatar">{session.user.email?.charAt(0) ?? '?'}</span>
            <span className="header-user">{session.user.email}</span>
          </div>
          <button id="logout-btn" className="btn btn-ghost" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </header>

      <div className="app-body">
        {/* Backdrop for mobile sidebar drawer */}
        <div
          className={`sidebar-backdrop ${sidebarOpen ? '' : 'sidebar-backdrop--hidden'}`}
          onClick={() => setSidebarOpen(false)}
        />
        <aside className={`app-sidebar ${sidebarOpen ? '' : 'app-sidebar--collapsed'}`}>
          <Sidebar
            {...upload}
            {...jobs}
            closeSidebarOnMobile={closeSidebarOnMobile}
          />
        </aside>

        <main className="app-main">
          {jobOpening ? (
            <>
              <div className="controls-bar">
                <div className="view-toggle" role="group" aria-label="View">
                  <button id="view-cards"
                    className={`toggle-btn ${view === 'cards' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('cards')}>Cards</button>
                  <button id="view-table"
                    className={`toggle-btn ${view === 'table' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('table')}>Table</button>
                  <button id="view-kanban"
                    className={`toggle-btn ${view === 'kanban' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('kanban')}>Kanban</button>
                </div>

                <button id="selected-only-btn"
                  className={`btn ${selectedOnly ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => setSelectedOnly((v) => !v)}>
                  {selectedOnly ? "★ Selected only" : "☆ All candidates"}
                </button>

                <button
                  className={`btn ${showFilters ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => setShowFilters((v) => !v)}
                  title="Toggle filters"
                >
                  {showFilters ? "▼ Filters" : "▶ Filters"}
                </button>

                <button
                  id="export-csv-btn"
                  className="btn btn-ghost"
                  onClick={handleExportCsv}
                  disabled={exportingCsv}
                  title="Download CSV of current candidates"
                >
                  {exportingCsv ? "Exporting…" : "⬇ Export CSV"}
                </button>

                <div className="score-action">
                  <button id="calculate-scores-btn" className="btn btn-primary"
                    onClick={() => scoring.handleCalculateScores(false)} disabled={scoring.isScoring}>
                    {scoring.isScoring ? "Scoring…" : `Score for: ${jobOpening.titulo}`}
                  </button>
                  <button id="rescore-btn" className="btn btn-outline"
                    onClick={() => scoring.handleCalculateScores(true)} disabled={scoring.isScoring}
                    title="Force re-score all candidates against current requirements">
                    {scoring.isScoring ? "Re-scoring…" : "↻ Re-score all"}
                  </button>
                  {scoring.scoringError && <p className="score-error">{scoring.scoringError}</p>}
                </div>
              </div>

              {showFilters && (
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  showScoreFilter={!!jobOpening}
                />
              )}

              <div className="candidates-area">
                {view === "cards" ? (
                  <CandidateCards
                    candidates={candidates}
                    batch={batch}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                  />
                ) : view === "table" ? (
                  <CandidateTable
                    candidates={candidates}
                    batch={batch}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                    sortField={sortField}
                    sortDir={sortDir}
                    onSort={handleSort}
                  />
                ) : (
                  <KanbanBoard
                    candidates={candidates}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="empty-state" style={{ marginTop: "4rem" }}>
              <span className="empty-state-icon">💼</span>
              <span className="empty-state-title">No Job Opening Selected</span>
              <span className="empty-state-sub">
                Select a job opening from the sidebar or create a new one to start managing applicants.
              </span>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
