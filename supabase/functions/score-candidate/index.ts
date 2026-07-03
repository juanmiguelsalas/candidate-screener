// Supabase Edge Function — Deno runtime
// Scores a candidate against a job profile using NVIDIA NIM API.
// Upserts result into candidate_scores table.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  candidate_id: string;
  job_profile_id: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { candidate_id, job_profile_id }: RequestBody = await req.json();

    if (!candidate_id || !job_profile_id) {
      return new Response(
        JSON.stringify({ error: "candidate_id and job_profile_id are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization")!;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // ── Fetch data from DB ────────────────────────────────────────────────────

    const [{ data: doc, error: docErr }, { data: job, error: jobErr }] =
      await Promise.all([
        supabase.from("documents").select("campos, user_id").eq("id", candidate_id).single(),
        supabase.from("job_profiles").select("titulo, requisitos, user_id").eq("id", job_profile_id).single(),
      ]);

    if (docErr) throw new Error(`Fetching candidate: ${docErr.message}`);
    if (jobErr) throw new Error(`Fetching job profile: ${jobErr.message}`);
    if (!doc?.campos) throw new Error("Candidate has no extracted campos yet (status may not be 'done')");

    // Mark score as processing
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
    let result: { puntaje?: number; fortalezas?: string; alertas?: string; justificacion?: string } = {};
    if (jsonMatch) {
      try {
        result = JSON.parse(jsonMatch[0]);
      } catch {
        result = {};
      }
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

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
