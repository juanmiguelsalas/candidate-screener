/// <reference lib="deno.ns" />
// Supabase Edge Function — Deno runtime
// Rates candidates against a natural language search query using NVIDIA NIM API.

import { createClient } from "@supabase/supabase-js";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map((o: string) => o.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  // Fallback origin check if env isn't loaded correctly in local dev
  allowedOrigins.push("*");
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const matched = allowedOrigins.includes(origin) || allowedOrigins.includes("*") ? origin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": matched,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
  };
}

/** Strip control characters that could be used for prompt injection. */
function sanitizeText(input: string): string {
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

/** Retrieve the user's personal NVIDIA API key from user_settings, or fallback to the system default. */
async function getNvidiaApiKey(supabaseAdmin: any, userId: string): Promise<string> {
  try {
    const { data, error } = await supabaseAdmin
      .from("user_settings")
      .select("nvidia_api_key")
      .eq("user_id", userId)
      .maybeSingle();

    if (!error && data?.nvidia_api_key) {
      return data.nvidia_api_key;
    }
  } catch (e) {
    console.error("[getNvidiaApiKey] Error fetching key from user_settings:", e);
  }
  return Deno.env.get("NVIDIA_API_KEY") ?? "";
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let query = "";
  let candidates: Array<{ id: string; name?: string; campos?: any }> = [];
  let lang = "en";

  try {
    const body = await req.json();
    query = body.query ?? "";
    candidates = body.candidates ?? [];
    lang = body.lang ?? "en";
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!query) {
    return new Response(
      JSON.stringify({ error: "query is required" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!candidates || candidates.length === 0) {
    return new Response(
      JSON.stringify({ results: [] }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    // Build Supabase client using the caller's JWT (RLS applies)
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // ── Auth check (C-4 fix) ─────────────────────────────────────────────────
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
    const nvidiaApiKey = await getNvidiaApiKey(supabaseAdmin, user.id);
    if (!nvidiaApiKey) {
      throw new Error("Missing NVIDIA API Key (neither user-defined key nor default key is set)");
    }
    const model = Deno.env.get("NVIDIA_MODEL") ?? "nvidia/nemotron-3.5-bolt-e4b";

    // Clean candidates data to send only relevant fields for reasoning
    const cleanedCandidates = candidates.map(c => ({
      id: c.id,
      name: c.name ?? "Candidate",
      experience: c.campos?.yearsExperience,
      education: c.campos?.educationLevel,
      skills: c.campos?.skills ?? [],
      summary: c.campos?.summary ?? "",
    }));

    const responseLanguage = lang === "it" ? "Italian" : "English";

    const systemMessage = lang === "it"
      ? `Sei un assistente professionale per la selezione del personale che valuta la rilevanza della ricerca dei candidati. Restituisci sempre ed esclusivamente un oggetto JSON puro, senza markdown, senza blocchi di codice e senza testo aggiuntivo. Rispondi sempre in lingua italiana.`
      : `You are a professional recruitment assistant that evaluates candidate search relevancy. You always output pure JSON only, with no markdown, no code blocks, and no additional text. You always respond in ${responseLanguage}.`;

    const prompt = lang === "it"
      ? `Sei un assistente per la selezione del personale. Valuta quanto ciascun candidato corrisponde alla query di ricerca in linguaggio naturale su una scala da 0 a 5:
- 5: Corrispondenza perfetta (soddisfa esplicitamente tutti i requisiti della query).
- 4: Forte corrispondenza (soddisfa la maggior parte dei requisiti chiave, esperienza altamente pertinente).
- 3: Buona corrispondenza (ha competenze/esperienze pertinenti, alcune lacune minori).
- 2: Corrispondenza moderata (qualche piccola sovrapposizione, ma non un inserimento direto).
- 1: Corrispondenza debole (pochissima sovrapposizione).
- 0: Nessuna corrispondenza (completamente non correlato alla query).

IMPORTANTE:
- Valuta SOLO l'esperienza professionale, le competenze tecniche e il livello di istruzione.
- Ignora COMPLETAMENTE l'età, il genere, l'aspetto fisico e altri dati personali non professionali.
- Valuta ciascun candidato in modo indipendente.
- Fornisci una giustificazione brevissima, di una sola frase (in italiano) che spieghi la valutazione.

Rispondi SOLO con il JSON puro, senza testo aggiuntivo, senza blocchi di codice:
{
  "results": [
    {
      "id": "<candidate_id>",
      "relevance": <intero da 0 a 5>,
      "reason": "<breve giustificazione (max 1 riga, in italiano)>"
    }
  ]
}

Query di Ricerca: "${sanitizeText(query)}"

Candidati:
${sanitizeText(JSON.stringify(cleanedCandidates, null, 2))}`
      : `You are a recruitment assistant. Rate how well each candidate matches the natural language search query on a scale from 0 to 5:
- 5: Perfect match (explicitly matches all query requirements).
- 4: Strong match (matches most key requirements, highly relevant experience).
- 3: Good match (has relevant skills/experience, some minor gaps).
- 2: Moderate match (some minor overlap, but not a direct fit).
- 1: Weak match (very little overlap).
- 0: No match (completely unrelated to the query).

IMPORTANT:
- Evaluate ONLY professional experience, technical skills, and education level.
- Completely IGNORE age, gender, physical appearance, and other non-professional personal data.
- Rate each candidate independently.
- Provide a very brief, one-sentence justification (in ${responseLanguage}) explaining the rating.

Reply ONLY with the pure JSON, no additional text, no code blocks:
{
  "results": [
    {
      "id": "<candidate_id>",
      "relevance": <integer 0-5>,
      "reason": "<brief justification (max 1 line, in ${responseLanguage})>"
    }
  ]
}

Search Query: "${sanitizeText(query)}"

Candidates:
${sanitizeText(JSON.stringify(cleanedCandidates, null, 2))}`;

    // ── NVIDIA API call with 30s timeout (L-13 fix) ─────────────────────────
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30_000);
    let nvidiaRes: Response;
    try {
      nvidiaRes = await fetch(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${nvidiaApiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemMessage },
              { role: "user", content: prompt }
            ],
            temperature: 0.1,
            max_tokens: 1536,
          }),
          signal: controller.signal,
        }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (!nvidiaRes.ok) {
      const errText = await nvidiaRes.text();
      throw new Error(`NVIDIA API error ${nvidiaRes.status}: ${errText}`);
    }

    const nvidiaData = await nvidiaRes.json();
    const raw: string = nvidiaData.choices?.[0]?.message?.content ?? "{}";

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI response could not be parsed — no JSON object found");
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return new Response(
      JSON.stringify(parsed),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Semantic search failed:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
