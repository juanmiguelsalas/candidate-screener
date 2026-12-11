import { NextResponse } from 'next/server';
import { getServiceBackend, requireSessionUser } from '../../../../lib/server-auth';
import { sanitizeText } from '../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../lib/ai-provider';
import { AiLogStatus, AiOperationType, logAiOperation } from '../../../../lib/ai-logging';

type CandidateInput = {
  id: string;
  name?: string;
  campos?: {
    yearsExperience?: number | null;
    educationLevel?: string | null;
    skills?: string[];
    summary?: string | null;
  };
};

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let query = '';
  let candidates: CandidateInput[] = [];
  let lang = 'en';

  try {
    const body = (await req.json()) as {
      query?: string;
      candidates?: CandidateInput[];
      lang?: string;
    };
    query = typeof body.query === 'string' ? body.query.trim() : '';
    candidates = Array.isArray(body.candidates) ? body.candidates : [];
    lang = typeof body.lang === 'string' ? body.lang : 'en';
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!query) {
    return NextResponse.json({ error: 'query is required' }, { status: 400 });
  }
  if (candidates.length === 0) {
    return NextResponse.json({ results: [] });
  }

  const db = getServiceBackend();
  let activeModelName = 'unknown';

  try {
    const aiSettings = await getUserAiSettings(user.id);
    if (!hasConfiguredAiKey(aiSettings)) {
      return NextResponse.json(
        { error: 'Missing AI API Key in Settings' },
        { status: 400 }
      );
    }

    const MAX_CANDIDATES = 100;
    const MAX_SUMMARY_CHARS = 500;
    const MAX_SKILLS = 30;
    const cleanedCandidates = candidates
      .slice(0, MAX_CANDIDATES)
      .filter((c): c is CandidateInput => Boolean(c && typeof c === 'object'))
      .map((c) => ({
        id: c.id,
        name: (typeof c.name === 'string' ? c.name : 'Candidate').slice(0, 120),
        experience: c.campos?.yearsExperience,
        education: c.campos?.educationLevel,
        skills: Array.isArray(c.campos?.skills) ? c.campos.skills.slice(0, MAX_SKILLS) : [],
        summary: (typeof c.campos?.summary === 'string' ? c.campos.summary : '').slice(
          0,
          MAX_SUMMARY_CHARS
        ),
      }));

    const isIt = lang === 'it';
    const responseLanguage = isIt ? 'Italian' : 'English';
    const systemMessage = isIt
      ? 'Sei un assistente professionale per la selezione del personale. Restituisci solo JSON puro.'
      : `You are a professional recruitment assistant evaluating candidate search relevancy. Output pure JSON only in ${responseLanguage}.`;

    const prompt = isIt
      ? `Valuta la rilevanza di ogni candidato rispetto alla query (0-5). Ignora età, genere e aspetto.
Rispondi SOLO con JSON:
{"results": [{"id": "<candidate_id>", "relevance": <0-5>, "reason": "<max 1 riga in italiano>"}]}
Query: "${sanitizeText(query)}"
Candidati:\n${sanitizeText(JSON.stringify(cleanedCandidates, null, 2))}`
      : `Rate how well each candidate matches the search query (0-5). Ignore age, gender, and appearance.
Reply ONLY with JSON in ${responseLanguage}:
{"results": [{"id": "<candidate_id>", "relevance": <0-5>, "reason": "<max 1 line>"}]}
Search Query: "${sanitizeText(query)}"
Candidates:\n${sanitizeText(JSON.stringify(cleanedCandidates, null, 2))}`;

    const { data: parsed, modelUsed } = await callAiWithFallback(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.1,
      maxTokens: 1536,
    });
    activeModelName = modelUsed;

    await logAiOperation(db, {
      userId: user.id,
      operationType: AiOperationType.SEMANTIC_SEARCH,
      status: AiLogStatus.SUCCESS,
      modelName: modelUsed,
      promptVersion: '1.0',
      parameters: { candidateCount: cleanedCandidates.length },
    });

    return NextResponse.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Semantic search failed';
    console.error('[semantic-search]', err);
    try {
      await logAiOperation(db, {
        userId: user.id,
        operationType: AiOperationType.SEMANTIC_SEARCH,
        status: AiLogStatus.ERROR,
        modelName: activeModelName,
        promptVersion: '1.0',
        parameters: { error: message },
      });
    } catch (logErr) {
      console.error('[semantic-search] log error:', logErr);
    }
    return NextResponse.json({ error: 'Semantic search failed' }, { status: 500 });
  }
}
