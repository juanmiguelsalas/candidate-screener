import {
  AI_PROVIDER_META,
  AI_TIMEOUT_MS,
  AMAZON_NOVA_ENDPOINT,
  AiProvider,
  DEFAULT_AMAZON_MODEL,
  DEFAULT_MISTRAL_MODEL,
  DEFAULT_NVIDIA_MODEL,
  MISTRAL_ENDPOINT,
  NVIDIA_ENDPOINT,
} from './ai-models';
import { getServiceBackend } from './server-auth';

export interface UserAiSettings {
  aiProvider: AiProvider;
  nvidiaModel: string;
  nvidiaApiKey: string | null;
  amazonEnabled: boolean;
  amazonModel: string;
  amazonApiKey: string | null;
  mistralEnabled: boolean;
  mistralModel: string;
  mistralApiKey: string | null;
  euAiOnly: boolean;
}

export interface AiJsonOptions {
  systemMessage: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
}

export interface AiJsonResult<T> {
  data: T;
  modelUsed: string;
  providerUsed: AiProvider;
}

export interface OpenAiCallOptions extends AiJsonOptions {
  endpoint: string;
  apiKey: string;
  model: string;
  providerLabel: string;
}

function extractFirstJsonObject(raw: string): string | null {
  const start = raw.indexOf('{');
  if (start === -1) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }
  return null;
}

