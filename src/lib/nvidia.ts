import { getServiceBackend } from './server-auth';

export const DEFAULT_NVIDIA_MODEL =
  process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-bolt-e4b';
const NVIDIA_TIMEOUT_MS = 30_000;

export function sanitizeText(input: string): string {
  return input
    .replace(/```/g, "'''")
    .replace(/<\/?(cv_text|job_profile|candidate)[^>]*>/gi, '')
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
    return null;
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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NVIDIA_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model ?? DEFAULT_NVIDIA_MODEL,
        messages: [
          { role: 'system', content: opts.systemMessage },
          { role: 'user', content: opts.prompt },
        ],
        temperature: opts.temperature,
        max_tokens: opts.maxTokens,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`NVIDIA API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const raw: string = data.choices?.[0]?.message?.content ?? '{}';
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('AI response could not be parsed — no JSON object found');
  }
  return JSON.parse(jsonMatch[0]) as T;
}
