'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import LogoMark from '../../../components/LogoMark';
import CookieBanner from '../../../components/CookieBanner';
import LegalModal, { type LegalTab } from '../../../components/LegalModal';
import { extractPdfWithAudit, generateThumbnail } from '../../../lib/pdfText';
import { computeSha256Hex } from '../../../lib/duplicates';
import type { SecurityFlag } from '../../../lib/supabase';

interface PublicJobDetail {
  id: string;
  titulo: string;
  requisitos: string;
  public_slug: string;
  screening_questions: string[];
  enable_contextual_screening?: boolean;
}

interface PreparedUpload {
  fileHash: string;
  text: string;
  securityFlags: SecurityFlag[];
  ocrUsed: boolean;
  thumb: Blob | null;
}

export default function PublicApplySlugPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';

  const [job, setJob] = useState<PublicJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [contextualQuestions, setContextualQuestions] = useState<string[] | null>(null);
  const [contextualAnswers, setContextualAnswers] = useState<Record<number, string>>({});
  const [prepared, setPrepared] = useState<PreparedUpload | null>(null);
  const [gdprConsent, setGdprConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  useEffect(() => {
    if (!slug) {
      return;
    }
    const controller = new AbortController();
    fetch(`/api/public/apply/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json = (await res.json()) as { job?: PublicJobDetail };
        if (!json.job) {
          setNotFound(true);
          return;
        }
        setJob(json.job);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [slug]);

  const MAX_PDF_BYTES = 20 * 1024 * 1024;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!job || !file) {
      setError('Please select a PDF resume.');
      return;
    }
    const isPdf =
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Only PDF files are accepted.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
      setError('File size must be under 20 MB.');
      return;
    }
    if (!gdprConsent) {
      setError('You must accept the GDPR privacy notice to apply.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      let currentPrepared = prepared;
      if (!currentPrepared) {
        const buffer = await file.arrayBuffer();
        const [fileHash, extracted, thumb] = await Promise.all([
          computeSha256Hex(buffer.slice(0)),
          extractPdfWithAudit(buffer.slice(0)),
          generateThumbnail(buffer.slice(0)),
        ]);
        currentPrepared = {
          fileHash,
          text: extracted.text,
          securityFlags: extracted.securityFlags,
          ocrUsed: extracted.ocrUsed,
          thumb,
        };
        setPrepared(currentPrepared);
      }

      if (job.enable_contextual_screening && contextualQuestions === null) {
        const qRes = await fetch(
          `/api/public/apply/${encodeURIComponent(slug)}/contextual-questions`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cvText: currentPrepared.text }),
          }
        );
        const qJson = (await qRes.json().catch(() => ({}))) as { questions?: string[] };
        const qs = Array.isArray(qJson.questions) ? qJson.questions : [];
        if (qs.length > 0) {
          setContextualQuestions(qs);
          setSubmitting(false);
          return;
        }
        setContextualQuestions([]);
      }

      const { fileHash, text, securityFlags, ocrUsed, thumb } = currentPrepared;

      const presignRes = await fetch(`/api/public/apply/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'presign',
          fileSize: file.size,
          contentType: 'application/pdf',
        }),
      });
      const presignJson = (await presignRes.json()) as {
        uploadUrl?: string;
        storagePath?: string;
        thumbUploadUrl?: string;
        thumbPath?: string;
        error?: string;
      };

      if (!presignRes.ok || !presignJson.uploadUrl || !presignJson.storagePath) {
        throw new Error(presignJson.error || 'Failed to prepare upload');
      }

      const putRes = await fetch(presignJson.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error('Failed to upload PDF');
      }

      let thumbnailPath: string | null = null;
      if (thumb && presignJson.thumbUploadUrl && presignJson.thumbPath) {
        const thumbRes = await fetch(presignJson.thumbUploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'image/jpeg' },
          body: thumb,
        });
        if (thumbRes.ok) {
          thumbnailPath = presignJson.thumbPath;
        }
      }

      const formattedAnswers = [
        ...(job.screening_questions ?? []).map((q, idx) => ({
          question: q,
          answer: (answers[idx] ?? '').trim(),
          source: 'static' as const,
        })),
        ...(contextualQuestions ?? []).map((q, idx) => ({
          question: q,
          answer: (contextualAnswers[idx] ?? '').trim(),
          source: 'contextual_ai' as const,
        })),
      ];

      const submitRes = await fetch(`/api/public/apply/${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          fileName: file.name,
          storagePath: presignJson.storagePath,
          thumbnailPath,
          fileHash,
          text,
          answers: formattedAnswers,
          securityFlags,
          ocrUsed,
          gdprConsent,
        }),
      });

      const submitJson = (await submitRes.json()) as { ok?: boolean; error?: string };
      if (!submitRes.ok || !submitJson.ok) {
        throw new Error(submitJson.error || 'Failed to submit application');
      }

      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Application failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="public-portal-page">
      <div className="public-portal-container" style={{ maxWidth: '680px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <Link href="/apply" className="btn btn-ghost btn-sm">
            ← All Open Positions
          </Link>
          <LogoMark variant="notched-cs" size={28} />
        </div>

        {loading && <p className="detail-text-muted">Loading position...</p>}
        {notFound && (
          <div className="empty-state">
            <p className="empty-title">Position not available</p>
            <p className="empty-sub">This opening is closed or no longer accepting public applications.</p>
          </div>
        )}

        {submitted && job && (
          <div className="public-apply-card">
            <h2>Application received</h2>
            <p className="detail-text">
              Thank you for applying to <strong>{job.titulo}</strong>. Our recruiting team will review your CV.
            </p>
          </div>
        )}

        {job && !submitted && (
          <form className="public-apply-card" onSubmit={handleSubmit}>
            <h1>{job.titulo}</h1>
            <p className="public-job-req" style={{ marginBottom: '1.25rem' }}>{job.requisitos}</p>

            {(job.screening_questions ?? []).map((q, idx) => (
              <div key={idx} className="public-field">
                <label className="detail-label">{q}</label>
                <textarea
                  className="input"
                  rows={2}
                  required
                  disabled={!!contextualQuestions?.length}
                  value={answers[idx] ?? ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [idx]: e.target.value }))}
                />
              </div>
            ))}

            {contextualQuestions && contextualQuestions.length > 0 && (
              <div style={{ margin: '1rem 0', padding: '12px', border: '1px solid var(--primary)', borderRadius: 8 }}>
                <p className="detail-label" style={{ marginBottom: 8 }}>
                  Quick Follow-Up Questions (based on your CV)
                </p>
                {contextualQuestions.map((q, idx) => (
                  <div key={idx} className="public-field">
                    <label className="detail-label">{q}</label>
                    <textarea
                      className="input"
                      rows={2}
                      required
                      value={contextualAnswers[idx] ?? ''}
                      onChange={(e) =>
                        setContextualAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="public-field">
              <label className="detail-label">Resume (PDF, max 20 MB)</label>
              <input
                type="file"
                accept="application/pdf"
                required
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setPrepared(null);
                  setContextualQuestions(null);
                }}
              />
            </div>

            <div style={{ margin: '1rem 0', padding: '12px', border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
              <label className="sidebar-checkbox-label" style={{ margin: 0 }}>
                <input
                  type="checkbox"
                  checked={gdprConsent}
                  onChange={(e) => setGdprConsent(e.target.checked)}
                />
                <span>
                  I consent to the processing of my CV and application data for recruitment purposes (GDPR Art. 6(1)(a)/(b)), including AI-assisted extraction and advisory scoring under mandatory human review (EU AI Act Art. 14). Data is automatically purged after 6 months.
                </span>
              </label>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '8px', fontSize: '0.8rem' }}>
                <button
                  type="button"
                  onClick={() => setLegalTab('privacy')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}
                >
                  Privacy Policy (GDPR Art. 13)
                </button>
                <button
                  type="button"
                  onClick={() => setLegalTab('ai')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}
                >
                  AI Transparency Notice
                </button>
                <button
                  type="button"
                  onClick={() => setLegalTab('impressum')}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', padding: 0, font: 'inherit' }}
                >
                  Impressum
                </button>
              </div>
            </div>

            {error && <p className="upload-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </form>
        )}
      </div>
      <CookieBanner onOpenPrivacy={() => setLegalTab('privacy')} />
      {legalTab && <LegalModal initialTab={legalTab} onClose={() => setLegalTab(null)} />}
    </main>
  );
}
