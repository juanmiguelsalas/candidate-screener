import { useCallback, useEffect, useId, useState, useMemo } from "react";
import { useAuth } from "./hooks/useAuth";
import { useJobOpenings } from "./hooks/useJobOpenings";
import { useUpload } from "./hooks/useUpload";
import { useScoring } from "./hooks/useScoring";
import { useCandidates, CandidateFilters, EMPTY_FILTERS, SortField, SortDir } from "./hooks/useCandidates";
import { useBatchSelection } from "./hooks/useBatchSelection";
import { useRealtimeSync } from "./hooks/useRealtimeSync";
import { useSemanticSearch } from "./hooks/useSemanticSearch";
import { exportCandidatesCsv } from "./lib/exportCsv";
import AuthScreen from "./components/AuthScreen";
import Sidebar from "./components/Sidebar";
import CandidateCards from "./components/CandidateCards";
import CandidateTable from "./components/CandidateTable";
import FilterBar from "./components/FilterBar";
import KanbanBoard from "./components/KanbanBoard";
import AnalyticsView from "./components/AnalyticsView";
import CompareModal from "./components/CompareModal";
import RediscoverModal from "./components/RediscoverModal";
import ConfirmModal from "./components/ConfirmModal";
import UserManagementModal from "./components/UserManagementModal";
import ProfileModal from "./components/ProfileModal";
import CookieBanner from "./components/CookieBanner";
import LegalModal, { LegalTab } from "./components/LegalModal";
import LandingPage from "./components/LandingPage";
import LogoMark from "./components/LogoMark";
import { useLanguage } from "./context/LanguageContext";

type View = "cards" | "table" | "kanban" | "analytics";

function LogoIcon({ size = 56 }: { size?: number }) {
  return <LogoMark variant="notched-cs" size={size} />;
}

/** Check if we're on a mobile/tablet-width viewport */
function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 1024;
}

