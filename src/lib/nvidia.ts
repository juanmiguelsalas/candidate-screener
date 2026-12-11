import {
  DEFAULT_NVIDIA_MODEL,
  NVIDIA_ENDPOINT,
} from './ai-models';
import { callOpenAiJson } from './ai-provider';
import { getServiceBackend } from './server-auth';

export { DEFAULT_NVIDIA_MODEL };

export function sanitizeText(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\u200B-\u200D\uFEFF]/g, '')
    .replace(/```/g, "'''")
    .replace(/<\/?(cv_text|job_profile|candidate|system|assistant|user)[^>]*>/gi, '')
    .replace(/\[\/?(INST|SYS)\]|<\|im_start\|>|<\|im_end\|>/gi, '')
    .trim();
}

export async function getUserNvidiaKey(userId: string): Promise<string | null> {
  const db = getServiceBackend();
  const { data, error } = await db
    .from('user_settings')
    .select('nvidia_api_key')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data?.nvidia_api_key) {
    return process.env.NVIDIA_API_KEY || null;
  }

  return data.nvidia_api_key;
}

type NvidiaCallOptions = {
  apiKey: string;
  model?: string;
  systemMessage: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
};

export async function callNvidiaJson<T = Record<string, unknown>>(
  opts: NvidiaCallOptions
): Promise<T> {
  return callOpenAiJson<T>({
    endpoint: NVIDIA_ENDPOINT,
    apiKey: opts.apiKey,
    model: opts.model ?? DEFAULT_NVIDIA_MODEL,
    providerLabel: 'NVIDIA',
    systemMessage: opts.systemMessage,
    prompt: opts.prompt,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
  });
}
