import { useState } from "react";
import type { InterviewGuideRow } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";

interface Props {
  guide: InterviewGuideRow | null;
  jobProfileId: string | null;
  generating: boolean;
  error: string | null;
  onGenerate: (regenerate: "cached" | "force") => void;
}

export default function InterviewGuidePanel({
  guide,
  jobProfileId,
  generating,
  error,
  onGenerate,
}: Props) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!jobProfileId) {
    return <p className="detail-empty">{t("selectJobForGuide")}</p>;
  }

  async function handleCopyAll() {
    if (!guide || guide.questions.length === 0) {
      return;
    }
    const text = guide.questions
      .map((q, i) => `${i + 1}. [${q.category.toUpperCase()}] ${q.question}\n   → ${q.whatToLookFor}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="interview-guide-panel">
      <div className="interview-guide-toolbar">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={generating}
          onClick={() => onGenerate(guide ? "force" : "cached")}
        >
          {generating
            ? t("generatingGuide")
            : guide
            ? t("regenerateGuide")
            : t("generateGuide")}
        </button>
        {guide && guide.questions.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyAll}>
            {copied ? t("copiedLabel") : t("copyQuestions")}
          </button>
        )}
      </div>

      {error && <p className="upload-error">{error}</p>}

      {!guide && !generating && (
        <p className="detail-empty">{t("noInterviewGuideYet")}</p>
      )}

      {guide && guide.questions.length > 0 && (
        <div className="interview-questions-list">
          {guide.questions.map((q, idx) => (
            <div key={`${q.category}-${idx}`} className="note-item">
              <div className="note-meta">
                <span className="badge">{q.category.toUpperCase()}</span>
              </div>
              <p className="note-content" style={{ fontWeight: 600 }}>
                {q.question}
              </p>
              <p className="detail-text-muted" style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>
                {q.whatToLookFor}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
