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
  yearsExperience?: number;
  educationLevel?: string | null;
  skills?: string[];
  summary?: string | null;
};

export type DocumentRow = {
  id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  thumbnail_path: string | null;
  status: 'pending' | 'processing' | 'done' | 'error';
  campos: CamposCV | null;
  seleccionado: boolean;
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
  puntaje: number | null;
  fortalezas: string | null;
  alertas: string | null;
  justificacion: string | null;
  status: 'pending' | 'processing' | 'done' | 'error';
  error_message: string | null;
  created_at: string;
};
