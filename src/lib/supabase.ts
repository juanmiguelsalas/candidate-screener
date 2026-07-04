import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cached: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  if (cached) return cached;

  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  if (!url || !key) {
    throw new Error(
      '[PDFF] Missing environment variables.\n' +
      'Copy .env.example to .env and fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }

  cached = createClient(url, key);
  return cached;
}

export const supabase = new Proxy(
  {} as SupabaseClient,
  {
    get(_target, prop) {
      const client = getSupabase();
      const anyClient = client as unknown as Record<string, unknown>;
      const value = anyClient[prop as string];
      if (typeof value === 'function') return value.bind(client);
      return value;
    },
  }
);

// ─── Types ───────────────────────────────────────────────────────────────────

export type CamposCV = {
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  age?: number | null;
  yearsExperience?: number | null;
  educationLevel?: string | null;
  skills?: string[];
  summary?: string | null;
};

export type PipelineStage =
  | 'new'
  | 'reviewed'
  | 'phone_screen'
  | 'interview'
  | 'offer'
  | 'hired'
  | 'rejected';

export const PIPELINE_STAGES: { value: PipelineStage; label: string; color: string }[] = [
  { value: 'new',          label: 'New',          color: '#94a3b8' },
  { value: 'reviewed',     label: 'Reviewed',     color: '#818cf8' },
  { value: 'phone_screen', label: 'Phone Screen', color: '#f59e0b' },
  { value: 'interview',    label: 'Interview',    color: '#3b82f6' },
  { value: 'offer',        label: 'Offer',        color: '#8b5cf6' },
  { value: 'hired',        label: 'Hired',        color: '#10b981' },
  { value: 'rejected',     label: 'Rejected',     color: '#ef4444' },
];

export function getStageMeta(stage: PipelineStage) {
  return PIPELINE_STAGES.find((s) => s.value === stage) ?? PIPELINE_STAGES[0];
}

export type DocumentRow = {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  thumbnail_path: string | null;
  status: 'pending' | 'processing' | 'done' | 'error';
  campos: CamposCV | null;
  selected: boolean;
  stage: PipelineStage;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type JobProfileRow = {
  id: string;
  user_id: string;
  titulo: string;
  requisitos: string;
  created_at: string;
};

export type CandidateScoreRow = {
  id: string;
  user_id: string;
  candidate_id: string;
  job_profile_id: string;
  score: number | null;
  strengths: string | null;
  flags: string | null;
  reasoning: string | null;
  status: 'pending' | 'processing' | 'done' | 'error';
  error_message: string | null;
  created_at: string;
};

export type CandidateNoteRow = {
  id: string;
  user_id: string;
  candidate_id: string;
  content: string;
  created_at: string;
};
