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

  try {
    const body = await req.json();
    query = body.query ?? "";
    candidates = body.candidates ?? [];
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
    const model = Deno.env.get("NVIDIA_MODEL") ?? "meta/llama-3.1-70b-instruct";

    // Clean candidates data to send only relevant fields for reasoning
    const cleanedCandidates = candidates.map(c => ({
      id: c.id,
      name: c.name ?? "Candidate",
      experience: c.campos?.yearsExperience,
      education: c.campos?.educationLevel,
      skills: c.campos?.skills ?? [],
      summary: c.campos?.summary ?? "",
    }));

    const prompt = `You are a recruitment assistant. Rate how well each candidate matches the natural language search query on a scale from 0 to 5:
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
- Provide a very brief, one-sentence justification (in English) explaining the rating.

Reply ONLY with the pure JSON, no additional text, no code blocks:
{
  "results": [
    {
      "id": "<candidate_id>",
      "relevance": <integer 0-5>,
      "reason": "<brief justification (max 1 line, in English)>"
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
            messages: [{ role: "user", content: prompt }],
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
