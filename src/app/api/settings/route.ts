import { NextResponse } from 'next/server';
import {
  AiProvider,
  DEFAULT_AMAZON_MODEL,
  DEFAULT_MISTRAL_MODEL,
  DEFAULT_NVIDIA_MODEL,
} from '../../../lib/ai-models';
import { getServiceBackend, requireSessionUser } from '../../../lib/server-auth';

interface SaveSettingsBody {
  ai_provider?: string;
  nvidia_model?: string;
  nvidia_api_key?: string | null;
  amazon_enabled?: boolean;
  amazon_model?: string;
  amazon_api_key?: string | null;
  mistral_enabled?: boolean;
  mistral_model?: string;
  mistral_api_key?: string | null;
  eu_ai_only?: boolean;
}

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getServiceBackend();
  const { data, error } = await db
    .from('user_settings')
    .select(
      'ai_provider, nvidia_model, nvidia_api_key, amazon_enabled, amazon_model, amazon_api_key, mistral_enabled, mistral_model, mistral_api_key, eu_ai_only'
    )
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[settings:GET]', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({
      ai_provider: AiProvider.NVIDIA,
      nvidia_model: DEFAULT_NVIDIA_MODEL,
      has_nvidia_key: false,
      amazon_enabled: false,
      amazon_model: DEFAULT_AMAZON_MODEL,
      has_amazon_key: false,
      mistral_enabled: false,
      mistral_model: DEFAULT_MISTRAL_MODEL,
      has_mistral_key: false,
      eu_ai_only: false,
    });
  }

  return NextResponse.json({
    ai_provider: data.ai_provider || AiProvider.NVIDIA,
    nvidia_model: data.nvidia_model || DEFAULT_NVIDIA_MODEL,
    has_nvidia_key: Boolean(data.nvidia_api_key),
    amazon_enabled: Boolean(data.amazon_enabled),
    amazon_model: data.amazon_model || DEFAULT_AMAZON_MODEL,
    has_amazon_key: Boolean(data.amazon_api_key),
    mistral_enabled: Boolean(data.mistral_enabled),
    mistral_model: data.mistral_model || DEFAULT_MISTRAL_MODEL,
    has_mistral_key: Boolean(data.mistral_api_key),
    eu_ai_only: Boolean(data.eu_ai_only),
  });
}

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: SaveSettingsBody;
  try {
    body = (await req.json()) as SaveSettingsBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const amazonEnabled = Boolean(body.amazon_enabled);
  const mistralEnabled = Boolean(body.mistral_enabled);
  const euAiOnly = Boolean(body.eu_ai_only);

  let aiProvider = AiProvider.NVIDIA;
  if (body.ai_provider === AiProvider.AMAZON && amazonEnabled && !euAiOnly) {
    aiProvider = AiProvider.AMAZON;
  } else if (body.ai_provider === AiProvider.MISTRAL && mistralEnabled) {
    aiProvider = AiProvider.MISTRAL;
  } else if (euAiOnly && mistralEnabled) {
    aiProvider = AiProvider.MISTRAL;
  }

  const payload: Record<string, unknown> = {
    user_id: user.id,
    ai_provider: aiProvider,
    nvidia_model: body.nvidia_model || DEFAULT_NVIDIA_MODEL,
    amazon_enabled: amazonEnabled,
    amazon_model: body.amazon_model || DEFAULT_AMAZON_MODEL,
    mistral_enabled: mistralEnabled,
    mistral_model: body.mistral_model || DEFAULT_MISTRAL_MODEL,
    eu_ai_only: euAiOnly,
    updated_at: new Date().toISOString(),
  };

  const trimmedNvidia = typeof body.nvidia_api_key === 'string' ? body.nvidia_api_key.trim() : '';
  if (trimmedNvidia) {
    payload.nvidia_api_key = trimmedNvidia;
  }

  const trimmedAmazon = typeof body.amazon_api_key === 'string' ? body.amazon_api_key.trim() : '';
  if (trimmedAmazon) {
    payload.amazon_api_key = trimmedAmazon;
  }

  const trimmedMistral = typeof body.mistral_api_key === 'string' ? body.mistral_api_key.trim() : '';
  if (trimmedMistral) {
    payload.mistral_api_key = trimmedMistral;
  }

  const db = getServiceBackend();
  const { error } = await db
    .from('user_settings')
    .upsert(payload, { onConflict: 'user_id' });

  if (error) {
    console.error('[settings:POST]', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getServiceBackend();
  const { error } = await db
    .from('user_settings')
    .delete()
    .eq('user_id', user.id);

  if (error) {
    console.error('[settings:DELETE]', error);
    return NextResponse.json({ error: 'Failed to delete settings' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
