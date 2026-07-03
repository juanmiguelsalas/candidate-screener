import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, JobProfileRow } from "./lib/supabase";
import { extractPdfText, generateThumbnail } from "./lib/pdfText";
import CandidateCards from "./components/CandidateCards";
import CandidateTable from "./components/CandidateTable";

// ─── Types ────────────────────────────────────────────────────────────────────

type View = "cards" | "table";

interface UploadProgress {
  name: string;
  phase: string;
  index: number;
  total: number;
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  // Auth
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // UI state
  const [view, setView] = useState<View>("cards");
  const [vacante, setVacante] = useState<JobProfileRow | null>(null);
  const [soloSeleccionados, setSoloSeleccionados] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Vacantes
  const [vacantes, setVacantes] = useState<JobProfileRow[]>([]);
  const [showNewVacante, setShowNewVacante] = useState(false);
  const [newVacanteTitulo, setNewVacanteTitulo] = useState("");
  const [newVacanteRequisitos, setNewVacanteRequisitos] = useState("");
  const [creandoVacante, setCreandoVacante] = useState(false);
  const [vacanteError, setVacanteError] = useState<string | null>(null);
  const [vacanteListError, setVacanteListError] = useState<string | null>(null);
  const [deletingVacanteId, setDeletingVacanteId] = useState<string | null>(null);

  // Upload
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Scoring
  const [isScoring, setIsScoring] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);

