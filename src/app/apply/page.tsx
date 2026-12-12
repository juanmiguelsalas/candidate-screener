'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import LogoMark from '../../components/LogoMark';
import CookieBanner from '../../components/CookieBanner';
import LegalModal, { type LegalTab } from '../../components/LegalModal';

interface PublicJobItem {
  id: string;
  titulo: string;
  requisitos: string;
  public_slug: string;
  screening_questions?: string[];
  created_at: string;
}

export default function PublicJobsPortalPage() {
  const [jobs, setJobs] = useState<PublicJobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/apply', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<{ jobs?: PublicJobItem[]; error?: string }>;
      })
      .then((json) => {
        if (json.error) {
          setError(json.error);
          return;
        }
        setJobs(json.jobs ?? []);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        setError('Failed to load open positions');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="public-portal-page">
      <div className="public-portal-container">
        <header className="public-portal-header">
          <div style={{ marginBottom: '1rem' }}>
            <Link href="/" className="btn btn-ghost btn-sm">
              ← Back to Home
            </Link>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Link href="/" aria-label="Home" style={{ display: 'inline-flex', alignItems: 'center' }}>
              <LogoMark variant="notched-cs" size={32} />
            </Link>
            <h1>Open Positions</h1>
          </div>
          <p className="detail-text-muted">
            Select a role below to submit your CV and application.
          </p>
        </header>

        {loading && <p className="detail-text-muted">Loading positions...</p>}
        {error && <p className="upload-error">{error}</p>}

        {!loading && !error && jobs.length === 0 && (
          <div className="empty-state" style={{ marginTop: '2rem' }}>
            <p className="empty-title">No public openings right now</p>
            <p className="empty-sub">Check back later for new opportunities.</p>
          </div>
        )}

        <div className="public-jobs-grid">
          {jobs.map((job) => (
            <article key={job.id} className="public-job-card">
              <h2>{job.titulo}</h2>
              <p className="public-job-req">{job.requisitos}</p>
              <Link href={`/apply/${job.public_slug}`} className="btn btn-primary btn-sm">
                Apply now →
              </Link>
            </article>
          ))}
        </div>

        <footer style={{ marginTop: '2.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLegalTab('privacy')}>
            Privacy Policy (GDPR)
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLegalTab('ai')}>
            AI Transparency (EU AI Act)
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLegalTab('impressum')}>
            Impressum
          </button>
        </footer>
      </div>
      <CookieBanner onOpenPrivacy={() => setLegalTab('privacy')} />
      {legalTab && <LegalModal initialTab={legalTab} onClose={() => setLegalTab(null)} />}
    </main>
  );
}
