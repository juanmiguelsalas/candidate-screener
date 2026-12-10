import { NextResponse } from 'next/server';
import { requireSessionUser } from '../../../../lib/server-auth';
import { sanitizeText } from '../../../../lib/nvidia';
import { callAiWithFallback, getUserAiSettings } from '../../../../lib/ai-provider';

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
    query = body.query ?? '';
    candidates = Array.isArray(body.candidates) ? body.candidates : [];
    lang = body.lang ?? 'en';
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!query) {
    return NextResponse.json({ error: 'query is required' }, { status: 400 });
  }
  if (candidates.length === 0) {
    return NextResponse.json({ results: [] });
  }

  try {
    const aiSettings = await getUserAiSettings(user.id);
    if (!aiSettings.nvidiaApiKey && !(aiSettings.amazonEnabled && aiSettings.amazonApiKey)) {
      return NextResponse.json(
        { error: 'Missing AI API Key in Settings' },
        { status: 400 }
      );
    }

    const cleanedCandidates = candidates.map((c) => ({
      id: c.id,
      name: c.name ?? 'Candidate',
      experience: c.campos?.yearsExperience,
      education: c.campos?.educationLevel,
      skills: c.campos?.skills ?? [],
      summary: c.campos?.summary ?? '',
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

    const { data: parsed } = await callAiWithFallback(aiSettings, {
      systemMessage,
      prompt,
      temperature: 0.1,
      maxTokens: 1536,
    });

    return NextResponse.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Semantic search failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
