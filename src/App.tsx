import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, JobProfileRow } from "./lib/supabase";
import { extractPdfText, generateThumbnail, ObjectError } from "./lib/pdfText";
import { exportCandidatesCsv } from "./lib/exportCsv";
import CandidateCards from "./components/CandidateCards";
import CandidateTable from "./components/CandidateTable";
import FilterBar from "./components/FilterBar";
import { CandidateFilters, EMPTY_FILTERS, SortField, SortDir } from "./hooks/useCandidates";

type View = "cards" | "table";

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

interface UploadProgress {
  name: string;
  phase: string;
  index: number;
  total: number;
}

/** Check if we're on a mobile-width viewport */
function isMobileViewport() {
  return typeof window !== "undefined" && window.innerWidth <= 768;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [view, setView] = useState<View>("cards");
  const [sidebarOpen, setSidebarOpen] = useState(() => !isMobileViewport());
  const [jobOpening, setJobOpening] = useState<JobProfileRow | null>(null);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [jobOpenings, setJobOpenings] = useState<JobProfileRow[]>([]);
  const [showNewJobOpeningForm, setShowNewJobOpeningForm] = useState(false);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newJobRequirements, setNewJobRequirements] = useState("");
  const [creatingJob, setCreatingJob] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);
  const [jobListError, setJobListError] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editJobRequirements, setEditJobRequirements] = useState("");
  const [savingJob, setSavingJob] = useState(false);
  const [editJobError, setEditJobError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isScoring, setIsScoring] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);

  // Filter & sort state
  const [filters, setFilters] = useState<CandidateFilters>(EMPTY_FILTERS);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showFilters, setShowFilters] = useState(false);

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

  useEffect(() => {
    let cancelled = false;
    try {
      supabase.auth.getSession().then(({ data }) => {
        if (!cancelled) {
          setSession(data.session);
          setAuthLoading(false);
        }
      });
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!cancelled) setSession(session);
      });
      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    } catch (err: unknown) {
      if (!cancelled) {
        setAuthError(err instanceof Error ? err.message : "Configuration error");
        setAuthLoading(false);
      }
      return () => { cancelled = true; };
    }
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
        });
        if (error) throw error;
        setAuthError("Check your email to confirm your account (or disable email confirmation in Supabase Auth → Settings).");
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication error");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setJobOpening(null);
    setJobOpenings([]);
  }

  const loadJobOpenings = useCallback(async () => {
    if (!session) return;
    setJobListError(null);
    const { data, error } = await supabase.from("job_profiles").select("*").order("created_at", { ascending: false });
    if (error) {
      setJobListError("Could not load job openings. Please try again.");
      return;
    }
    setJobOpenings(data ?? []);
  }, [session]);

  useEffect(() => { loadJobOpenings(); }, [loadJobOpenings]);

  useEffect(() => {
    document.title = jobOpening
      ? `${jobOpening.titulo} — Candidate Screener`
      : "Candidate Screener — AI-Powered Recruitment";
  }, [jobOpening]);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!newJobTitle.trim() || !newJobRequirements.trim()) {
      setJobError("Please fill in title and requirements.");
      return;
    }
    setCreatingJob(true);
    setJobError(null);
    const { data, error } = await supabase.from("job_profiles").insert({
      user_id: session!.user.id,
      titulo: newJobTitle.trim(),
      requisitos: newJobRequirements.trim(),
    }).select().single();
    setCreatingJob(false);
    if (error) { setJobError(error.message); return; }
    setJobOpenings((prev) => [data, ...prev]);
    setJobOpening(data);
    setNewJobTitle("");
    setNewJobRequirements("");
    setShowNewJobOpeningForm(false);
    closeSidebarOnMobile();
  }

  async function handleDeleteJob(v: JobProfileRow) {
    if (!confirm(`Delete job opening "${v.titulo}"?`)) return;
    setDeletingJobId(v.id);
    setJobOpenings((prev) => prev.filter((x) => x.id !== v.id));
    if (jobOpening?.id === v.id) setJobOpening(null);
    const { error } = await supabase.from("job_profiles").delete().eq("id", v.id);
    if (error) {
      setJobOpenings((prev) => [v, ...prev].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
      setJobListError(`Could not delete "${v.titulo}": ${error.message}`);
    }
    setDeletingJobId(null);
  }

  function startEditJob(v: JobProfileRow) {
    setEditingJobId(v.id);
    setEditJobTitle(v.titulo);
    setEditJobRequirements(v.requisitos);
    setEditJobError(null);
    setShowNewJobOpeningForm(false);
  }

  async function handleSaveEditJob(e: React.FormEvent) {
    e.preventDefault();
    if (!editingJobId || !editJobTitle.trim() || !editJobRequirements.trim()) {
      setEditJobError("Please fill in title and requirements.");
      return;
    }
    setSavingJob(true);
    setEditJobError(null);
    const { data, error } = await supabase.from("job_profiles")
      .update({ titulo: editJobTitle.trim(), requisitos: editJobRequirements.trim() })
      .eq("id", editingJobId)
      .select()
      .single();
    setSavingJob(false);
    if (error) { setEditJobError(error.message); return; }
    setJobOpenings((prev) => prev.map((j) => (j.id === editingJobId ? data : j)));
    if (jobOpening?.id === editingJobId) setJobOpening(data);
    setEditingJobId(null);
  }

  async function handleUpload(files: File[]) {
    if (!session) return;
    const pdfs = Array.from(files).filter((f) => f.type === "application/pdf");
    if (pdfs.length === 0) {
      setUploadError("Only PDF files are accepted.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    const userId = session.user.id;

    for (let i = 0; i < pdfs.length; i++) {
      const file = pdfs[i];
      const progress = (phase: string) => setUploadProgress({
        name: file.name,
        phase,
        index: i + 1,
        total: pdfs.length,
      });

      try {
        const fileBuffer = await file.arrayBuffer();
        const uuid = crypto.randomUUID();
        const storagePath = `${userId}/${uuid}.pdf`;
        const thumbPath = `${userId}/${uuid}_thumb.jpg`;

        progress("Extracting text…");
        const text = await extractPdfText(fileBuffer.slice(0));

        progress("Generating thumbnail…");
        const thumb = await generateThumbnail(fileBuffer.slice(0));
        console.log('[upload] Thumbnail result:', thumb ? `Blob ${thumb.size} bytes` : 'null');

        progress("Uploading PDF…");
        const { error: upErr } = await supabase.storage.from("pdfs").upload(storagePath, file, {
          contentType: "application/pdf",
        });
        if (upErr) throw new Error(`Storage: ${upErr.message}`);

        let thumbnailPath: string | null = null;
        if (thumb) {
          const { error: thumbUpErr } = await supabase.storage.from("pdfs").upload(thumbPath, thumb, { contentType: "image/jpeg" });
          if (thumbUpErr) {
            console.error('[upload] Thumbnail upload failed:', thumbUpErr.message);
          } else {
            thumbnailPath = thumbPath;
            console.log('[upload] Thumbnail uploaded to:', thumbPath);
          }
        } else {
          console.warn('[upload] No thumbnail generated — skipping upload');
        }

        progress("Creating record…");
        const { data: doc, error: insErr } = await supabase.from("documents").insert({
          user_id: userId,
          file_name: file.name,
          storage_path: storagePath,
          thumbnail_path: thumbnailPath,
          status: "processing",
        }).select().single();
        if (insErr) throw new Error(`DB insert: ${insErr.message}`);

        progress("Analyzing resume with AI…");
        const { error: fnErr } = await supabase.functions.invoke("classify-document", {
          body: { document_id: doc.id, text },
        });
        if (fnErr) {
          await supabase.from("documents").update({ status: "error", error_message: fnErr.message }).eq("id", doc.id);
          await supabase.storage.from("pdfs").remove([storagePath, thumbPath].filter(Boolean));
          setRefreshKey((k) => k + 1);
          continue;
        }
        // Refresh after each file so the card shows campos immediately
        setRefreshKey((k) => k + 1);
      } catch (err: unknown) {
        let msg: string;
        if (err instanceof ObjectError) {
          msg = err.message;
        } else if (err instanceof Error) {
          msg = err.message;
        } else {
          msg = "Unknown error";
        }
        setUploadError(`Error with "${file.name}": ${msg}`);
      }
    }

    setUploading(false);
    setUploadProgress(null);
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) handleUpload(Array.from(e.target.files));
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files) handleUpload(Array.from(e.dataTransfer.files));
  }

  async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<PromiseSettledResult<T>[]> {
    const results: PromiseSettledResult<T>[] = [];
    for (let i = 0; i < tasks.length; i += concurrency) {
      const batch = tasks.slice(i, i + concurrency).map((t) => t());
      results.push(...(await Promise.allSettled(batch)));
    }
    return results;
  }

  async function handleCalculateScores(force = false) {
    if (!jobOpening || !session) return;
    setScoringError(null);
    setIsScoring(true);

    const { data: docs } = await supabase.from("documents").select("id, file_name, campos")
      .eq("user_id", session.user.id).eq("status", "done");
    const list = docs ?? [];
    const tasks = list.map((doc) => () =>
      supabase.functions.invoke("score-candidate", {
        body: { candidate_id: doc.id, job_profile_id: jobOpening.id, force },
      })
    );

    const settled = await runPool(tasks, 5);
    const failedNames: string[] = [];
    settled.forEach((result, i) => {
      const rejected = result.status === "rejected" || (result.status === "fulfilled" && result.value.error);
      if (rejected) {
        const doc = list[i];
        failedNames.push(doc.campos?.fullName || doc.file_name);
      }
    });

    setIsScoring(false);
    if (failedNames.length > 0) {
      setScoringError(`${failedNames.length} candidate(s) could not be scored: ${failedNames.join(", ")}.`);
    }
    setRefreshKey((k) => k + 1);
  }

  if (authLoading) {
    return (
      <div className="splash">
        <div className="splash-spinner" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-logo">
            <span className="auth-logo-icon"><LogoIcon size={56} /></span>
            <h1>Candidate Screener</h1>
            <p>Upload resumes. Let AI do the screening.</p>
          </div>
          <form className="auth-form" onSubmit={handleAuth} id="auth-form">
            <div className="form-group">
              <label htmlFor="auth-email">Email Address</label>
              <input id="auth-email" type="email" required autoComplete="email" value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" type="password" required
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                value={authPassword} onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••" minLength={6} />
            </div>
            {authError && (
              <p className="auth-error">{authError}</p>
            )}
            <button id="auth-submit" type="submit" className="btn btn-primary btn-full" disabled={authSubmitting}>
              {authSubmitting ? "Processing…" : authMode === 'login' ? "Sign In" : "Sign Up"}
            </button>
          </form>
          <p className="auth-toggle">
            {authMode === 'login' ? "Don't have an account?" : "Already have an account?"}{' '}
            <button id="auth-toggle-mode" className="link-btn"
              onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }}>
              {authMode === 'login' ? "Sign Up" : "Sign In"}
            </button>
          </p>
        </div>
      </div>
    );
  }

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
          <button id="logout-btn" className="btn btn-ghost" onClick={handleLogout}>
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
          <section className="sidebar-section">
            <h2 className="sidebar-title">Upload Resumes</h2>
            <div id="upload-zone"
              className={`upload-zone ${isDragOver ? "upload-zone--drag" : ""} ${uploading ? "upload-zone--uploading" : ""}`}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
            >
              <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" multiple
                style={{ display: "none" }} onChange={handleFileInput} id="file-input" />
              {uploading && uploadProgress ? (
                <div className="upload-progress">
                  <div className="upload-spinner" />
                  <p className="upload-filename">{uploadProgress.name}</p>
                  <p className="upload-phase">{uploadProgress.phase}</p>
                  {uploadProgress.total > 1 && (
                    <p className="upload-count">{uploadProgress.index} / {uploadProgress.total}</p>
                  )}
                </div>
              ) : (
                <div className="upload-idle">
                  <span className="upload-icon">⬆</span>
                  <p>Drop PDFs here</p>
                  <p className="upload-sub">or click to select</p>
                </div>
              )}
            </div>
            {uploadError && <p className="upload-error">{uploadError}</p>}
          </section>

          <section className="sidebar-section">
            <div className="sidebar-section-header">
              <h2 className="sidebar-title">Job Openings</h2>
              <button id="new-opening-btn" className="btn btn-ghost btn-sm"
                onClick={() => setShowNewJobOpeningForm((v) => !v)}>
                {showNewJobOpeningForm ? "✕" : "+ New"}
              </button>
            </div>

            {showNewJobOpeningForm && (
              <form className="new-job-form" onSubmit={handleCreateJob} id="new-job-form">
                <input id="job-title-input" type="text" placeholder="Job title"
                  value={newJobTitle} onChange={(e) => setNewJobTitle(e.target.value)} required />
                <textarea id="job-requirements-input" placeholder="Requirements: minimum experience, skills, education…"
                  value={newJobRequirements} onChange={(e) => setNewJobRequirements(e.target.value)} rows={4}
                  required />
                {jobError && <p className="form-error">{jobError}</p>}
                <button id="create-job-submit" type="submit" className="btn btn-primary btn-full"
                  disabled={creatingJob}>
                  {creatingJob ? "Creating…" : "Create opening"}
                </button>
              </form>
            )}

            {jobListError && <p className="upload-error">{jobListError}</p>}

            {jobOpenings.length === 0 ? (
              <p className="sidebar-empty">No job openings created yet.</p>
            ) : (
              <ul className="job-openings-list" id="job-openings-list">
                {jobOpenings.map((v) => (
                  <li key={v.id}
                    className={`job-item ${jobOpening?.id === v.id ? "job-item--active" : ""}`}>
                    {editingJobId === v.id ? (
                      <form className="job-edit-form" onSubmit={handleSaveEditJob}>
                        <input type="text" value={editJobTitle}
                          onChange={(e) => setEditJobTitle(e.target.value)}
                          placeholder="Job title" required />
                        <textarea value={editJobRequirements}
                          onChange={(e) => setEditJobRequirements(e.target.value)}
                          placeholder="Requirements" rows={3} required />
                        {editJobError && <p className="form-error">{editJobError}</p>}
                        <div className="job-edit-actions">
                          <button type="submit" className="btn btn-primary btn-sm" disabled={savingJob}>
                            {savingJob ? "Saving…" : "Save"}
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm"
                            onClick={() => setEditingJobId(null)}>Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <button className="job-title"
                          onClick={() => { setJobOpening(jobOpening?.id === v.id ? null : v); closeSidebarOnMobile(); }}
                          id={`job-${v.id}`}>
                          {v.titulo}
                        </button>
                        <div className="job-item-actions">
                          <button className="job-edit" onClick={() => startEditJob(v)}
                            title="Edit job opening">
                            ✎
                          </button>
                          <button className="job-delete" onClick={() => handleDeleteJob(v)}
                            title="Delete job opening" disabled={deletingJobId === v.id}>
                            {deletingJobId === v.id ? "…" : "✕"}
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <main className="app-main">
          <div className="controls-bar">
            <div className="view-toggle" role="group" aria-label="View">
              <button id="view-cards"
                className={`toggle-btn ${view === 'cards' ? 'toggle-btn--active' : ''}`}
                onClick={() => setView('cards')}>Cards</button>
              <button id="view-table"
                className={`toggle-btn ${view === 'table' ? 'toggle-btn--active' : ''}`}
                onClick={() => setView('table')}>Table</button>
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
              onClick={() => {
                // We need the sorted/filtered candidates from the hook.
                // Since App doesn't directly have them, we trigger via a ref callback.
                // For simplicity, we'll fetch and export here.
                (async () => {
                  const { data: docs } = await supabase.from("documents")
                    .select("id, file_name, campos, stage, seleccionado")
                    .eq("user_id", session.user.id)
                    .order("created_at", { ascending: false });
                  const mapped = (docs ?? []).map((r: Record<string, unknown>) => ({
                    ...r,
                    selected: !!r.seleccionado,
                    stage: r.stage || "new",
                  })) as import("./lib/supabase").DocumentRow[];

                  let scoreMap: Record<string, import("./lib/supabase").CandidateScoreRow> = {};
                  if (jobOpening) {
                    const { data: scoreData } = await supabase.from("candidate_scores")
                      .select("*")
                      .eq("job_profile_id", jobOpening.id);
                    (scoreData ?? []).forEach((s: Record<string, unknown>) => {
                      scoreMap[s.candidate_id as string] = {
                        id: s.id as string,
                        user_id: s.user_id as string,
                        candidate_id: s.candidate_id as string,
                        job_profile_id: s.job_profile_id as string,
                        score: s.puntaje as number | null,
                        strengths: s.fortalezas as string | null,
                        flags: s.alertas as string | null,
                        reasoning: s.justificacion as string | null,
                        status: s.status as 'done',
                        error_message: s.error_message as string | null,
                        created_at: s.created_at as string,
                      };
                    });
                  }
                  exportCandidatesCsv(mapped, scoreMap, jobOpening?.titulo ?? null);
                })();
              }}
              title="Download CSV of current candidates"
            >
              ⬇ Export CSV
            </button>

            {jobOpening && (
              <div className="score-action">
                <button id="calculate-scores-btn" className="btn btn-primary"
                  onClick={() => handleCalculateScores(false)} disabled={isScoring}>
                  {isScoring ? "Scoring…" : `Score for: ${jobOpening.titulo}`}
                </button>
                <button id="rescore-btn" className="btn btn-outline"
                  onClick={() => handleCalculateScores(true)} disabled={isScoring}
                  title="Force re-score all candidates against current requirements">
                  {isScoring ? "Re-scoring…" : "↻ Re-score all"}
                </button>
                {scoringError && <p className="score-error">{scoringError}</p>}
              </div>
            )}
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
              <CandidateCards userId={session.user.id} refreshKey={refreshKey} jobOpening={jobOpening}
                selectedOnly={selectedOnly} onDelete={() => setRefreshKey((k) => k + 1)}
                filters={filters} sortField={sortField} sortDir={sortDir} />
            ) : (
              <CandidateTable userId={session.user.id} refreshKey={refreshKey} jobOpening={jobOpening}
                selectedOnly={selectedOnly} onDelete={() => setRefreshKey((k) => k + 1)}
                filters={filters} sortField={sortField} sortDir={sortDir} onSort={handleSort} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
