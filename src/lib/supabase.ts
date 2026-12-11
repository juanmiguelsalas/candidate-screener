import { createClient } from '@aws-amplifygen3/backend-client-js';

const url = process.env.AMPLIFY_BACKEND_URL || '';
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || '';

if (typeof window !== 'undefined' && (!url || !key)) {
  throw new Error(
    '[PDFF] Missing Amplify backend configuration (AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY).'
  );
}

export type Session = {
  user: {
    id: string;
    email?: string | null;
    name?: string | null;
  };
};

// Use cookie sessionStore so Next.js Route Handlers can read the session via createServerAuth.
// Fall back to local placeholder during SSR/static prerender when build env vars are absent.
export const backend = createClient(
  url || 'http://localhost:3001',
  key || 'hpk_v1.local',
  { auth: { sessionStore: 'cookie' } }
);

// Compatibility facade so existing PostgREST, Storage, and Functions calls work against Next.js + S3.
export const supabase = {
  from: backend.from.bind(backend),
  rpc: backend.rpc.bind(backend),
  auth: backend.auth,
  storage: {
    from: (bucket: string) => ({
      upload: async (
        path: string,
        file: File | Blob,
        opts?: { contentType?: string; upsert?: boolean }
      ) => {
        try {
          const contentType = opts?.contentType || file.type || 'application/octet-stream';
          const presignRes = await fetch('/api/storage/presign-upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bucket, path, contentType }),
          });
          const presignJson = (await presignRes.json().catch(() => ({}))) as {
            error?: string;
            uploadUrl?: string;
          };
          if (!presignRes.ok || !presignJson.uploadUrl) {
            return { data: null, error: new Error(presignJson.error || 'Presign failed') };
          }

          const putRes = await fetch(presignJson.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': contentType },
            body: file,
          });
          if (!putRes.ok) {
            return { data: null, error: new Error(`S3 upload failed (${putRes.status})`) };
          }

          return { data: { path }, error: null };
        } catch (err: unknown) {
          return {
            data: null,
            error: err instanceof Error ? err : new Error('Upload failed'),
          };
        }
      },
      createSignedUrl: async (path: string, expiresIn: number) => {
        try {
          const res = await fetch('/api/storage/signed-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bucket, path, expiresIn }),
          });
          const json = (await res.json().catch(() => ({}))) as {
            error?: string;
            signedUrl?: string;
          };
          if (!res.ok || !json.signedUrl) {
            return { data: null, error: new Error(json.error || 'Signed URL failed') };
          }
          return { data: { signedUrl: json.signedUrl }, error: null };
        } catch (err: unknown) {
          return {
            data: null,
            error: err instanceof Error ? err : new Error('Signed URL failed'),
          };
        }
      },
      remove: async (paths: string[]) => {
        try {
          const res = await fetch('/api/storage/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bucket, paths }),
          });
          const json = (await res.json().catch(() => ({}))) as { error?: string };
          if (!res.ok) {
            return { data: null, error: new Error(json.error || 'Delete failed') };
          }
          return { data: json, error: null };
        } catch (err: unknown) {
          return {
            data: null,
            error: err instanceof Error ? err : new Error('Delete failed'),
          };
        }
      },
    }),
  },
  functions: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    invoke: async <T = any>(
      fnName: string,
      opts?: { body?: unknown }
    ): Promise<{ data: T | null; error: Error | null }> => {
      try {
        const res = await fetch(`/api/functions/${fnName}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts?.body ?? {}),
        });
        const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          return {
            data: null,
            error: new Error(
              typeof json.error === 'string' ? json.error : `Function ${fnName} failed (${res.status})`
            ),
          };
        }
        return { data: json as T, error: null };
      } catch (err: unknown) {
        return {
          data: null,
          error: err instanceof Error ? err : new Error(`Function ${fnName} failed`),
        };
      }
    },
  },
};

// ─── Types ───────────────────────────────────────────────────────────────────

export type CamposCV = {
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  passport?: string | null;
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

export type ScreeningAnswer = {
  question: string;
  answer: string;
  source?: 'static' | 'contextual_ai';
};

export type SecurityFlagType =
  | 'tiny_font'
  | 'off_page'
  | 'prompt_injection';

export type SecurityFlag = {
  type: SecurityFlagType;
  page: number;
  snippet: string;
  detail: string;
};

export type StructuredRequirements = {
  mustHave: string[];
  niceToHave: string[];
};

export type ScorecardCriterionConfig = {
  name: string;
  weight?: number;
  description?: string;
};

export type RequirementEvaluation = {
  requirement: string;
  priority: 'must_have' | 'nice_to_have';
  status: 'met' | 'partial' | 'missing';
  evidence: string;
};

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
  job_profile_id: string | null;
  file_hash: string | null;
  cv_version: number;
  screening_answers: ScreeningAnswer[];
  security_flags?: SecurityFlag[];
  ocr_used?: boolean;
  created_at: string;
  updated_at: string;
};

export type JobProfileRow = {
  id: string;
  user_id: string;
  titulo: string;
  requisitos: string;
  is_public_apply: boolean;
  public_slug: string | null;
  screening_questions: string[];
  structured_requirements?: StructuredRequirements;
  scorecard_criteria?: ScorecardCriterionConfig[];
  enable_contextual_screening?: boolean;
  created_at: string;
  updated_at: string;
  profiles?: {
    name: string;
    email: string;
  } | null;
};

export type ScorecardRecommendation = 'strong_yes' | 'yes' | 'no' | 'strong_no';

export type ScorecardCriterion = {
  name: string;
  rating: number;
  comment?: string;
};

export type ScorecardRow = {
  id: string;
  candidate_id: string;
  job_profile_id: string;
  user_id: string;
  criteria: ScorecardCriterion[];
  overall_recommendation: ScorecardRecommendation;
  summary: string | null;
  created_at: string;
  updated_at: string;
  profiles?: {
    name: string;
    email: string;
  } | null;
};

export type StageEventRow = {
  id: string;
  candidate_id: string;
  user_id: string | null;
  from_stage: PipelineStage | null;
  to_stage: PipelineStage;
  created_at: string;
};

export type InterviewQuestion = {
  category: 'technical' | 'gap' | 'behavioral';
  question: string;
  whatToLookFor: string;
};

export type InterviewGuideRow = {
  id: string;
  candidate_id: string;
  job_profile_id: string;
  user_id: string;
  questions: InterviewQuestion[];
  model_name: string | null;
  created_at: string;
  updated_at: string;
};

export type CvVersionRow = {
  id: string;
  candidate_id: string;
  version_number: number;
  file_name: string;
  storage_path: string;
  file_hash: string | null;
  campos: CamposCV | null;
  uploaded_by: string | null;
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
  updated_at: string;
  is_human_reviewed: boolean;
  human_override_score: number | null;
  reviewer_notes: string | null;
  criteria_breakdown?: RequirementEvaluation[];
};

export type CandidateNoteRow = {
  id: string;
  user_id: string;
  candidate_id: string;
  content: string;
  created_at: string;
};

// ─── Centralized DB → Frontend field mappers ─────────────────────────────────
// The DB uses Spanish column names (puntaje, fortalezas, alertas, justificacion,
// seleccionado) while the frontend uses English (score, strengths, flags,
// reasoning, selected). These mappers are the single source of truth for that
// translation.

/** Map a raw candidate_scores DB row to the frontend CandidateScoreRow type. */
export function mapScoreRow(s: Record<string, unknown>): CandidateScoreRow {
  return {
    id: s.id as string,
    user_id: s.user_id as string,
    candidate_id: s.candidate_id as string,
    job_profile_id: s.job_profile_id as string,
    score: s.puntaje as number | null,
    strengths: s.fortalezas as string | null,
    flags: s.alertas as string | null,
    reasoning: s.justificacion as string | null,
    status: s.status as CandidateScoreRow['status'],
    error_message: s.error_message as string | null,
    created_at: s.created_at as string,
    updated_at: (s.updated_at as string) ?? (s.created_at as string),
    is_human_reviewed: !!s.is_human_reviewed,
    human_override_score: s.human_override_score as number | null,
    reviewer_notes: s.reviewer_notes as string | null,
    criteria_breakdown: Array.isArray(s.criteria_breakdown)
      ? (s.criteria_breakdown as RequirementEvaluation[])
      : [],
  };
}

/** Map a raw documents DB row to the frontend DocumentRow type. */
// L-5 fix: explicit field-by-field construction instead of unsafe spread cast
export function mapDocumentRow(r: Record<string, unknown>): DocumentRow {
  return {
    id: r.id as string,
    user_id: r.user_id as string,
    file_name: r.file_name as string,
    storage_path: r.storage_path as string,
    thumbnail_path: (r.thumbnail_path as string | null) ?? null,
    status: r.status as DocumentRow['status'],
    campos: (r.campos as CamposCV | null) ?? null,
    selected: !!r.seleccionado,
    stage: (r.stage as PipelineStage) || 'new',
    error_message: (r.error_message as string | null) ?? null,
    job_profile_id: (r.job_profile_id as string | null) ?? null,
    file_hash: (r.file_hash as string | null) ?? null,
    cv_version: (r.cv_version as number | null) ?? 1,
    screening_answers: Array.isArray(r.screening_answers) ? (r.screening_answers as ScreeningAnswer[]) : [],
    security_flags: Array.isArray(r.security_flags) ? (r.security_flags as SecurityFlag[]) : [],
    ocr_used: !!r.ocr_used,
    created_at: r.created_at as string,
    updated_at: (r.updated_at as string) ?? (r.created_at as string),
  };
}

export type CandidateMediaRow = {
  id: string;
  candidate_id: string;
  user_id: string;
  file_name: string;
  storage_path: string;
  media_type: 'photo' | 'video';
  mime_type: string;
  file_size: number;
  created_at: string;
  updated_at: string;
};

/** Map a raw candidate_media DB row to CandidateMediaRow type. */
export function mapCandidateMediaRow(m: Record<string, unknown>): CandidateMediaRow {
  return {
    id: m.id as string,
    candidate_id: m.candidate_id as string,
    user_id: m.user_id as string,
    file_name: m.file_name as string,
    storage_path: m.storage_path as string,
    media_type: (m.media_type as 'photo' | 'video') || 'photo',
    mime_type: (m.mime_type as string) || 'image/jpeg',
    file_size: (m.file_size as number) || 0,
    created_at: m.created_at as string,
    updated_at: (m.updated_at as string) ?? (m.created_at as string),
  };
}


