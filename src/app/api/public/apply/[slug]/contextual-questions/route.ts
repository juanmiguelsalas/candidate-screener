import { NextResponse } from 'next/server';
import { getServiceBackend } from '../../../../../../lib/server-auth';
import { sanitizeText } from '../../../../../../lib/nvidia';
import {
  callAiWithFallback,
  getUserAiSettings,
  hasConfiguredAiKey,
} from '../../../../../../lib/ai-provider';

const MAX_CV_CONTEXT_CHARS = 4000;

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  if (!slug) {
    return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
  }

  let cvText = '';
  try {
    const body = (await req.json()) as { cvText?: string };
    cvText = (body.cvText ?? '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!cvText) {
    return NextResponse.json({ questions: [] });
  }

  const db = getServiceBackend();
  const { data: job, error: jobErr } = await db
    .from('job_profiles')
    .select('id, user_id, titulo, requisitos, is_public_apply, enable_contextual_screening')
    .eq('public_slug', slug)
    .eq('is_public_apply', true)
    .maybeSingle();

  if (jobErr || !job || !job.enable_contextual_screening) {
    return NextResponse.json({ questions: [] });
  }

  try {
    const aiSettings = await getUserAiSettings(job.user_id);
    if (!hasConfiguredAiKey(aiSettings)) {
      return NextResponse.json({ questions: [] });
    }

    const { data } = await callAiWithFallback<{ questions?: string[] }>(aiSettings, {
      systemMessage:
        'You are a technical recruiter. Generate exactly 2 short, concrete verification questions tailored to the candidate resume and job requirements. Output pure JSON only.',
      prompt: `Return ONLY JSON: {"questions": ["<question 1>", "<question 2>"]}
Role: ${sanitizeText(job.titulo)}
Requirements: ${sanitizeText(job.requisitos).slice(0, 1200)}
Candidate Resume Excerpt:
${sanitizeText(cvText).slice(0, MAX_CV_CONTEXT_CHARS)}`,
      temperature: 0.3,
      maxTokens: 350,
    });

    const questions = Array.isArray(data.questions)
      ? data.questions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 2)
      : [];

    return NextResponse.json({ questions });
  } catch (err) {
    // Graceful fallback: never block a candidate application if question generation fails.
    console.error('[contextual-questions]', err);
    return NextResponse.json({ questions: [] });
  }
}
