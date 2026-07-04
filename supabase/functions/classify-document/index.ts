// Supabase Edge Function — Deno runtime
// Extracts structured candidate data from CV text using NVIDIA NIM API.

import { createClient } from "@supabase/supabase-js";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN");
if (!allowedOrigin) throw new Error("ALLOWED_ORIGIN is required");

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const TEXT_LIMIT = 8000;

Deno.serve(async (req: Request) => {
  // Handle preflight CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Parse body early so we can reference document_id in the catch block
  let document_id = "";
  let text = "";
  try {
    const body = await req.json();
    document_id = body.document_id ?? "";
    text = body.text ?? "";
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!document_id || !text) {
    return new Response(
      JSON.stringify({ error: "document_id and text are required" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Build Supabase client using the caller's JWT (RLS applies)
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  // ── Ownership check ───────────────────────────────────────────────────────
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .select("user_id")
    .eq("id", document_id)
    .single();

  if (docErr || !doc) {
    return new Response(
      JSON.stringify({ error: "Document not found" }),
      { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (doc.user_id !== user.id) {
    return new Response(
      JSON.stringify({ error: "Forbidden" }),
      { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    // ── Call NVIDIA NIM API ────────────────────────────────────────────────────
    const nvidiaApiKey = Deno.env.get("NVIDIA_API_KEY")!;
    const model =
      Deno.env.get("NVIDIA_MODEL") ?? "meta/llama-3.1-70b-instruct";

    const truncated = text.length > TEXT_LIMIT;
    if (truncated) {
      console.warn(`[classify-document] CV text truncated from ${text.length} to ${TEXT_LIMIT} chars for document ${document_id}`);
    }

  const prompt = `Extract the following fields from the CV as a JSON object. Reply ONLY with the pure JSON, no additional text, no code blocks, no explanations.

Expected schema:
{
  "fullName": "candidate's full name or null",
  "email": "email address or null",
  "phone": "phone number or null",
  "age": 25,
  "yearsExperience": 5,
  "educationLevel": "highest level: High School | Technical | Bachelor's | Master's | Doctorate | null",
  "skills": ["list", "of", "hard", "and", "soft", "skills"],
  "summary": "brief 2-3 line summary of the candidate's professional profile"
}

Instructions:
- Calculate the candidate's age (in years) from the birth date if it appears in the CV; if there is no birth date, estimate the age based on graduation year or work experience.
- Also extract work experience, skills, education level, and a professional summary.
- Do NOT extract or mention gender or other non-professional personal data.

CV:
${text.slice(0, TEXT_LIMIT)}`;

    const nvidiaRes = await fetch(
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
          max_tokens: 1024,
        }),
      }
    );

    if (!nvidiaRes.ok) {
      const errText = await nvidiaRes.text();
      throw new Error(`NVIDIA API error ${nvidiaRes.status}: ${errText}`);
    }

    const nvidiaData = await nvidiaRes.json();
    const raw: string = nvidiaData.choices?.[0]?.message?.content ?? "{}";

    // Parse the JSON blob from the response (model sometimes wraps in ```json)
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("AI response could not be parsed — no JSON object found");
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error("AI response could not be parsed — invalid JSON");
  }

  // ── Schema validation and normalization ──────────────────────────────────
  const toStr = (v: unknown): string | null =>
    typeof v === "string" ? v.trim() : null;
  const toNum = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  };
  const toNumOrNull = (v: unknown): number | null => {
    if (v === undefined || v === null) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
  };

  const habilidadesRaw = parsed.skills ?? [];
  const habilidades: string[] = Array.isArray(habilidadesRaw)
    ? habilidadesRaw.filter((h): h is string => typeof h === "string")
    : [];

  const campos = {
    fullName: toStr(parsed.fullName),
    email: toStr(parsed.email),
    phone: toStr(parsed.phone),
    age: parsed.age !== undefined && parsed.age !== null ? toNum(parsed.age) : null,
    yearsExperience: toNumOrNull(parsed.yearsExperience),
    educationLevel: toStr(parsed.educationLevel),
    skills: habilidades,
    summary: toStr(parsed.summary),
  };

  // ── Update document in DB ─────────────────────────────────────────────────
    // Note: updated_at is handled automatically by the set_updated_at DB trigger.
const { error: updateErr } = await supabase
.from("documents")
.update({ campos, status: "done" })
.eq("id", document_id);

    if (updateErr) throw new Error(`DB update error: ${updateErr.message}`);

      return new Response(JSON.stringify({ campos, truncated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("classify-document error:", message);

    // Best-effort: mark the document as errored so it doesn't stay "processing".
    await supabase
      .from("documents")
      .update({ status: "error", error_message: message })
      .eq("id", document_id);

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
