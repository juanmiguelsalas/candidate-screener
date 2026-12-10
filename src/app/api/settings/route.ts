import { NextResponse } from 'next/server';
import {
  AiProvider,
  DEFAULT_AMAZON_MODEL,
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
}

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getServiceBackend();
  const { data, error } = await db
    .from('user_settings')
    .select('ai_provider, nvidia_model, nvidia_api_key, amazon_enabled, amazon_model, amazon_api_key')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({
      ai_provider: AiProvider.NVIDIA,
      nvidia_model: DEFAULT_NVIDIA_MODEL,
      has_nvidia_key: false,
      amazon_enabled: false,
      amazon_model: DEFAULT_AMAZON_MODEL,
      has_amazon_key: false,
    });
  }

  return NextResponse.json({
    ai_provider: data.ai_provider || AiProvider.NVIDIA,
    nvidia_model: data.nvidia_model || DEFAULT_NVIDIA_MODEL,
    has_nvidia_key: Boolean(data.nvidia_api_key),
    amazon_enabled: Boolean(data.amazon_enabled),
    amazon_model: data.amazon_model || DEFAULT_AMAZON_MODEL,
    has_amazon_key: Boolean(data.amazon_api_key),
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
  const aiProvider =
    body.ai_provider === AiProvider.AMAZON && amazonEnabled
      ? AiProvider.AMAZON
      : AiProvider.NVIDIA;

  const payload: Record<string, unknown> = {
    user_id: user.id,
    ai_provider: aiProvider,
    nvidia_model: body.nvidia_model || DEFAULT_NVIDIA_MODEL,
    amazon_enabled: amazonEnabled,
    amazon_model: body.amazon_model || DEFAULT_AMAZON_MODEL,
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

  const db = getServiceBackend();
  const { error } = await db
    .from('user_settings')
    .upsert(payload, { onConflict: 'user_id' });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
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
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
