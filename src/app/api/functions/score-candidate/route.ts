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
    candidateId = typeof body.candidate_id === 'string' ? body.candidate_id.trim() : '';
    jobProfileId = typeof body.job_profile_id === 'string' ? body.job_profile_id.trim() : '';
    force = body.force === true;
    lang = typeof body.lang === 'string' ? body.lang : 'en';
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
      .select('id, user_id, titulo, requisitos, structured_requirements')
      .eq('id', jobProfileId)
      .maybeSingle();

    if (jobErr || !job) {
      return NextResponse.json({ error: 'Job profile not found' }, { status: 404 });
    }
    if (job.user_id !== user.id && role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data: existingScore } = await db
      .from('candidate_scores')
      .select('status, puntaje, updated_at')
      .eq('candidate_id', candidateId)
      .eq('job_profile_id', jobProfileId)
      .maybeSingle();

    const STALE_LOCK_MS = 5 * 60 * 1000;
    const updatedAtMs = existingScore?.updated_at ? Date.parse(existingScore.updated_at as string) : 0;
    const isStaleProcessing = !updatedAtMs || Date.now() - updatedAtMs > STALE_LOCK_MS;

    if (!force && existingScore?.status === 'processing' && !isStaleProcessing) {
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
    if (!hasConfiguredAiKey(aiSettings)) {
      return NextResponse.json(
        { error: 'Missing AI API Key in Settings' },
        { status: 400 }
      );
    }

    const { error: procErr } = await db.from('candidate_scores').upsert(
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
    if (procErr) {
      throw new Error(`DB processing state error: ${procErr.message}`);
    }

    const structured = (job.structured_requirements ?? {}) as {
      mustHave?: string[];
      niceToHave?: string[];
    };
    const mustHave = Array.isArray(structured.mustHave) ? structured.mustHave : [];
    const niceToHave = Array.isArray(structured.niceToHave) ? structured.niceToHave : [];
    const hasStructured = mustHave.length > 0 || niceToHave.length > 0;
    const requirementsBlock = hasStructured
      ? [
          mustHave.length ? `Must-Have:\n- ${mustHave.join('\n- ')}` : '',
          niceToHave.length ? `Nice-to-Have:\n- ${niceToHave.join('\n- ')}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : sanitizeText(job.requisitos);

    const isIt = lang === 'it';
    const responseLanguage = isIt ? 'Italian' : 'English';
    const systemMessage = isIt
      ? 'Sei un assistente professionale per la selezione del personale. Restituisci solo JSON puro, senza markdown.'
      : `You are a professional recruitment assistant evaluating candidate-job fit objectively. Output pure JSON only in ${responseLanguage}.`;

    const prompt = isIt
      ? `Valuta quanto il candidato soddisfa la posizione (0-100). Ignora età, genere e aspetto.
Per ogni requisito, indica stato ("met" | "partial" | "missing"), priorità ("must_have" | "nice_to_have") e una citazione testuale breve dal CV ("evidence").
Rispondi SOLO con JSON:
{"score": <0-100>, "strengths": "<max 2 righe>", "flags": "<lacune o 'Nessuno'>", "reasoning": "<1 riga>", "breakdown": [{"requirement": "<requisito>", "priority": "must_have", "status": "met", "evidence": "<citazione dal CV o 'No evidence found'>"}]}
<job_profile>\nTitolo: ${sanitizeText(job.titulo)}\nRequisiti:\n${sanitizeText(requirementsBlock)}\n</job_profile>
<candidate>\n${sanitizeText(JSON.stringify(doc.campos, null, 2))}\n</candidate>`
      : `Evaluate how well the candidate meets the job requirements (0-100). Ignore age, gender, and appearance.
For each requirement, output status ("met" | "partial" | "missing"), priority ("must_have" | "nice_to_have"), and a short verbatim quote from the CV as "evidence".
Reply ONLY with JSON in ${responseLanguage}:
{"score": <0-100>, "strengths": "<max 2 lines>", "flags": "<gaps or 'None'>", "reasoning": "<1 line>", "breakdown": [{"requirement": "<requirement>", "priority": "must_have", "status": "met", "evidence": "<verbatim CV quote or 'No evidence found'>"}]}
<job_profile>\nTitle: ${sanitizeText(job.titulo)}\nRequirements:\n${sanitizeText(requirementsBlock)}\n</job_profile>
<candidate>\n${sanitizeText(JSON.stringify(doc.campos, null, 2))}\n</candidate>`;

    const { data: result, modelUsed } = await callAiWithFallback<{
      score?: number;
      strengths?: string;
      flags?: string;
      reasoning?: string;
      breakdown?: Array<{
        requirement?: string;
        priority?: string;
        status?: string;
        evidence?: string;
      }>;
    }>(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.2,
      maxTokens: 1024,
    });
    activeModelName = modelUsed;

    const rawScore = Number(result.score);
    const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 0;
    const breakdown = Array.isArray(result.breakdown)
      ? result.breakdown
          .filter((b) => b && typeof b.requirement === 'string')
          .map((b) => ({
            requirement: String(b.requirement),
            priority: b.priority === 'nice_to_have' ? 'nice_to_have' : 'must_have',
            status:
              b.status === 'met' || b.status === 'partial' || b.status === 'missing'
                ? b.status
                : 'partial',
            evidence: typeof b.evidence === 'string' ? b.evidence : '',
          }))
      : [];

    const { error: upsertErr } = await db.from('candidate_scores').upsert(
      {
        user_id: doc.user_id,
        candidate_id: candidateId,
        job_profile_id: jobProfileId,
        puntaje: score,
        fortalezas: result.strengths ?? null,
        alertas: result.flags ?? null,
        justificacion: result.reasoning ?? null,
        criteria_breakdown: breakdown,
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

    return NextResponse.json({ ...result, score });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[score-candidate]', err);
    try {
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
          error_message: 'Scoring failed',
          puntaje: null,
          fortalezas: null,
          alertas: null,
          justificacion: null,
        },
        { onConflict: 'candidate_id,job_profile_id' }
      );
    } catch (logErr) {
      console.error('[score-candidate] failed to persist error state:', logErr);
    }
    return NextResponse.json({ error: 'Failed to score candidate' }, { status: 500 });
  }
}