// ── Auth ────────────────────────────────────────────────────────────────────
useEffect(() => {
  let cancelled = false;
  setAuthLoading(false);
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
      setAuthError(err instanceof Error ? err.message : "Error de configuración");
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
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
      } else {
      const { error } = await supabase.auth.signUp({
        email: authEmail,
        password: authPassword,
        options: {
          emailRedirectTo:
            typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
        if (error) throw error;
        setAuthError("Revisa tu correo para confirmar la cuenta (o desactiva la confirmación en Supabase Auth → Settings).");
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Error de autenticación");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setVacante(null);
    setVacantes([]);
  }

  // ── Vacantes ────────────────────────────────────────────────────────────────
  const cargarVacantes = useCallback(async () => {
    if (!session) return;
    setVacanteListError(null);
    const { data, error } = await supabase
      .from("job_profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      setVacanteListError("No se pudieron cargar las vacantes. Intenta de nuevo.");
      return;
    }
    setVacantes(data ?? []);
  }, [session]);

  useEffect(() => { cargarVacantes(); }, [cargarVacantes]);

  // Dynamic page title
  useEffect(() => {
    document.title = vacante
      ? `${vacante.titulo} — Screener de Candidatos`
      : "Screener de Candidatos — IA para Reclutamiento";
  }, [vacante]);

  async function handleCrearVacante(e: React.FormEvent) {
    e.preventDefault();
    if (!newVacanteTitulo.trim() || !newVacanteRequisitos.trim()) {
      setVacanteError("Completa título y requisitos.");
      return;
    }
    setCreandoVacante(true);
    setVacanteError(null);
    const { data, error } = await supabase
      .from("job_profiles")
      .insert({
        user_id: session!.user.id,
        titulo: newVacanteTitulo.trim(),
        requisitos: newVacanteRequisitos.trim(),
      })
      .select()
      .single();
    setCreandoVacante(false);
    if (error) { setVacanteError(error.message); return; }
    setVacantes((prev) => [data, ...prev]);
    setVacante(data);
    setNewVacanteTitulo("");
    setNewVacanteRequisitos("");
    setShowNewVacante(false);
  }

  async function handleEliminarVacante(v: JobProfileRow) {
    if (!confirm(`¿Eliminar la vacante "${v.titulo}"?`)) return;
    setDeletingVacanteId(v.id);
    // Optimistic removal
    setVacantes((prev) => prev.filter((x) => x.id !== v.id));
    if (vacante?.id === v.id) setVacante(null);
    const { error } = await supabase.from("job_profiles").delete().eq("id", v.id);
    if (error) {
      // Revert on failure
      setVacantes((prev) => [v, ...prev].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
      setVacanteListError(`No se pudo eliminar "${v.titulo}": ${error.message}`);
    }
    setDeletingVacanteId(null);
  }

  // ── Upload ──────────────────────────────────────────────────────────────────
  async function handleUpload(files: File[]) {
    if (!session) return;
    const pdfs = Array.from(files).filter((f) => f.type === "application/pdf");
    if (pdfs.length === 0) {
      setUploadError("Solo se aceptan archivos PDF.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    const userId = session.user.id;


  for (let i = 0; i < pdfs.length; i++) {
    const file = pdfs[i];
    const progress = (phase: string) =>
      setUploadProgress({ name: file.name, phase, index: i + 1, total: pdfs.length });

    try {
      // Read file once — reuse the buffer for text extraction and thumbnail
      const fileBuffer = await file.arrayBuffer();

      const uuid = crypto.randomUUID();
      const storagePath = `${userId}/${uuid}.pdf`;
      const thumbPath = `${userId}/${uuid}_thumb.jpg`;

      progress("Extrayendo texto…");
      const text = await extractPdfText(fileBuffer);

      progress("Generando miniatura…");
      const thumb = await generateThumbnail(fileBuffer);

        progress("Subiendo PDF…");
        const { error: upErr } = await supabase.storage
          .from("pdfs")
          .upload(storagePath, file, { contentType: "application/pdf" });
        if (upErr) throw new Error(`Storage: ${upErr.message}`);

        let thumbnailPath: string | null = null;
        if (thumb) {
          await supabase.storage
            .from("pdfs")
            .upload(thumbPath, thumb, { contentType: "image/jpeg" });
          thumbnailPath = thumbPath;
        }

        progress("Creando registro…");
        const { data: doc, error: insErr } = await supabase
          .from("documents")
          .insert({
            user_id: userId,
            file_name: file.name,
            storage_path: storagePath,
            thumbnail_path: thumbnailPath,
            status: "processing",
          })
          .select()
          .single();
        if (insErr) throw new Error(`DB insert: ${insErr.message}`);

        progress("Analizando CV con IA…");
        const { error: fnErr } = await supabase.functions.invoke("classify-document", {
          body: { document_id: doc.id, text },
        });
      if (fnErr) {
        // Mark as error and clean up storage so we don't leave orphaned files
        await supabase
          .from("documents")
          .update({ status: "error", error_message: fnErr.message })
          .eq("id", doc.id);
        await supabase.storage.from("pdfs").remove([storagePath, thumbPath].filter(Boolean));
      }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Error desconocido";
        setUploadError(`Error con "${file.name}": ${msg}`);
      }
    }

    setUploading(false);
    setUploadProgress(null);
    setRefreshKey((k) => k + 1);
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

  // ── Scoring ─────────────────────────────────────────────────────────────────

  /** Runs `tasks` with at most `concurrency` in-flight at once. */
  async function runPool<T>(
    tasks: Array<() => Promise<T>>,
    concurrency: number
  ): Promise<PromiseSettledResult<T>[]> {
    const results: PromiseSettledResult<T>[] = [];
    for (let i = 0; i < tasks.length; i += concurrency) {
      const batch = tasks.slice(i, i + concurrency).map((t) => t());
      results.push(...(await Promise.allSettled(batch)));
    }
    return results;
  }

  async function handleCalcularPuntajes() {
    if (!vacante || !session) return;
    setScoringError(null);
    setIsScoring(true);

    const { data: docs } = await supabase
      .from("documents")
      .select("id, file_name, campos")
      .eq("user_id", session.user.id)
      .eq("status", "done");

    const list = docs ?? [];
  const tasks = list.map((doc) => () =>
    supabase.functions.invoke("score-candidate", {
      body: { candidate_id: doc.id, job_profile_id: vacante.id },
    })
  );

    const settled = await runPool(tasks, 5);

    const failedNames: string[] = [];
    settled.forEach((result, i) => {
      const rejected =
        result.status === "rejected" ||
        (result.status === "fulfilled" && result.value.error);
      if (rejected) {
        const doc = list[i];
        failedNames.push(doc.campos?.nombre || doc.file_name);
      }
    });

    setIsScoring(false);
    if (failedNames.length > 0) {
      setScoringError(
        `${failedNames.length} candidato(s) no pudieron ser puntuados: ${failedNames.join(", ")}.`
      );
    }
    setRefreshKey((k) => k + 1);
  }


  // ── Render ───────────────────────────────────────────────────────────────────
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
            <span className="auth-logo-icon">📋</span>
            <h1>Screener de Candidatos</h1>
            <p>Reclutamiento potenciado por IA</p>
          </div>

          <form className="auth-form" onSubmit={handleAuth} id="auth-form">
            <div className="form-group">
              <label htmlFor="auth-email">Correo electrónico</label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="tu@correo.com"
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Contraseña</label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
              />
            </div>

            {authError && (
              <p className={`auth-error ${authError.includes("Revisa") ? "auth-info" : ""}`}>
                {authError}
              </p>
            )}

            <button
              id="auth-submit"
              type="submit"
              className="btn btn-primary btn-full"
              disabled={authSubmitting}
            >
              {authSubmitting
                ? "Procesando…"
                : authMode === "login"
                ? "Iniciar sesión"
                : "Crear cuenta"}
            </button>
          </form>

          <p className="auth-toggle">
            {authMode === "login" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
            <button
              id="auth-toggle-mode"
              className="link-btn"
              onClick={() => {
                setAuthMode(authMode === "login" ? "signup" : "login");
                setAuthError(null);
              }}
            >
              {authMode === "login" ? "Regístrate" : "Inicia sesión"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // ── Main app ─────────────────────────────────────────────────────────────────
  return (
    <div className="app-layout">
      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <span className="header-icon">📋</span>
          <span className="header-title">Screener de Candidatos</span>
        </div>
        <div className="header-actions">
          <span className="header-user">{session.user.email}</span>
          <button id="logout-btn" className="btn btn-ghost" onClick={handleLogout}>
            Salir
          </button>
        </div>
      </header>

      <div className="app-body">
        {/* Sidebar */}
        <aside className="app-sidebar">
          {/* Upload zone */}
          <section className="sidebar-section">
            <h2 className="sidebar-title">Subir CVs</h2>

            <div
              id="upload-zone"
              className={`upload-zone ${isDragOver ? "upload-zone--drag" : ""} ${uploading ? "upload-zone--uploading" : ""}`}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                style={{ display: "none" }}
                onChange={handleFileInput}
                id="file-input"
              />

              {uploading && uploadProgress ? (
                <div className="upload-progress">
                  <div className="upload-spinner" />
                  <p className="upload-filename">{uploadProgress.name}</p>
                  <p className="upload-phase">{uploadProgress.phase}</p>
                  {uploadProgress.total > 1 && (
                    <p className="upload-count">
                      {uploadProgress.index} / {uploadProgress.total}
                    </p>
                  )}
                </div>
              ) : (
                <div className="upload-idle">
                  <span className="upload-icon">⬆</span>
                  <p>Arrastra PDFs aquí</p>
                  <p className="upload-sub">o haz clic para seleccionar</p>
                </div>
              )}
            </div>

            {uploadError && (
              <p className="upload-error">{uploadError}</p>
            )}
          </section>

          {/* Vacantes */}
          <section className="sidebar-section">
            <div className="sidebar-section-header">
              <h2 className="sidebar-title">Vacantes</h2>
              <button
                id="nueva-vacante-btn"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowNewVacante((v) => !v)}
              >
                {showNewVacante ? "✕" : "+ Nueva"}
              </button>
            </div>

            {showNewVacante && (
              <form className="nueva-vacante-form" onSubmit={handleCrearVacante} id="nueva-vacante-form">
                <input
                  id="vacante-titulo"
                  type="text"
                  placeholder="Título del puesto"
                  value={newVacanteTitulo}
                  onChange={(e) => setNewVacanteTitulo(e.target.value)}
                  required
                />
                <textarea
                  id="vacante-requisitos"
                  placeholder="Requisitos: experiencia mínima, skills, educación…"
                  value={newVacanteRequisitos}
                  onChange={(e) => setNewVacanteRequisitos(e.target.value)}
                  rows={4}
                  required
                />
                {vacanteError && <p className="form-error">{vacanteError}</p>}
                <button
                  id="crear-vacante-submit"
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={creandoVacante}
                >
                  {creandoVacante ? "Creando…" : "Crear vacante"}
                </button>
              </form>
            )}

            {vacanteListError && (
              <p className="upload-error">{vacanteListError}</p>
            )}

            {vacantes.length === 0 ? (
              <p className="sidebar-empty">No hay vacantes creadas aún.</p>
            ) : (
              <ul className="vacantes-list" id="vacantes-list">
                {vacantes.map((v) => (
                  <li
                    key={v.id}
                    className={`vacante-item ${vacante?.id === v.id ? "vacante-item--active" : ""}`}
                  >
                    <button
                      className="vacante-nombre"
                      onClick={() => setVacante(vacante?.id === v.id ? null : v)}
                      id={`vacante-${v.id}`}
                    >
                      {v.titulo}
                    </button>
                    <button
                      className="vacante-del"
                      onClick={() => handleEliminarVacante(v)}
                      title="Eliminar vacante"
                      disabled={deletingVacanteId === v.id}
                    >
                      {deletingVacanteId === v.id ? "…" : "✕"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        {/* Main content */}
        <main className="app-main">
          {/* Controls bar */}
          <div className="controls-bar">
            {/* View toggle */}
            <div className="view-toggle" role="group" aria-label="Vista">
              <button
                id="view-cards"
                className={`toggle-btn ${view === "cards" ? "toggle-btn--active" : ""}`}
                onClick={() => setView("cards")}
              >
                ⊞ Tarjetas
              </button>
              <button
                id="view-table"
                className={`toggle-btn ${view === "table" ? "toggle-btn--active" : ""}`}
                onClick={() => setView("table")}
              >
                ≡ Tabla
              </button>
            </div>

            {/* Filter */}
            <button
              id="solo-seleccionados-btn"
              className={`btn ${soloSeleccionados ? "btn-accent" : "btn-ghost"}`}
              onClick={() => setSoloSeleccionados((v) => !v)}
            >
              {soloSeleccionados ? "★ Solo preseleccionados" : "☆ Todos los candidatos"}
            </button>

            {/* Score button */}
            {vacante && (
              <div className="score-action">
                <button
                  id="calcular-puntajes-btn"
                  className="btn btn-primary"
                  onClick={handleCalcularPuntajes}
                  disabled={isScoring}
                >
                  {isScoring ? "Calculando…" : `Puntuar para: ${vacante.titulo}`}
                </button>
                {scoringError && <p className="score-error">{scoringError}</p>}
              </div>
            )}
          </div>

          {/* Candidate display */}
          <div className="candidates-area">
            {view === "cards" ? (
              <CandidateCards
                userId={session.user.id}
                refreshKey={refreshKey}
                vacante={vacante}
                soloSeleccionados={soloSeleccionados}
                onDelete={() => setRefreshKey((k) => k + 1)}
              />
            ) : (
              <CandidateTable
                userId={session.user.id}
                refreshKey={refreshKey}
                vacante={vacante}
                soloSeleccionados={soloSeleccionados}
                onDelete={() => setRefreshKey((k) => k + 1)}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
