import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import {
  DEFAULT_NVIDIA_MODEL,
  sanitizeText,
} from '../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../lib/ai-provider';

const TEXT_LIMIT = 14_000;

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let documentId = '';
  let text = '';
  let lang = 'en';
  let includeTravelData = false;

  try {
    const body = (await req.json()) as {
      document_id?: string;
      text?: string;
      lang?: string;
      include_travel_data?: boolean;
    };
    documentId = typeof body.document_id === 'string' ? body.document_id.trim() : '';
    text = typeof body.text === 'string' ? body.text : '';
    lang = typeof body.lang === 'string' ? body.lang : 'en';
    includeTravelData = body.include_travel_data === true;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!documentId || !text) {
    return NextResponse.json({ error: 'document_id and text are required' }, { status: 400 });
  }

  const db = getServiceBackend();
  const { data: doc, error: docErr } = await db
    .from('documents')
    .select('id, user_id')
    .eq('id', documentId)
    .maybeSingle();

  if (docErr || !doc) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  const role = await getUserProfileRole(user.id);
  if (doc.user_id !== user.id && role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let activeModelName = DEFAULT_NVIDIA_MODEL;

  try {
    const aiSettings = await getUserAiSettings(user.id);
    activeModelName = aiSettings.nvidiaModel;
    if (!hasConfiguredAiKey(aiSettings)) {
      return NextResponse.json(
        { error: 'Missing AI API Key in Settings' },
        { status: 400 }
      );
    }

    const truncated = text.length > TEXT_LIMIT;
    const sanitizedText = sanitizeText(text.slice(0, TEXT_LIMIT));
    const isIt = lang === 'it';

    const systemMessage = isIt
      ? `Sei un assistente professionale per l'estrazione dei dati dai CV. Restituisci solo JSON non formattato, senza markdown, senza blocchi di codice.`
      : `You are a professional CV/resume data extraction assistant. Output raw JSON only, no markdown, no code fences, no explanation.`;

    const travelSchema = includeTravelData
      ? isIt
        ? `  "passport": "string o null",\n  "age": number o null,`
        : `  "passport": "string or null",\n  "age": number or null,`
      : `  "passport": null,\n  "age": null,`;

    const prompt = isIt
      ? `Estrai dal CV dentro <cv_text> un oggetto JSON con queste chiavi:
{
  "fullName": "string",
  "email": "string o null",
  "phone": "string o null",
${travelSchema}
  "yearsExperience": number,
  "educationLevel": "High School | Technical | Bachelor's | Master's | Doctorate | null",
  "skills": ["array di stringhe"],
  "summary": "string (2-3 frasi in italiano)"
}
${includeTravelData ? '' : 'passport e age DEVONO essere null (GDPR).'}
<cv_text>\n${sanitizedText}\n</cv_text>`
      : `Extract from the CV inside <cv_text> a JSON object with these keys:
{
  "fullName": "string",
  "email": "string or null",
  "phone": "string or null",
${travelSchema}
  "yearsExperience": number,
  "educationLevel": "High School | Technical | Bachelor's | Master's | Doctorate | null",
  "skills": ["array of strings"],
  "summary": "string (2-3 sentences in English)"
}
${includeTravelData ? '' : 'passport and age MUST be null (GDPR).'}
<cv_text>\n${sanitizedText}\n</cv_text>`;

    const { data: parsed, modelUsed } = await callAiWithFallback<Record<string, unknown>>(
      aiSettings,
      {
        systemMessage,
        prompt,
        temperature: 0.1,
        maxTokens: 1024,
      }
    );
    activeModelName = modelUsed;

    const toStr = (v: unknown): string | null => (typeof v === 'string' ? v.trim() : null);
    const toNumOrNull = (v: unknown): number | null => {
      if (v === undefined || v === null) return null;
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
    };
    const skillsRaw = parsed.skills ?? [];
    const skills = Array.isArray(skillsRaw)
      ? skillsRaw.filter((s): s is string => typeof s === 'string')
      : [];

    const campos = {
      fullName: toStr(parsed.fullName),
      email: toStr(parsed.email),
      phone: toStr(parsed.phone),
      passport: includeTravelData ? toStr(parsed.passport) : null,
      age: includeTravelData ? toNumOrNull(parsed.age) : null,
      yearsExperience: toNumOrNull(parsed.yearsExperience),
      educationLevel: toStr(parsed.educationLevel),
      skills,
      summary: toStr(parsed.summary),
    };

    const { error: updateErr } = await db
      .from('documents')
      .update({ campos, status: 'done' })
      .eq('id', documentId);
    if (updateErr) {
      throw new Error(`DB update error: ${updateErr.message}`);
    }

    await db.from('ai_model_logs').insert({
      user_id: user.id,
      candidate_id: documentId,
      operation_type: 'classification',
      status: 'success',
      model_name: activeModelName,
      prompt_version: includeTravelData ? '2.0-travel' : '2.0-gdpr-minimized',
      parameters: { includeTravelData, truncated, textLength: text.length },
    });

    return NextResponse.json({ campos, truncated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[classify-document]', err);
    try {
      await db
        .from('documents')
        .update({ status: 'error', error_message: 'Classification failed' })
        .eq('id', documentId);
      await db.from('ai_model_logs').insert({
        user_id: user.id,
        candidate_id: documentId,
        operation_type: 'classification',
        status: 'error',
        model_name: activeModelName,
        prompt_version: '2.0-gdpr',
        parameters: { error: message },
      });
    } catch (logErr) {
      console.error('[classify-document] failed to persist error state:', logErr);
    }
    return NextResponse.json({ error: 'Failed to classify document' }, { status: 500 });
  }
}