// Shared OpenAI-compatible JSON completion helper used by both NVIDIA NIM and Amazon Nova.
export async function callOpenAiJson<T = Record<string, unknown>>(
  opts: OpenAiCallOptions
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch(opts.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: 'system', content: opts.systemMessage },
          { role: 'user', content: opts.prompt },
        ],
        temperature: opts.temperature,
        max_tokens: opts.maxTokens,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      const err = new Error(`${opts.providerLabel} API error ${res.status}: ${errText}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const raw = (data.choices?.[0]?.message?.content as string | undefined)?.trim() || '';
    const jsonText = extractFirstJsonObject(raw);

    if (!jsonText) {
      throw new Error('AI response could not be parsed — no JSON object found');
    }

    try {
      return JSON.parse(jsonText) as T;
    } catch (parseErr) {
      throw new Error(
        `AI response contained invalid JSON: ${parseErr instanceof Error ? parseErr.message : 'parse error'}`
      );
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

// Check whether at least one usable AI provider key is configured for current settings.
export function hasConfiguredAiKey(settings: UserAiSettings): boolean {
  const candidates = getOrderedTargets(settings);
  return candidates.some((target) => Boolean(target.apiKey));
}

// Load user AI preferences and keys via service_role, falling back to env defaults.
export async function getUserAiSettings(userId: string): Promise<UserAiSettings> {
  const db = getServiceBackend();
  const { data, error } = await db
    .from('user_settings')
    .select(
      'ai_provider, nvidia_model, nvidia_api_key, amazon_enabled, amazon_model, amazon_api_key, mistral_enabled, mistral_model, mistral_api_key, eu_ai_only'
    )
    .eq('user_id', userId)
    .maybeSingle();

  const envNvidiaKey = process.env.NVIDIA_API_KEY || null;
  const envAmazonKey = process.env.NOVA_API_KEY || null;
  const envMistralKey = process.env.MISTRAL_API_KEY || null;

  if (error) {
    throw new Error(`Failed to load AI settings: ${error.message}`);
  }

  if (!data) {
    return {
      aiProvider: AiProvider.NVIDIA,
      nvidiaModel: DEFAULT_NVIDIA_MODEL,
      nvidiaApiKey: envNvidiaKey,
      amazonEnabled: false,
      amazonModel: DEFAULT_AMAZON_MODEL,
      amazonApiKey: envAmazonKey,
      mistralEnabled: false,
      mistralModel: DEFAULT_MISTRAL_MODEL,
      mistralApiKey: envMistralKey,
      euAiOnly: false,
    };
  }

  const amazonEnabled = Boolean(data.amazon_enabled);
  const mistralEnabled = Boolean(data.mistral_enabled);
  const euAiOnly = Boolean(data.eu_ai_only);

  let aiProvider = AiProvider.NVIDIA;
  if (data.ai_provider === AiProvider.AMAZON && amazonEnabled) {
    aiProvider = AiProvider.AMAZON;
  } else if (data.ai_provider === AiProvider.MISTRAL && mistralEnabled) {
    aiProvider = AiProvider.MISTRAL;
  }

  return {
    aiProvider,
    nvidiaModel: data.nvidia_model || DEFAULT_NVIDIA_MODEL,
    nvidiaApiKey: data.nvidia_api_key || envNvidiaKey,
    amazonEnabled,
    amazonModel: data.amazon_model || DEFAULT_AMAZON_MODEL,
    amazonApiKey: data.amazon_api_key || envAmazonKey,
    mistralEnabled,
    mistralModel: data.mistral_model || DEFAULT_MISTRAL_MODEL,
    mistralApiKey: data.mistral_api_key || envMistralKey,
    euAiOnly,
  };
}

function buildProviderTarget(provider: AiProvider, settings: UserAiSettings) {
  if (provider === AiProvider.AMAZON) {
    return {
      provider: AiProvider.AMAZON,
      endpoint: AMAZON_NOVA_ENDPOINT,
      apiKey: settings.amazonApiKey,
      model: settings.amazonModel,
      label: 'Amazon Nova',
      isEuHosted: AI_PROVIDER_META[AiProvider.AMAZON].isEuHosted,
    };
  }

  if (provider === AiProvider.MISTRAL) {
    return {
      provider: AiProvider.MISTRAL,
      endpoint: MISTRAL_ENDPOINT,
      apiKey: settings.mistralApiKey,
      model: settings.mistralModel,
      label: 'Mistral AI',
      isEuHosted: AI_PROVIDER_META[AiProvider.MISTRAL].isEuHosted,
    };
  }

  return {
    provider: AiProvider.NVIDIA,
    endpoint: NVIDIA_ENDPOINT,
    apiKey: settings.nvidiaApiKey,
    model: settings.nvidiaModel,
    label: 'NVIDIA',
    isEuHosted: AI_PROVIDER_META[AiProvider.NVIDIA].isEuHosted,
  };
}

function getOrderedTargets(settings: UserAiSettings) {
  const available: ReturnType<typeof buildProviderTarget>[] = [];
  const pushIfEnabled = (p: AiProvider) => {
    if (p === AiProvider.AMAZON && !settings.amazonEnabled) {
      return;
    }
    if (p === AiProvider.MISTRAL && !settings.mistralEnabled) {
      return;
    }
    const target = buildProviderTarget(p, settings);
    if (settings.euAiOnly && !target.isEuHosted) {
      return;
    }
    available.push(target);
  };

  pushIfEnabled(settings.aiProvider);
  for (const p of [AiProvider.MISTRAL, AiProvider.NVIDIA, AiProvider.AMAZON]) {
    if (p !== settings.aiProvider) {
      pushIfEnabled(p);
    }
  }
  return available;
}

// Execute AI JSON completion using the active provider, falling back to eligible secondary options.
export async function callAiWithFallback<T = Record<string, unknown>>(
  settings: UserAiSettings,
  opts: AiJsonOptions
): Promise<AiJsonResult<T>> {
  const targets = getOrderedTargets(settings);
  if (targets.length === 0) {
    throw new Error(
      'EU AI Restriction Mode is enabled, but no EU-hosted AI provider (Mistral AI) is enabled.'
    );
  }

  const keyedTargets = targets.filter((t) => Boolean(t.apiKey));
  if (keyedTargets.length === 0) {
    throw new Error(`Missing ${targets[0].label} API Key in Settings`);
  }

  let lastErr: unknown = null;
  for (const target of keyedTargets) {
    try {
      const data = await callOpenAiJson<T>({
        ...opts,
        endpoint: target.endpoint,
        apiKey: target.apiKey as string,
        model: target.model,
        providerLabel: target.label,
      });
      return { data, modelUsed: target.model, providerUsed: target.provider };
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number })?.status;
      console.warn(`[ai-provider] ${target.label} failed:`, err instanceof Error ? err.message : err);
      // Do not fall back on non-retryable client/auth errors (400, 401, 403, 404)
      if (status && status >= 400 && status < 500 && status !== 429) {
        break;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('All configured AI providers failed');
}
