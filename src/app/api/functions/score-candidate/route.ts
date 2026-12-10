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
} from '../../../../lib/ai-provider';

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let candidateId = '';
  let jobProfileId = '';
  let force = false;
  let lang = 'en';

  try {
    const body = (await req.json()) as {
      candidate_id?: string;
      job_profile_id?: string;
      force?: boolean;
      lang?: string;
    };
    candidateId = body.candidate_id ?? '';
    jobProfileId = body.job_profile_id ?? '';
    force = body.force === true;
    lang = body.lang ?? 'en';
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!candidateId || !jobProfileId) {
    return NextResponse.json(
      { error: 'candidate_id and job_profile_id are required' },
      { status: 400 }
    );
  }

  const db = getServiceBackend();
  let docOwnerId = user.id;
  let activeModelName = DEFAULT_NVIDIA_MODEL;

  try {
    const { data: doc, error: docErr } = await db
      .from('documents')
      .select('id, user_id, campos')
      .eq('id', candidateId)
      .maybeSingle();

    if (docErr || !doc) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }
    docOwnerId = doc.user_id;

    const role = await getUserProfileRole(user.id);
    if (doc.user_id !== user.id && role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data: job, error: jobErr } = await db
      .from('job_profiles')
      .select('id, titulo, requisitos')
      .eq('id', jobProfileId)
      .maybeSingle();

    if (jobErr || !job) {
      return NextResponse.json({ error: 'Job profile not found' }, { status: 404 });
    }

    const { data: existingScore } = await db
      .from('candidate_scores')
      .select('status, puntaje')
      .eq('candidate_id', candidateId)
      .eq('job_profile_id', jobProfileId)
      .maybeSingle();

    if (existingScore?.status === 'processing') {
      return NextResponse.json(
        { error: 'Score is already being calculated', status: existingScore.status },
        { status: 409 }
      );
    }

    if (!force && existingScore?.status === 'done' && existingScore.puntaje != null) {
      return NextResponse.json({ score: existingScore.puntaje, cached: true });
    }

    const aiSettings = await getUserAiSettings(user.id);
    activeModelName = aiSettings.nvidiaModel;
    if (!aiSettings.nvidiaApiKey && !(aiSettings.amazonEnabled && aiSettings.amazonApiKey)) {
      return NextResponse.json(
        { error: 'Missing AI API Key in Settings' },
        { status: 400 }
      );
    }

    await db.from('candidate_scores').upsert(
      {
        user_id: doc.user_id,
        candidate_id: candidateId,
        job_profile_id: jobProfileId,
        status: 'processing',
        puntaje: null,
        fortalezas: null,
        alertas: null,
        justificacion: null,
        error_message: null,
      },
      { onConflict: 'candidate_id,job_profile_id' }
    );

    const isIt = lang === 'it';
    const responseLanguage = isIt ? 'Italian' : 'English';
    const systemMessage = isIt
      ? 'Sei un assistente professionale per la selezione del personale. Restituisci solo JSON puro, senza markdown.'
      : `You are a professional recruitment assistant evaluating candidate-job fit objectively. Output pure JSON only in ${responseLanguage}.`;

    const prompt = isIt
      ? `Valuta quanto il candidato soddisfa la posizione (0-100). Ignora età, genere e aspetto.
Rispondi SOLO con JSON:
{"score": <0-100>, "strengths": "<max 2 righe>", "flags": "<lacune o 'Nessuno'>", "reasoning": "<1 riga>"}
<job_profile>\nTitolo: ${sanitizeText(job.titulo)}\nRequisiti: ${sanitizeText(job.requisitos)}\n</job_profile>
<candidate>\n${sanitizeText(JSON.stringify(doc.campos, null, 2))}\n</candidate>`
      : `Evaluate how well the candidate meets the job requirements (0-100). Ignore age, gender, and appearance.
Reply ONLY with JSON in ${responseLanguage}:
{"score": <0-100>, "strengths": "<max 2 lines>", "flags": "<gaps or 'None'>", "reasoning": "<1 line>"}
<job_profile>\nTitle: ${sanitizeText(job.titulo)}\nRequirements: ${sanitizeText(job.requisitos)}\n</job_profile>
<candidate>\n${sanitizeText(JSON.stringify(doc.campos, null, 2))}\n</candidate>`;

    const { data: result, modelUsed } = await callAiWithFallback<{
      score?: number;
      strengths?: string;
      flags?: string;
      reasoning?: string;
    }>(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.2,
      maxTokens: 512,
    });
    activeModelName = modelUsed;

    const score = Math.max(0, Math.min(100, Math.round(result.score ?? 0)));

    const { error: upsertErr } = await db.from('candidate_scores').upsert(
      {
        user_id: doc.user_id,
        candidate_id: candidateId,
        job_profile_id: jobProfileId,
        puntaje: score,
        fortalezas: result.strengths ?? null,
        alertas: result.flags ?? null,
        justificacion: result.reasoning ?? null,
        status: 'done',
        error_message: null,
      },
      { onConflict: 'candidate_id,job_profile_id' }
    );
    if (upsertErr) {
      throw new Error(`DB upsert error: ${upsertErr.message}`);
    }

    await db.from('ai_model_logs').insert({
      user_id: user.id,
      candidate_id: candidateId,
      job_profile_id: jobProfileId,
      operation_type: 'scoring',
      status: 'success',
      model_name: activeModelName,
      prompt_version: '1.0',
      parameters: { temperature: 0.2, max_tokens: 512, force_rescore: force },
    });

    return NextResponse.json({ score, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    await db.from('ai_model_logs').insert({
      user_id: user.id,
      candidate_id: candidateId,
      job_profile_id: jobProfileId,
      operation_type: 'scoring',
      status: 'error',
      model_name: activeModelName,
      prompt_version: '1.0',
      parameters: { error: message },
    });
    await db.from('candidate_scores').upsert(
      {
        user_id: docOwnerId,
        candidate_id: candidateId,
        job_profile_id: jobProfileId,
        status: 'error',
        error_message: message,
        puntaje: null,
        fortalezas: null,
        alertas: null,
        justificacion: null,
      },
      { onConflict: 'candidate_id,job_profile_id' }
    );
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
