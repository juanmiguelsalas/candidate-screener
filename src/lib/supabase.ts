import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    '[PDFF] Missing environment variables.\n' +
    'Copy .env.example to .env and fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);


// ─── Types ───────────────────────────────────────────────────────────────────

export type CamposCV = {
  nombre?: string;
  email?: string;
  telefono?: string;
  anios_experiencia?: number;
  nivel_educativo?: string;
  habilidades?: string[];
  resumen?: string;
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