export default function App() {
  const { t, language, setLanguage } = useLanguage();
  // ── Auth ──
  const auth = useAuth();
  const { session, authLoading, handleLogout, userRole } = auth;
  const [showUserModal, setShowUserModal] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // ── View & layout ──
  const [view, setView] = useState<View>("cards");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [blindScreening, setBlindScreening] = useState(false);

  useEffect(() => {
    setSidebarOpen(!isMobileViewport());
    setBlindScreening(localStorage.getItem("blindScreening") === "true");
  }, []);

  useEffect(() => {
    if (!showAuthModal) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAuthModal(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showAuthModal]);

  const toggleBlindScreening = useCallback(() => {
    setBlindScreening((prev) => {
      const next = !prev;
      localStorage.setItem("blindScreening", String(next));
      return next;
    });
  }, []);

  // Sync sidebar open state with viewport resize crossings
  useEffect(() => {
    let wasMobile = isMobileViewport();
    function handleResize() {
      const isMobile = isMobileViewport();
      if (isMobile !== wasMobile) {
        setSidebarOpen(!isMobile);
        wasMobile = isMobile;
      }
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);



  // ── Filters & sort ──
  const [filters, setFilters] = useState<CandidateFilters>(EMPTY_FILTERS);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showFilters, setShowFilters] = useState(false);
  const [showRediscoverModal, setShowRediscoverModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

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

  // ── AI Semantic Search ──
  const semantic = useSemanticSearch();

  // Reset semantic search when job opening changes
  useEffect(() => {
    semantic.clearSemanticSearch();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobOpening?.id, semantic.clearSemanticSearch]);


  const candidatesProp = useMemo(() => {
    if (!semantic.semanticResults) return candidates;

    // Keep candidates that are either not yet evaluated or have a relevance > 0
    // (explicit relevance 0 is hidden). Unrated candidates are sorted to the bottom.
    const filtered = candidates.sortedCandidates
      .filter((c) => {
        const result = semantic.semanticResults?.[c.id];
        return result === undefined || result.relevance > 0;
      })
      .sort((a, b) => {
        const ra = semantic.semanticResults?.[a.id]?.relevance ?? -1;
        const rb = semantic.semanticResults?.[b.id]?.relevance ?? -1;
        return rb - ra;
      });

    return {
      ...candidates,
      sortedCandidates: filtered,
    };
  }, [candidates, semantic.semanticResults]);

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

  // ── Modals and Detail overlays ──
  const [compareCandidateIds, setCompareCandidateIds] = useState<string[] | null>(null);

  const handleOpenCompare = useCallback(() => {
    setCompareCandidateIds(Array.from(batch.checkedIds));
  }, [batch.checkedIds]);

  const handleBatchScore = useCallback((force: boolean) => {
    scoring.handleCalculateScores(force, Array.from(batch.checkedIds));
  }, [scoring, batch.checkedIds]);


  // ── CSV export ──
  const [exportingCsv, setExportingCsv] = useState(false);

  // M-2 fix: make async so the 'Exporting...' state flush renders before the synchronous CSV generation
  async function handleExportCsv() {
    try {
      setExportingCsv(true);
      await new Promise((resolve) => setTimeout(resolve, 50));
      exportCandidatesCsv(candidates.sortedCandidates, candidates.scores, jobOpening?.titulo ?? null, blindScreening);
    } catch (err) {
      console.error("CSV export failed:", err);
    } finally {
      setExportingCsv(false);
    }
  }

  // ── Page title ──
  useEffect(() => {
    document.title = jobOpening
      ? `${jobOpening.titulo} — ${t("appName")}`
      : `${t("appName")} — ${t("appTagline")}`;
  }, [jobOpening, t]);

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

  // ── Landing & Auth screen ──
  if (!session) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => {
            if (mode) {
              auth.setAuthMode(mode);
            }
            auth.setAuthError(null);
            setShowAuthModal(true);
          }}
          onOpenLegalModal={(tab) => setLegalModalTab(tab ?? "privacy")}
        />
        {showAuthModal && (
          <div
            className="lp-auth-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Sign in"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowAuthModal(false);
              }
            }}
          >
            <div className="lp-auth-dialog">
              <button
                type="button"
                className="lp-auth-close"
                aria-label="Close sign in dialog"
                onClick={() => setShowAuthModal(false)}
              >
                ×
              </button>
              <AuthScreen
                {...auth}
                LogoIcon={LogoIcon}
                onOpenLegalModal={(tab) => setLegalModalTab(tab ?? "privacy")}
              />
            </div>
          </div>
        )}
        {legalModalTab && (
          <LegalModal
            initialTab={legalModalTab}
            onClose={() => setLegalModalTab(null)}
          />
        )}
      </>
    );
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
            aria-label={sidebarOpen ? t("hideSidebar") : t("showSidebar")}
            title={sidebarOpen ? t("hideSidebar") : t("showSidebar")}
          >
            <span className={`hamburger ${sidebarOpen ? 'hamburger--open' : ''}`}>
              <span /><span /><span />
            </span>
          </button>
          <span className="header-icon"><LogoIcon size={28} /></span>
          <span className="header-title">{t("appName")}</span>
        </div>
        <div className="header-actions">
          <button
            type="button"
            id="profile-btn-header"
            className="header-user-badge btn btn-ghost"
            onClick={() => setShowProfileModal(true)}
            title={t("profileTitle")}
          >
            <span className="header-avatar">{session.user.email?.charAt(0) ?? '?'}</span>
            <span className="header-user">{session.user.email}</span>
          </button>
          <button 
            type="button"
            id="lang-toggle-btn" 
            className="btn btn-ghost" 
            onClick={() => setLanguage(language === "en" ? "it" : "en")}
            title={language === "en" ? "Passa in Italiano" : "Switch to English"}
            style={{ fontWeight: "600", fontSize: "0.85rem" }}
          >
            {language === "en" ? "🇮🇹 IT" : "🇬🇧 EN"}
          </button>
          {userRole === "admin" && (
            <button type="button" id="manage-users-btn-header" className="btn btn-ghost" onClick={() => setShowUserModal(true)} title={t("adminSectionTitle")}>
              🛡️ <span className="header-btn-text">{t("adminSectionBtn")}</span>
            </button>
          )}
          <button type="button" id="logout-btn" className="btn btn-ghost" onClick={onLogout} title={t("signOutBtnText")}>
            🚪 <span className="header-btn-text">{t("signOutBtnText")}</span>
          </button>
        </div>
      </header>

      <div className="app-body">
        {/* Backdrop for mobile sidebar drawer */}
        <div
          className={`sidebar-backdrop ${sidebarOpen ? '' : 'sidebar-backdrop--hidden'}`}
          role="button"
          tabIndex={sidebarOpen ? 0 : -1}
          aria-label={t("hideSidebar")}
          onClick={() => setSidebarOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
              e.preventDefault();
              setSidebarOpen(false);
            }
          }}
        />
        <aside className={`app-sidebar ${sidebarOpen ? '' : 'app-sidebar--collapsed'}`}>
          <Sidebar
            {...upload}
            {...jobs}
            handleDeleteJob={jobs.requestDeleteJob}
            closeSidebarOnMobile={closeSidebarOnMobile}
            userRole={userRole}
            currentUserId={session?.user.id ?? ""}
            onManageUsersClick={() => { setShowUserModal(true); closeSidebarOnMobile(); }}
            includeTravelData={upload.includeTravelData}
            setIncludeTravelData={upload.setIncludeTravelData}
            onOpenLegalModal={(tab) => setLegalModalTab(tab ?? "privacy")}
          />
        </aside>

        <main className="app-main">
          {jobOpening ? (
            <>
              <div className="controls-bar">
                <div className="view-toggle" role="group" aria-label="View">
                  <button id="view-cards"
                    className={`toggle-btn ${view === 'cards' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('cards')}>{t("cards")}</button>
                  <button id="view-table"
                    className={`toggle-btn ${view === 'table' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('table')}>{t("table")}</button>
                  <button id="view-kanban"
                    className={`toggle-btn ${view === 'kanban' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('kanban')}>{t("kanban")}</button>
                  <button id="view-analytics"
                    className={`toggle-btn ${view === 'analytics' ? 'toggle-btn--active' : ''}`}
                    onClick={() => setView('analytics')}>{t("analyticsTab")}</button>
                </div>

                <button id="selected-only-btn"
                  className={`btn ${selectedOnly ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => setSelectedOnly((v) => !v)}>
                  {selectedOnly ? t("selectedOnly") : t("allCandidates")}
                </button>

                <button
                  className={`btn ${showFilters ? "btn-accent" : "btn-ghost"}`}
                  onClick={() => setShowFilters((v) => !v)}
                  title={t("filtersBtn")}
                >
                  {showFilters ? `▼ ${t("filtersBtn")}` : `▶ ${t("filtersBtn")}`}
                </button>

                <button
                  id="blind-screening-btn"
                  className={`btn ${blindScreening ? "btn-accent" : "btn-ghost"}`}
                  onClick={toggleBlindScreening}
                  title={t("toggleBlindModeTitle")}
                >
                  {blindScreening ? t("blindOn") : t("blindOff")}
                </button>

                <button
                  id="export-csv-btn"
                  className="btn btn-ghost"
                  onClick={handleExportCsv}
                  disabled={exportingCsv}
                  title={t("downloadCsvTitle")}
                >
                  {exportingCsv ? t("exporting") : t("exportCsv")}
                </button>

                <div className="sort-control">
                  <span className="sort-label">{t("sortBy")}</span>
                  <select
                    id="sort-field-select"
                    className="sort-select"
                    value={sortField}
                    onChange={(e) => setSortField(e.target.value as SortField)}
                    title={t("chooseSortingCriteria")}
                    aria-label={t("chooseSortingCriteria")}
                  >
                    <option value="date">{t("uploadDate")}</option>
                    {jobOpening && <option value="score">{t("aiFitScore")}</option>}
                    <option value="name">{t("alphabeticalName")}</option>
                    <option value="experience">{t("experience")}</option>
                    <option value="education">{t("education")}</option>
                    <option value="stage">{t("pipelineStage")}</option>
                    <option value="updated">{t("recentlyModified")}</option>
                    <option value="notes">{t("commentsCount")}</option>
                  </select>
                  <button
                    id="sort-dir-btn"
                    className="sort-dir-btn"
                    onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                    title={sortDir === "asc" ? t("sortAscending") : t("sortDescending")}
                    aria-label={sortDir === "asc" ? t("sortAscending") : t("sortDescending")}
                  >
                    {sortDir === "asc" ? "▲" : "▼"}
                  </button>
                </div>

                <div className="score-action">
                  <button id="calculate-scores-btn" className="btn btn-primary"
                    onClick={() => scoring.handleCalculateScores(false)} disabled={scoring.isScoring}>
                    {scoring.isScoring ? t("scoringProgress") : `${t("scoreFor")} ${jobOpening.titulo}`}
                  </button>
                  <button id="rescore-btn" className="btn btn-outline"
                    onClick={() => scoring.handleCalculateScores(true)} disabled={scoring.isScoring}
                    title={t("forceReScoreTitle")}>
                    {scoring.isScoring ? t("reScoringProgress") : t("reScoreAll")}
                  </button>
                  <button id="rediscover-btn" className="btn btn-outline"
                    onClick={() => setShowRediscoverModal(true)}
                    title="Find compatible candidates from other job openings">
                    Silver Medalists
                  </button>
                  {scoring.scoringError && <p className="score-error">{scoring.scoringError}</p>}
                </div>
              </div>

              {showFilters && (
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  showScoreFilter={!!jobOpening}
                  semanticQuery={semantic.semanticQuery}
                  isSearchingSemantic={semantic.isSearching}
                  semanticError={semantic.searchError}
                  onSemanticSearch={(q) => semantic.handleSemanticSearch(q, candidates.sortedCandidates)}
                  onClearSemanticSearch={semantic.clearSemanticSearch}
                />
              )}

              <div className="candidates-area">
                {candidates.deleteError && (
                  <p className="upload-error" role="alert" style={{ margin: "0 auto 1rem", maxWidth: "600px" }}>
                    {candidates.deleteError}{" "}
                    <button
                      type="button"
                      className="link-btn"
                      onClick={candidates.clearDeleteError}
                      aria-label="Dismiss error"
                    >
                      ✕
                    </button>
                  </p>
                )}
                {candidates.candidatesError ? (
                  <p className="upload-error" style={{ margin: "2rem auto", maxWidth: "600px" }}>
                    {t("failedLoadCandidates")} {candidates.candidatesError}
                  </p>
                ) : view === "cards" ? (
                  <CandidateCards
                    candidates={candidatesProp}
                    batch={batch}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                    blindScreening={blindScreening}
                    onCompare={handleOpenCompare}
                    semanticResults={semantic.semanticResults}
                    onScore={handleBatchScore}
                  />
                ) : view === "table" ? (
                  <CandidateTable
                    candidates={candidatesProp}
                    batch={batch}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                    sortField={sortField}
                    sortDir={sortDir}
                    onSort={handleSort}
                    blindScreening={blindScreening}
                    onCompare={handleOpenCompare}
                    semanticResults={semantic.semanticResults}
                    onScore={handleBatchScore}
                  />
                ) : view === "kanban" ? (
                  <KanbanBoard
                    candidates={candidatesProp}
                    jobOpening={jobOpening}
                    selectedOnly={selectedOnly}
                    blindScreening={blindScreening}
                  />
                ) : (
                  <AnalyticsView
                    candidates={candidates.sortedCandidates}
                    scores={candidates.scores}
                    jobOpening={jobOpening}
                  />
                )}
              </div>

              {compareCandidateIds && (
                <CompareModal
                  candidateIds={compareCandidateIds}
                  candidates={candidates.sortedCandidates}
                  scores={candidates.scores}
                  photos={candidates.photos}
                  blindScreening={blindScreening}
                  onClose={() => setCompareCandidateIds(null)}
                  onStageChange={candidates.updateStage}
                />
              )}

              {showRediscoverModal && jobOpening && (
                <RediscoverModal
                  jobProfileId={jobOpening.id}
                  jobTitle={jobOpening.titulo}
                  onClose={() => setShowRediscoverModal(false)}
                  onImported={triggerRefresh}
                />
              )}

            </>
          ) : (
            <div className="empty-state" style={{ marginTop: "4rem" }}>
              <span className="empty-state-icon">💼</span>
              <span className="empty-state-title">{t("noJobSelectedTitle")}</span>
              <span className="empty-state-sub">
                {t("noJobSelectedSub")}
              </span>
            </div>
          )}

          {showProfileModal && (
            <ProfileModal
              onClose={() => setShowProfileModal(false)}
            />
          )}

          {userRole === "admin" && showUserModal && (
            <UserManagementModal
              session={session}
              onClose={() => setShowUserModal(false)}
            />
          )}

          {/* Job opening delete confirmation modal */}
          {jobs.pendingDeleteJob && (
            <ConfirmModal
              title={t("deleteJobTitle")}
              message={t("deleteJobConfirm", { title: jobs.pendingDeleteJob.titulo })}
              confirmLabel={t("deleteAction")}
              cancelLabel={t("cancel")}
              danger
              onConfirm={() => {
                if (jobs.pendingDeleteJob) {
                  jobs.handleDeleteJob(jobs.pendingDeleteJob);
                }
              }}
              onCancel={jobs.cancelDeleteJob}
            />
          )}

          {/* Single candidate delete confirmation modal */}
          {candidates.pendingRemoveCandidate && (
            <ConfirmModal
              title={t("deleteCandidateTitle")}
              message={t("deleteCandidateConfirm", {
                name: candidates.pendingRemoveCandidate.campos?.fullName
                  || candidates.pendingRemoveCandidate.file_name
              })}
              confirmLabel={t("deleteAction")}
              cancelLabel={t("cancel")}
              danger
              onConfirm={() => {
                if (candidates.pendingRemoveCandidate) {
                  candidates.remove(candidates.pendingRemoveCandidate);
                }
              }}
              onCancel={candidates.cancelRemove}
            />
          )}

          <CookieBanner onOpenPrivacy={() => setLegalModalTab("privacy")} />

          {legalModalTab && (
            <LegalModal
              initialTab={legalModalTab}
              onClose={() => setLegalModalTab(null)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
