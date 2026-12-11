import { NextResponse } from 'next/server';
import {
  getServiceBackend,
  getUserProfileRole,
  requireSessionUser,
} from '../../../../lib/server-auth';
import { sanitizeText } from '../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../lib/ai-provider';
import { AiLogStatus, AiOperationType, logAiOperation } from '../../../../lib/ai-logging';

const STAGE_PRIORITY: Record<string, number> = {
  offer: 6,
  interview: 5,
  phone_screen: 4,
  reviewed: 3,
  new: 2,
  hired: 1,
  rejected: 1,
};

const MAX_POOL_CANDIDATES = 30;
const MIN_RELEVANCE = 2;

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    action?: 'search' | 'import';
    job_profile_id?: string;
    candidate_ids?: string[];
    limit?: number;
    lang?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const jobProfileId = typeof body.job_profile_id === 'string' ? body.job_profile_id.trim() : '';
  if (!jobProfileId) {
    return NextResponse.json({ error: 'job_profile_id is required' }, { status: 400 });
  }

  const db = getServiceBackend();
  const role = await getUserProfileRole(user.id);
  const isAdmin = role === 'admin';

  // Strict owner || admin check on target job_profile_id
  const { data: targetJob, error: targetJobErr } = await db
    .from('job_profiles')
    .select('id, user_id, titulo, requisitos')
    .eq('id', jobProfileId)
    .maybeSingle();

  if (targetJobErr || !targetJob) {
    return NextResponse.json({ error: 'Job profile not found' }, { status: 404 });
  }
  if (!isAdmin && targetJob.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (body.action === 'import') {
    const ids = Array.isArray(body.candidate_ids)
      ? body.candidate_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'candidate_ids is required' }, { status: 400 });
    }

    let srcQuery = db
      .from('documents')
      .select(
        'id, user_id, file_name, storage_path, thumbnail_path, campos, file_hash, cv_version, security_flags, ocr_used'
      )
      .in('id', ids);

    if (!isAdmin) {
      srcQuery = srcQuery.eq('user_id', user.id);
    }

    const { data: sources, error: srcErr } = await srcQuery;

    if (srcErr || !sources) {
      console.error('[rediscover-candidates] load sources failed:', srcErr);
      return NextResponse.json({ error: 'Failed to load candidates' }, { status: 500 });
    }
    if (!isAdmin && sources.length !== ids.length) {
      return NextResponse.json({ error: 'Forbidden: some candidates are not owned by you' }, { status: 403 });
    }

    const rowsToInsert = sources.map((src) => ({
      user_id: user.id,
      job_profile_id: jobProfileId,
      file_name: src.file_name,
      storage_path: src.storage_path,
      thumbnail_path: src.thumbnail_path,
      status: 'done',
      stage: 'new',
      campos: src.campos,
      seleccionado: false,
      file_hash: src.file_hash,
      cv_version: src.cv_version ?? 1,
      security_flags: src.security_flags ?? [],
      ocr_used: !!src.ocr_used,
    }));

    const { data: inserted, error: insErr } = await db
      .from('documents')
      .insert(rowsToInsert)
      .select('id');

    if (insErr) {
      console.error('[rediscover-candidates] import failed:', insErr);
      return NextResponse.json({ error: 'Failed to import candidates' }, { status: 500 });
    }

    return NextResponse.json({ importedCount: inserted?.length ?? 0 });
  }

  // Default action: 'search'
  const job = targetJob;

  let aiSettings;
  try {
    aiSettings = await getUserAiSettings(user.id);
  } catch (err: unknown) {
    console.error('[rediscover-candidates] settings lookup failed:', err);
    return NextResponse.json({ error: 'Failed to load AI settings' }, { status: 500 });
  }
  if (!hasConfiguredAiKey(aiSettings)) {
    return NextResponse.json({ error: 'Missing AI API Key in Settings' }, { status: 400 });
  }

  // Load existing hashes/emails in target job to avoid suggesting duplicates.
  const { data: existingDocs, error: existingErr } = await db
    .from('documents')
    .select('file_hash, campos')
    .eq('job_profile_id', jobProfileId);
  if (existingErr) {
    console.error('[rediscover-candidates] existing docs query failed:', existingErr);
    return NextResponse.json({ error: 'Failed to check existing candidates' }, { status: 500 });
  }

  const existingHashes = new Set(
    (existingDocs ?? []).map((d) => d.file_hash).filter((h): h is string => !!h)
  );
  const existingEmails = new Set(
    (existingDocs ?? [])
      .map((d) => ((d.campos as { email?: string } | null)?.email ?? '').toLowerCase().trim())
      .filter(Boolean)
  );

  let poolQuery = db
    .from('documents')
    .select('id, file_name, job_profile_id, stage, file_hash, campos, created_at')
    .eq('status', 'done')
    .neq('job_profile_id', jobProfileId)
    .limit(120);

  if (!isAdmin) {
    poolQuery = poolQuery.eq('user_id', user.id);
  }

  const { data: poolDocs, error: poolErr } = await poolQuery;

  if (poolErr) {
    return NextResponse.json({ error: poolErr.message }, { status: 500 });
  }

  const deduped = new Map<string, (typeof poolDocs)[number]>();
  for (const doc of poolDocs ?? []) {
    if (!doc.campos) continue;
    if (doc.file_hash && existingHashes.has(doc.file_hash)) continue;
    const email = ((doc.campos as { email?: string }).email ?? '').toLowerCase().trim();
    if (email && existingEmails.has(email)) continue;

    const dedupeKey = doc.file_hash || email || doc.id;
    const prev = deduped.get(dedupeKey);
    const curPri = STAGE_PRIORITY[doc.stage] ?? 0;
    const prevPri = prev ? STAGE_PRIORITY[prev.stage] ?? 0 : -1;
    if (!prev || curPri > prevPri) {
      deduped.set(dedupeKey, doc);
    }
  }

  const candidates = Array.from(deduped.values())
    .sort((a, b) => (STAGE_PRIORITY[b.stage] ?? 0) - (STAGE_PRIORITY[a.stage] ?? 0))
    .slice(0, MAX_POOL_CANDIDATES);

  if (candidates.length === 0) {
    return NextResponse.json({ matches: [] });
  }

  const compactPool = candidates.map((c) => {
    const campos = c.campos as {
      fullName?: string;
      yearsExperience?: number;
      educationLevel?: string;
      skills?: string[];
      summary?: string;
    };
    return {
      id: c.id,
      name: campos.fullName || c.file_name,
      stage: c.stage,
      yearsExperience: campos.yearsExperience ?? null,
      educationLevel: campos.educationLevel ?? null,
      skills: campos.skills ?? [],
      summary: campos.summary ?? '',
    };
  });

  const isIt = body.lang === 'it';
  const responseLanguage = isIt ? 'Italian' : 'English';
  const systemMessage = isIt
    ? 'Sei un assistente per il talent rediscovery. Restituisci solo JSON puro.'
    : `You are a talent rediscovery assistant. Output pure JSON only in ${responseLanguage}.`;

  const prompt = isIt
    ? `Valuta la compatibilità (0-5) di questi candidati storici con la nuova posizione. Ignora età, genere e aspetto.
Rispondi SOLO con JSON: {"results": [{"id": "<id>", "relevance": <0-5>, "reason": "<max 1 riga>"}]}
Posizione: ${sanitizeText(job.titulo)}
Requisiti: ${sanitizeText(job.requisitos)}
Candidati:\n${sanitizeText(JSON.stringify(compactPool, null, 2))}`
    : `Rate how well these past candidates fit the new job opening (0-5). Ignore age, gender, and appearance.
Reply ONLY with JSON in ${responseLanguage}: {"results": [{"id": "<id>", "relevance": <0-5>, "reason": "<max 1 line>"}]}
Job Title: ${sanitizeText(job.titulo)}
Requirements: ${sanitizeText(job.requisitos)}
Candidates:\n${sanitizeText(JSON.stringify(compactPool, null, 2))}`;

  let activeModel = 'unknown';
  try {
    const { data: parsed, modelUsed } = await callAiWithFallback<{
      results?: Array<{ id: string; relevance: number; reason: string }>;
    }>(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.15,
      maxTokens: 1536,
    });
    activeModel = modelUsed;

    await logAiOperation(db, {
      userId: user.id,
      jobProfileId,
      operationType: AiOperationType.SEMANTIC_SEARCH,
      status: AiLogStatus.SUCCESS,
      modelName: modelUsed,
      promptVersion: '1.0-rediscover',
      parameters: { poolSize: candidates.length },
    });

    const rawLimit = Number(body.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, Math.floor(rawLimit))) : 10;
    const docById = new Map(candidates.map((c) => [c.id, c]));
    const matches = (parsed.results ?? [])
      .filter((r) => r.relevance >= MIN_RELEVANCE && docById.has(r.id))
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, limit)
      .map((r) => {
        const doc = docById.get(r.id)!;
        const campos = doc.campos as { fullName?: string; skills?: string[]; yearsExperience?: number };
        return {
          id: doc.id,
          name: campos.fullName || doc.file_name,
          stage: doc.stage,
          skills: campos.skills ?? [],
          yearsExperience: campos.yearsExperience ?? null,
          relevance: r.relevance,
          reason: r.reason,
        };
      });

    return NextResponse.json({ matches });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Rediscovery failed';
    console.error('[rediscover-candidates]', err);
    try {
      await logAiOperation(db, {
        userId: user.id,
        jobProfileId,
        operationType: AiOperationType.SEMANTIC_SEARCH,
        status: AiLogStatus.ERROR,
        modelName: activeModel,
        promptVersion: '1.0-rediscover',
        parameters: { error: message },
      });
    } catch (logErr) {
      console.error('[rediscover-candidates] log error:', logErr);
    }
    return NextResponse.json({ error: 'Rediscovery failed' }, { status: 500 });
  }
}
