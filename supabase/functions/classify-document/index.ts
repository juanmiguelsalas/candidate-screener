// Supabase Edge Function — Deno runtime
// Extracts structured candidate data from CV text using NVIDIA NIM API.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  document_id: string;
  text: string;
}

Deno.serve(async (req: Request) => {
  // Handle preflight CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { document_id, text }: RequestBody = await req.json();

    if (!document_id || !text) {
      return new Response(
        JSON.stringify({ error: "document_id and text are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build Supabase client using the caller's JWT (RLS applies)
    const authHeader = req.headers.get("Authorization")!;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // ── Call NVIDIA NIM API ────────────────────────────────────────────────────
    const nvidiaApiKey = Deno.env.get("NVIDIA_API_KEY")!;
    const model =
      Deno.env.get("NVIDIA_MODEL") ?? "meta/llama-3.1-70b-instruct";

    const prompt = `Extrae los siguientes datos del CV en formato JSON. Responde SOLO con el JSON puro, sin texto adicional, sin bloques de código, sin explicaciones.

Esquema esperado:
{
  "nombre": "nombre completo del candidato o null",
  "email": "correo electrónico o null",
  "telefono": "número de teléfono o null",
  "anios_experiencia": <número entero de años totales de experiencia laboral, 0 si no hay>,
  "nivel_educativo": "máximo nivel: Secundaria | Técnico | Grado/Licenciatura | Maestría | Doctorado | null",
  "habilidades": ["lista", "de", "habilidades", "técnicas", "y", "blandas"],
  "resumen": "resumen breve de 2-3 líneas sobre el perfil profesional del candidato"
}

IMPORTANTE: Evalúa ÚNICAMENTE datos profesionales (experiencia, habilidades, educación).
NO extraigas ni menciones edad, género, apariencia, fotografía ni datos que puedan usarse con fines discriminatorios.

CV:
${text.slice(0, 8000)}`; // Limit to ~8k chars to stay within token limits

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
    let campos = {};
    if (jsonMatch) {
      try {
        campos = JSON.parse(jsonMatch[0]);
      } catch {
        campos = {};
      }
    }

    // ── Update document in DB ─────────────────────────────────────────────────
    const { error: updateErr } = await supabase
      .from("documents")
      .update({ campos, status: "done", updated_at: new Date().toISOString() })
      .eq("id", document_id);

    if (updateErr) throw new Error(`DB update error: ${updateErr.message}`);

    return new Response(JSON.stringify({ campos }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("classify-document error:", message);

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
