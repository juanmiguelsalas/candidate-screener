import { getServiceBackend } from './server-auth';

export enum AiOperationType {
  CLASSIFICATION = 'classification',
  PUBLIC_CLASSIFICATION = 'public_classification',
  SCORING = 'scoring',
  SEMANTIC_SEARCH = 'semantic_search',
  INTERVIEW_QUESTIONS = 'interview_questions',
}

export enum AiLogStatus {
  SUCCESS = 'success',
  ERROR = 'error',
}

export interface AiLogEntry {
  userId: string;
  candidateId?: string | null;
  jobProfileId?: string | null;
  operationType: AiOperationType;
  status: AiLogStatus;
  modelName: string;
  promptVersion: string;
  parameters?: Record<string, unknown>;
}

/** Records an AI operation in public.ai_model_logs for EU AI Act Art. 12 traceability. */
export async function logAiOperation(
  db: ReturnType<typeof getServiceBackend>,
  entry: AiLogEntry
): Promise<void> {
  try {
    const { error } = await db.from('ai_model_logs').insert({
      user_id: entry.userId,
      candidate_id: entry.candidateId ?? null,
      job_profile_id: entry.jobProfileId ?? null,
      operation_type: entry.operationType,
      status: entry.status,
      model_name: entry.modelName,
      prompt_version: entry.promptVersion,
      parameters: entry.parameters ?? {},
    });
    if (error) {
      console.error('[ai-logging] Failed to write ai_model_logs:', error.message);
    }
  } catch (err) {
    console.error('[ai-logging] Failed to write ai_model_logs:', err);
  }
}
