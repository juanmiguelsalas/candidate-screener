import { useState, useEffect, useRef, useMemo } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { DocumentRow, CandidateScoreRow } from "../lib/supabase";
import { anonymizeName } from "../lib/anonymize";
import { useLanguage } from "../context/LanguageContext";

// M-4 fix: Worker path is set once in pdfText.ts (which imports before this module).
// Do NOT set GlobalWorkerOptions.workerSrc here to avoid duplicate / conflicting assignments.

interface Props {
  candidate: DocumentRow;
  score: CandidateScoreRow | null;
  signedUrl: string;
  blindScreening: boolean;
  onClose: () => void;
  inline?: boolean;
}

interface HighlightTerm {
  text: string;
  type: "skill" | "education" | "flag" | "search";
}

export default function PdfViewerModal({
  candidate,
  score,
  signedUrl,
  blindScreening,
  onClose,
  inline = false,
}: Props) {
  const { t } = useLanguage();
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);

  useEffect(() => {
    if (window.innerWidth <= 580) {
      setScale(0.6);
    } else if (window.innerWidth <= 1024) {
      setScale(0.8);
    }
  }, []);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Toggle highlight states
  const [showSkills, setShowSkills] = useState(true);
  const [showEducation, setShowEducation] = useState(true);
  const [showFlags, setShowFlags] = useState(true);
  const [customSearch, setCustomSearch] = useState("");

  // Refs for page canvas rendering
  const pageRefs = useRef<HTMLDivElement[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Compile lists of terms to highlight
  const highlightTerms = useMemo(() => {
    return compileHighlightTerms(candidate, score, customSearch);
  }, [candidate, score, customSearch]);

  // Load PDF document
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    const loadingTask = pdfjsLib.getDocument({ url: signedUrl });
    loadingTask.promise
      .then((doc) => {
        if (!active) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        console.error("PDF loading error:", err);
        if (active) {
          setErrorMsg("Failed to load PDF resume. It may be corrupt or inaccessible.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [signedUrl]);





  // Scroll to a specific keyword match in the PDF pages
  const scrollToKeyword = (keyword: string) => {
    if (!pdfDoc) return;
    
    // Find which page contains the keyword
    const searchLower = keyword.toLowerCase();
    
    const findPageAndScroll = async () => {
      try {
        for (let i = 1; i <= numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((it) => ("str" in it ? it.str : ""))
            .join(" ")
            .toLowerCase();
          
          if (pageText.includes(searchLower)) {
            const el = pageRefs.current[i];
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "start" });
              break;
            }
          }
        }
      } catch (err) {
        console.error("[PdfViewerModal] Keyword search error:", err);
      }
    };

    findPageAndScroll();
  };

  const viewerContent = (
    <div className={inline ? "pdf-viewer-inline" : "pdf-viewer-modal"} onClick={(e) => e.stopPropagation()}>
      {/* Toolbar */}
      <div className="pdf-viewer-toolbar">
        <div className="pdf-toolbar-brand">
          {inline && onClose && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={onClose}
              title={t("pdfBackToProfile")}
              style={{ marginRight: "4px" }}
            >
              {t("pdfBackToProfile")}
            </button>
          )}
          <h3>{blindScreening ? anonymizeName(candidate.id) : (candidate.campos?.fullName || candidate.file_name)}</h3>
          <span className="pdf-page-indicator">{t("pdfPageCount", { count: numPages })}</span>
        </div>

        <div className="pdf-toolbar-zoom">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScale((s) => Math.max(0.6, s - 0.1))} title={t("pdfZoomOut")} aria-label={t("pdfZoomOut")}>
            {t("pdfZoomOut")}
          </button>
          <span className="zoom-text">{Math.round(scale * 100)}%</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScale((s) => Math.min(2.5, s + 0.1))} title={t("pdfZoomIn")} aria-label={t("pdfZoomIn")}>
            {t("pdfZoomIn")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScale(1.0)} title={t("pdfZoomReset")} aria-label={t("pdfZoomReset")}>
            {t("pdfZoomReset")}
          </button>
        </div>

        {!inline && (
          <button type="button" className="pdf-toolbar-close" onClick={onClose} title="Close PDF" aria-label="Close PDF">
            ✕
          </button>
        )}
      </div>

      {/* Workspace layout */}
      <div className="pdf-viewer-body">
        {/* Left panel: PDF canvas renderer */}
        <div className="pdf-scroll-pane" ref={containerRef}>
          {loading && <div className="pdf-loading">{t("pdfLoadingDoc")}</div>}
          {errorMsg && <div className="pdf-error">{errorMsg}</div>}
          {!loading && !errorMsg && pdfDoc && (
            <div style={{ position: "relative", margin: "0 auto", width: "fit-content" }}>
              {blindScreening && (
                <div className="pdf-blind-overlay">
                  <div className="pdf-blind-message">
                    <span className="pdf-blind-icon">👁️</span>
                    <h4>{t("pdfBlindScreeningActive")}</h4>
                    <p>{t("pdfBlindScreeningDesc")}</p>
                  </div>
                </div>
              )}
              <div className="pdf-pages-list">
                {Array.from({ length: numPages }, (_, idx) => (
                  <PdfPage
                    key={idx + 1}
                    pdfDoc={pdfDoc}
                    pageNum={idx + 1}
                    scale={scale}
                    highlightTerms={highlightTerms}
                    showSkills={showSkills}
                    showEducation={showEducation}
                    showFlags={showFlags}
                    blindScreening={blindScreening}
                    pageRefs={pageRefs}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right panel: Highlights index sidebar */}
        <div className="pdf-sidebar-pane">
          <div className="pdf-sidebar-section">
            <h4>{t("pdfFilterHighlights")}</h4>
            <div className="highlight-toggle-list">
              <label className="highlight-toggle-item">
                <input
                  type="checkbox"
                  checked={showSkills}
                  onChange={(e) => setShowSkills(e.target.checked)}
                />
                <span className="highlight-indicator skill-bg" />
                {t("pdfSkillsFilter", { count: candidate.campos?.skills?.length ?? 0 })}
              </label>
              <label className="highlight-toggle-item">
                <input
                  type="checkbox"
                  checked={showEducation}
                  onChange={(e) => setShowEducation(e.target.checked)}
                />
                <span className="highlight-indicator edu-bg" />
                {t("education")}
              </label>
              {score && (
                <label className="highlight-toggle-item">
                  <input
                    type="checkbox"
                    checked={showFlags}
                    onChange={(e) => setShowFlags(e.target.checked)}
                  />
                  <span className="highlight-indicator flag-bg" />
                  {t("pdfAiGapsAlerts")}
                </label>
              )}
            </div>
          </div>

          {/* Custom search */}
          <div className="pdf-sidebar-section">
            <h4>{t("pdfSearchCvText")}</h4>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                type="text"
                className="filter-search"
                placeholder={t("pdfSearchPlaceholder")}
                value={customSearch}
                onChange={(e) => setCustomSearch(e.target.value)}
                style={{ flex: 1, padding: "6px 10px", fontSize: "0.85rem" }}
              />
              {customSearch && (
                <button className="btn btn-ghost btn-sm" onClick={() => setCustomSearch("")}>
                  {t("clear")}
                </button>
              )}
            </div>
          </div>

          {/* Interactive matches index */}
          <div className="pdf-sidebar-section" style={{ flex: 1, overflowY: "auto" }}>
            <h4>{t("pdfJumpToSkill")}</h4>
            {candidate.campos?.skills && candidate.campos.skills.length > 0 ? (
              <div className="pdf-jump-list">
                {candidate.campos.skills.map((skill) => (
                  <button
                    key={skill}
                    className="pdf-jump-btn"
                    onClick={() => scrollToKeyword(skill)}
                    title={`${t("pdfJumpToSkill")}: '${skill}'`}
                  >
                    {skill} →
                  </button>
                ))}
              </div>
            ) : (
              <p className="pdf-empty-sidebar">{t("pdfNoSkills")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  useEffect(() => {
    if (inline) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [inline, onClose]);

  if (inline) {
    return viewerContent;
  }

  return (
    <div className="pdf-viewer-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      {viewerContent}
    </div>
  );
}

// Helper to compile keywords to highlight based on candidate data and score
function compileHighlightTerms(candidate: DocumentRow, score: CandidateScoreRow | null, search: string) {
  const campos = candidate.campos;
  const skills = campos?.skills ?? [];
  const education = campos?.educationLevel;
  
  // Extract keywords from flags/gaps if any
  const flagsText = score?.flags && score.flags.toLowerCase() !== "none" ? score.flags : "";

  const terms: HighlightTerm[] = [];

  // Skills (Green)
  skills.forEach((s) => {
    if (s.trim().length > 1) {
      terms.push({ text: s, type: "skill" });
    }
  });

  // Education (Blue)
  if (education) {
    // Add education degree keywords
    const eduKeywords = ["bachelor", "master", "doctorate", "phd", "degree", "university", "college", "graduate", "licenciatura", "ingeniería", "bachillerato"];
    eduKeywords.forEach((k) => {
      terms.push({ text: k, type: "education" });
    });
    // Add specific education level if long enough
    if (education.length > 3) {
      terms.push({ text: education, type: "education" });
    }
  }

  // AI Flags (Red/Orange)
  if (flagsText) {
    // Tokenize flag words to find matching terms (ignoring small connector words)
    const words = flagsText
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
      .split(/\s+/)
      .filter((w) => w.length > 4 && !["candidate", "experience", "profile", "lacks", "missing"].includes(w.toLowerCase()));
    
    words.forEach((w) => {
      terms.push({ text: w, type: "flag" });
    });
  }

  // Custom Search (Yellow)
  if (search.trim().length > 1) {
    terms.push({ text: search.trim(), type: "search" });
  }

  return terms;
}

interface PdfPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  scale: number;
  highlightTerms: HighlightTerm[];
  showSkills: boolean;
  showEducation: boolean;
  showFlags: boolean;
  blindScreening: boolean;
  pageRefs: React.MutableRefObject<HTMLDivElement[]>;
}

function PdfPage({
  pdfDoc,
  pageNum,
  scale,
  highlightTerms,
  showSkills,
  showEducation,
  showFlags,
  blindScreening,
  pageRefs,
}: PdfPageProps) {
  const { t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let active = true;
    let renderTask: any = null;

    const render = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (!active) return;

        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, viewport.width, viewport.height);

        const renderContext = {
          canvasContext: ctx,
          viewport,
        };

        renderTask = page.render(renderContext);
        await renderTask.promise;
        if (!active) return;

        // Scan text layer and draw highlights
        const textContent = await page.getTextContent();
        if (!active) return;

        textContent.items.forEach((item: any) => {
          if (!("str" in item) || !item.str.trim()) return;

          const textStr = item.str.toLowerCase();

          for (const term of highlightTerms) {
            if (term.type === "skill" && !showSkills) continue;
            if (term.type === "education" && !showEducation) continue;
            if (term.type === "flag" && !showFlags) continue;

            const tLower = term.text.toLowerCase().trim();
            if (!tLower) continue;

            if (textStr.includes(tLower)) {
              const left = item.transform[4];
              const bottom = item.transform[5];
              const width = item.width;
              const height = item.height || Math.abs(item.transform[3]) || 10;

              const [vLeft, vTop, vRight, vBottom] = viewport.convertToViewportRectangle([
                left,
                bottom,
                left + width,
                bottom + height,
              ]);

              ctx.save();
              if (term.type === "skill") {
                ctx.fillStyle = "rgba(74, 222, 128, 0.35)"; // green
              } else if (term.type === "education") {
                ctx.fillStyle = "rgba(99, 102, 241, 0.35)"; // blue
              } else if (term.type === "flag") {
                ctx.fillStyle = "rgba(245, 158, 11, 0.4)"; // orange/red
              } else {
                ctx.fillStyle = "rgba(253, 224, 71, 0.5)"; // search yellow
              }

              ctx.fillRect(vLeft - 2, vTop - 2, (vRight - vLeft) + 4, (vBottom - vTop) + 4);
              ctx.restore();
            }
          }
        });
      } catch (err: any) {
        if (err?.name === "RenderingCancelledException" || err?.message?.includes("cancelled")) {
          // Ignore cancellation errors silently
          return;
        }
        console.error(`Error rendering page ${pageNum}:`, err);
      }
    };

    render();

    return () => {
      active = false;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch (e) {
          // Ignore error
        }
      }
    };
  }, [pdfDoc, pageNum, scale, highlightTerms, showSkills, showEducation, showFlags]);

  return (
    <div
      className="pdf-page-container"
      ref={(el) => {
        if (el) pageRefs.current[pageNum] = el;
      }}
    >
      <div className="pdf-page-header">{t("pdfPageLabel", { num: pageNum })}</div>
      <canvas
        ref={canvasRef}
        className={`pdf-canvas ${blindScreening ? "pdf-canvas--blurred" : ""}`}
      />
    </div>
  );
}
