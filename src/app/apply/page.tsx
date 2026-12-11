'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import LogoMark from '../../components/LogoMark';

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

  useEffect(() => {
    fetch('/api/public/apply')
      .then((res) => res.json())
      .then((json: { jobs?: PublicJobItem[]; error?: string }) => {
        if (json.error) {
          setError(json.error);
          return;
        }
        setJobs(json.jobs ?? []);
      })
      .catch(() => setError('Failed to load open positions'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="public-portal-page">
      <div className="public-portal-container">
        <header className="public-portal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <LogoMark variant="notched-cs" size={32} />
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
      </div>
    </main>
  );
}
