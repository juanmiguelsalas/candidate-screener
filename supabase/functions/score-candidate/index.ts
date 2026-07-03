/// <reference types="https://deno.land/x/typescript-deno@v0.9.0/deno.d.ts" />
// Supabase Edge Function — Deno runtime
// Scores a candidate against a job profile using NVIDIA NIM API.
// Upserts result into candidate_scores table.

import { createClient } from "@supabase/supabase-js";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN");
if (!allowedOrigin) throw new Error("ALLOWED_ORIGIN is required");

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Parse body early so candidate_id is available in the catch block
  let candidate_id = "";
  let job_profile_id = "";
  try {
    const body = await req.json();
    candidate_id = body.candidate_id ?? "";
    job_profile_id = body.job_profile_id ?? "";
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!candidate_id || !job_profile_id) {
    return new Response(
      JSON.stringify({ error: "candidate_id and job_profile_id are required" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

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

  try {
    // ── Fetch data from DB ────────────────────────────────────────────────────
    const [{ data: doc, error: docErr }, { data: job, error: jobErr }] =
      await Promise.all([
        supabase.from("documents").select("campos, user_id").eq("id", candidate_id).single(),
        supabase.from("job_profiles").select("titulo, requisitos, user_id").eq("id", job_profile_id).single(),
      ]);

    if (docErr) throw new Error(`Fetching candidate: ${docErr.message}`);
    if (jobErr) throw new Error(`Fetching job profile: ${jobErr.message}`);

    // Explicit ownership assertions
    if (doc.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: "Forbidden: candidate does not belong to you" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (job.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: "Forbidden: job profile does not belong to you" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!doc?.campos) throw new Error("Candidate has no extracted campos yet (status may not be 'done')");

  // ── Concurrency guard: refuse to re-process an in-flight or done score ───
  const { data: existingScore } = await supabase
    .from("candidate_scores")
    .select("status, puntaje")
    .eq("candidate_id", candidate_id)
    .eq("job_profile_id", job_profile_id)
    .maybeSingle();

  if (existingScore && existingScore.status === "processing") {
    return new Response(
      JSON.stringify({ error: "Score is already being calculated", status: existingScore.status }),
      { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (existingScore && existingScore.status === "done" && existingScore.puntaje != null) {
    return new Response(
      JSON.stringify({ puntaje: existingScore.puntaje, cached: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Mark as processing (or reset if it was error)
  await supabase.from("candidate_scores").upsert(
    {
      user_id: doc.user_id,
      candidate_id,
      job_profile_id,
      status: "processing",
      puntaje: null,
      fortalezas: null,
      alertas: null,
      justificacion: null,
      error_message: null,
    },
    { onConflict: "candidate_id,job_profile_id" }
  );

    // ── Call NVIDIA NIM API ───────────────────────────────────────────────────
    const nvidiaApiKey = Deno.env.get("NVIDIA_API_KEY")!;
    const model =
      Deno.env.get("NVIDIA_MODEL") ?? "meta/llama-3.1-70b-instruct";

    const prompt = `Eres un asistente de reclutamiento. Evalúa qué tan bien el candidato cumple con los requisitos de la vacante y asigna un puntaje de 0 a 100.

IMPORTANTE:
- Evalúa ÚNICAMENTE experiencia profesional, habilidades técnicas y nivel educativo.
- IGNORA completamente edad, género, apariencia física, foto y cualquier dato personal no profesional.
- El puntaje 100 = cumple perfectamente todos los requisitos; 0 = no cumple nada.

Responde SOLO con el JSON puro, sin texto adicional, sin bloques de código:
{
  "puntaje": <número entero 0-100>,
  "fortalezas": "descripción breve de los puntos fuertes para este puesto (máx. 2 líneas)",
  "alertas": "posibles brechas o áreas de mejora, o 'Ninguna' si no hay",
  "justificacion": "explicación breve de por qué asignaste ese puntaje (1 línea)"
}

VACANTE:
Título: ${job.titulo}
Requisitos: ${job.requisitos}

CANDIDATO:
${JSON.stringify(doc.campos, null, 2)}`;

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
          temperature: 0.2,
          max_tokens: 512,
        }),
      }
    );

    if (!nvidiaRes.ok) {
      const errText = await nvidiaRes.text();
      throw new Error(`NVIDIA API error ${nvidiaRes.status}: ${errText}`);
    }

    const nvidiaData = await nvidiaRes.json();
    const raw: string = nvidiaData.choices?.[0]?.message?.content ?? "{}";

    const jsonMatch = raw.match(/\{[\s\S]*\}/);

    // If we can't parse the AI response, mark as error instead of storing a fake 0.
    if (!jsonMatch) {
      throw new Error("AI response could not be parsed — no JSON object found");
    }

    let result: { puntaje?: number; fortalezas?: string; alertas?: string; justificacion?: string } = {};
    try {
      result = JSON.parse(jsonMatch[0]);
    } catch {
      throw new Error("AI response could not be parsed — invalid JSON");
    }

    // Clamp score to 0-100
    const puntaje = Math.max(0, Math.min(100, Math.round(result.puntaje ?? 0)));

    // ── Upsert final score ────────────────────────────────────────────────────
    const { error: upsertErr } = await supabase.from("candidate_scores").upsert(
      {
        user_id: doc.user_id,
        candidate_id,
        job_profile_id,
        puntaje,
        fortalezas: result.fortalezas ?? null,
        alertas: result.alertas ?? null,
        justificacion: result.justificacion ?? null,
        status: "done",
        error_message: null,
      },
      { onConflict: "candidate_id,job_profile_id" }
    );

    if (upsertErr) throw new Error(`DB upsert error: ${upsertErr.message}`);

    return new Response(JSON.stringify({ puntaje, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("score-candidate error:", message);

    // Best-effort: mark the score record as errored so it doesn't stay "processing".
    await supabase.from("candidate_scores").upsert(
      {
        user_id: user.id,
        candidate_id,
        job_profile_id,
        status: "error",
        error_message: message,
        puntaje: null,
        fortalezas: null,
        alertas: null,
        justificacion: null,
      },
      { onConflict: "candidate_id,job_profile_id" }
    );

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
