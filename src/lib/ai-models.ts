export enum AiProvider {
  NVIDIA = 'nvidia',
  AMAZON = 'amazon',
  MISTRAL = 'mistral',
}

export interface AiModelOption {
  id: string;
  label: string;
}

export interface AiProviderMeta {
  isEuHosted: boolean;
  regionLabel: string;
}

export const DEFAULT_NVIDIA_MODEL =
  process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-bolt-e4b';

export const DEFAULT_AMAZON_MODEL =
  process.env.AMAZON_MODEL || 'nova-2-lite-v1';

export const DEFAULT_MISTRAL_MODEL =
  process.env.MISTRAL_MODEL || 'mistral-small-latest';

// Curated free-tier chat models on NVIDIA NIM (integrate.api.nvidia.com).
export const FREE_NVIDIA_MODELS: readonly AiModelOption[] = [
  { id: 'nvidia/nemotron-3.5-bolt-e4b', label: 'NVIDIA Nemotron 3.5 Bolt E4B (Default)' },
  { id: 'meta/llama-3.3-70b-instruct', label: 'Meta Llama 3.3 70B Instruct' },
  { id: 'deepseek-ai/deepseek-r1', label: 'DeepSeek R1' },
  { id: 'qwen/qwen2.5-72b-instruct', label: 'Qwen 2.5 72B Instruct' },
  { id: 'mistralai/mistral-large-2-instruct', label: 'Mistral Large 2 Instruct' },
];

// Amazon Nova models on nova.amazon.com/dev (OpenAI-compatible free developer tier).
export const AMAZON_NOVA_MODELS: readonly AiModelOption[] = [
  { id: 'nova-2-lite-v1', label: 'Amazon Nova 2 Lite (Default)' },
  { id: 'nova-2-pro-v1', label: 'Amazon Nova 2 Pro' },
  { id: 'nova-micro-v1', label: 'Amazon Nova Micro' },
  { id: 'nova-lite-v1', label: 'Amazon Nova Lite' },
  { id: 'nova-pro-v1', label: 'Amazon Nova Pro' },
];

// Mistral AI models hosted in France (EU).
export const MISTRAL_MODELS: readonly AiModelOption[] = [
  { id: 'mistral-small-latest', label: 'Mistral Small Latest (Default)' },
  { id: 'mistral-medium-latest', label: 'Mistral Medium Latest' },
  { id: 'mistral-large-latest', label: 'Mistral Large Latest' },
  { id: 'open-mistral-nemo', label: 'Open Mistral Nemo' },
];

export const NVIDIA_ENDPOINT =
  process.env.NVIDIA_ENDPOINT || 'https://integrate.api.nvidia.com/v1/chat/completions';
export const AMAZON_NOVA_ENDPOINT =
  process.env.AMAZON_NOVA_ENDPOINT || 'https://api.nova.amazon.com/v1/chat/completions';
export const MISTRAL_ENDPOINT =
  process.env.MISTRAL_ENDPOINT || 'https://api.mistral.ai/v1/chat/completions';

export const AI_PROVIDER_META: Record<AiProvider, AiProviderMeta> = {
  [AiProvider.NVIDIA]: {
    isEuHosted: false,
    regionLabel: 'Non-EU (US)',
  },
  [AiProvider.AMAZON]: {
    isEuHosted: false,
    regionLabel: 'Non-EU (US)',
  },
  [AiProvider.MISTRAL]: {
    isEuHosted: true,
    regionLabel: 'EU (France)',
  },
};

export const AI_TIMEOUT_MS = 30_000;
