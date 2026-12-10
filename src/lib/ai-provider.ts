import {
  AI_TIMEOUT_MS,
  AMAZON_NOVA_ENDPOINT,
  AiProvider,
  DEFAULT_AMAZON_MODEL,
  DEFAULT_NVIDIA_MODEL,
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

// Shared OpenAI-compatible JSON completion helper used by both NVIDIA NIM and Amazon Nova.
export async function callOpenAiJson<T = Record<string, unknown>>(
  opts: OpenAiCallOptions
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(opts.endpoint, {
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
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${opts.providerLabel} API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const raw: string = data.choices?.[0]?.message?.content ?? '{}';
  const jsonMatch = raw.match(/\{[\s\S]*\}/);

  if (!jsonMatch) {
    throw new Error('AI response could not be parsed — no JSON object found');
  }

  return JSON.parse(jsonMatch[0]) as T;
}

// Load user AI preferences and keys via service_role, falling back to env defaults.
export async function getUserAiSettings(userId: string): Promise<UserAiSettings> {
  const db = getServiceBackend();
  const { data, error } = await db
    .from('user_settings')
    .select('ai_provider, nvidia_model, nvidia_api_key, amazon_enabled, amazon_model, amazon_api_key')
    .eq('user_id', userId)
    .maybeSingle();

  const envNvidiaKey = process.env.NVIDIA_API_KEY || null;
  const envAmazonKey = process.env.NOVA_API_KEY || null;

  if (error || !data) {
    return {
      aiProvider: AiProvider.NVIDIA,
      nvidiaModel: DEFAULT_NVIDIA_MODEL,
      nvidiaApiKey: envNvidiaKey,
      amazonEnabled: false,
      amazonModel: DEFAULT_AMAZON_MODEL,
      amazonApiKey: envAmazonKey,
    };
  }

  const amazonEnabled = Boolean(data.amazon_enabled);
  const rawProvider = data.ai_provider === AiProvider.AMAZON ? AiProvider.AMAZON : AiProvider.NVIDIA;
  const aiProvider = rawProvider === AiProvider.AMAZON && amazonEnabled
    ? AiProvider.AMAZON
    : AiProvider.NVIDIA;

  return {
    aiProvider,
    nvidiaModel: data.nvidia_model || DEFAULT_NVIDIA_MODEL,
    nvidiaApiKey: data.nvidia_api_key || envNvidiaKey,
    amazonEnabled,
    amazonModel: data.amazon_model || DEFAULT_AMAZON_MODEL,
    amazonApiKey: data.amazon_api_key || envAmazonKey,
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
    };
  }

  return {
    provider: AiProvider.NVIDIA,
    endpoint: NVIDIA_ENDPOINT,
    apiKey: settings.nvidiaApiKey,
    model: settings.nvidiaModel,
    label: 'NVIDIA',
  };
}

// Execute AI JSON completion using the active provider, falling back to the secondary option on failure.
export async function callAiWithFallback<T = Record<string, unknown>>(
  settings: UserAiSettings,
  opts: AiJsonOptions
): Promise<AiJsonResult<T>> {
  const primary = buildProviderTarget(settings.aiProvider, settings);
  const secondaryProvider =
    settings.aiProvider === AiProvider.NVIDIA ? AiProvider.AMAZON : AiProvider.NVIDIA;
  const canUseSecondary =
    secondaryProvider === AiProvider.AMAZON
      ? settings.amazonEnabled && Boolean(settings.amazonApiKey)
      : Boolean(settings.nvidiaApiKey);

  if (!primary.apiKey) {
    if (!canUseSecondary) {
      throw new Error(`Missing ${primary.label} API Key in Settings`);
    }

    const secondary = buildProviderTarget(secondaryProvider, settings);
    const data = await callOpenAiJson<T>({
      ...opts,
      endpoint: secondary.endpoint,
      apiKey: secondary.apiKey as string,
      model: secondary.model,
      providerLabel: secondary.label,
    });

    return { data, modelUsed: secondary.model, providerUsed: secondary.provider };
  }

  try {
    const data = await callOpenAiJson<T>({
      ...opts,
      endpoint: primary.endpoint,
      apiKey: primary.apiKey,
      model: primary.model,
      providerLabel: primary.label,
    });

    return { data, modelUsed: primary.model, providerUsed: primary.provider };
  } catch (primaryErr) {
    if (!canUseSecondary) {
      throw primaryErr;
    }

    const secondary = buildProviderTarget(secondaryProvider, settings);
    const data = await callOpenAiJson<T>({
      ...opts,
      endpoint: secondary.endpoint,
      apiKey: secondary.apiKey as string,
      model: secondary.model,
      providerLabel: secondary.label,
    });

    return { data, modelUsed: secondary.model, providerUsed: secondary.provider };
  }
}
