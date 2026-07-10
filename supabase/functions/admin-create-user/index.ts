/// <reference lib="deno.ns" />
// Supabase Edge Function — Deno runtime
// Admin-only function to create a new user safely using the service role client.

import { createClient } from "@supabase/supabase-js";

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map((o: string) => o.trim())
  .filter(Boolean);
if (allowedOrigins.length === 0) {
  allowedOrigins.push("*");
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const matched = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  return {
    "Access-Control-Allow-Origin": matched,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
  };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  // Handle preflight OPTIONS request
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Build Supabase client with requester's JWT to verify their identity and role
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error: authErr } = await supabaseClient.auth.getUser();
  if (authErr || !user) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Check if the requester is an admin in the profiles table
  const { data: profile, error: profileErr } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileErr || !profile || profile.role !== "admin") {
    return new Response(
      JSON.stringify({ error: "Forbidden: Only administrators can create users." }),
      { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Parse payload
  let email = "";
  let password = "";
  let name = "";
  let role = "recruiter";

  try {
    const body = await req.json();
    email = body.email ?? "";
    password = body.password ?? "";
    name = body.name ?? "";
    role = body.role ?? "recruiter";
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!email || !password || !name) {
    return new Response(
      JSON.stringify({ error: "email, password, and name are required fields" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (role !== "admin" && role !== "recruiter") {
    return new Response(
      JSON.stringify({ error: "Invalid role. Must be 'admin' or 'recruiter'." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    // Initialize service role client to perform auth.admin tasks
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceRoleKey) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured in the function environment.");
    }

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

    // Create the user
    const { data: newUser, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Automatically confirm email to allow instant login
      user_metadata: {
        full_name: name,
        role: role,
      },
    });

    if (createErr) {
      throw createErr;
    }

    // Sync the correct role and name to public.profiles table
    // (Overrides the handle_new_user database trigger which defaults role to 'recruiter' for security)
    const { error: profileErr } = await supabaseAdmin
      .from("profiles")
      .update({ role, name })
      .eq("id", newUser.user.id);

    if (profileErr) {
      throw profileErr;
    }

    return new Response(
      JSON.stringify({ user: newUser.user }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error creating user";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
