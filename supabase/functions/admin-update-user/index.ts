/// <reference lib="deno.ns" />
// Supabase Edge Function — Deno runtime
// Admin-only function to update a user safely using the service role client.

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
      JSON.stringify({ error: "Forbidden: Only administrators can update users." }),
      { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Parse payload
  let userId = "";
  let email = "";
  let password = "";
  let name = "";
  let role = "";

  try {
    const body = await req.json();
    userId = body.userId ?? "";
    email = body.email ?? "";
    password = body.password ?? "";
    name = body.name ?? "";
    role = body.role ?? "";
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (!userId) {
    return new Response(
      JSON.stringify({ error: "userId is a required field" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  if (role && role !== "admin" && role !== "recruiter") {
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

    // L-3 fix: use typed interfaces instead of any
    interface AuthUpdateAttrs {
      email?: string;
      email_confirm?: boolean;
      password?: string;
      user_metadata?: { full_name?: string; role?: string };
    }
    const updateAttributes: AuthUpdateAttrs = {};
    if (email) {
      updateAttributes.email = email;
      updateAttributes.email_confirm = true;
    }
    if (password) {
      updateAttributes.password = password;
    }

    const userMetadata: { full_name?: string; role?: string } = {};
    if (name) userMetadata.full_name = name;
    if (role) userMetadata.role = role;

    if (Object.keys(userMetadata).length > 0) {
      updateAttributes.user_metadata = userMetadata;
    }

    const { data: updatedUser, error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      updateAttributes
    );

    if (updateErr) {
      throw updateErr;
    }

    // Update profiles table as well
    interface ProfileUpdates { email?: string; name?: string; role?: string; }
    const profileUpdates: ProfileUpdates = {};
    if (email) profileUpdates.email = email;
    if (name) profileUpdates.name = name;
    if (role) profileUpdates.role = role;


    if (Object.keys(profileUpdates).length > 0) {
      const { error: profileErr } = await supabaseAdmin
        .from("profiles")
        .update(profileUpdates)
        .eq("id", userId);

      if (profileErr) {
        throw profileErr;
      }
    }

    return new Response(
      JSON.stringify({ user: updatedUser.user }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error updating user";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
