import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [userRole, setUserRole] = useState<"admin" | "recruiter" | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      supabase.auth.getSession().then(async ({ data }) => {
        if (!cancelled) {
          if (data.session) {
            // Verify session with the server to catch revoked sessions (e.g. after DB resets)
            const { data: { user }, error: userErr } = await supabase.auth.getUser();
            if (userErr || !user) {
              console.warn("[useAuth] Session invalid on server, signing out", userErr);
              await supabase.auth.signOut();
              if (!cancelled) {
                setSession(null);
                setUserRole(null);
                setAuthLoading(false);
              }
              return;
            }

            setSession(data.session);
            const { data: profile } = await supabase
              .from("profiles")
              .select("role")
              .eq("id", data.session.user.id)
              .single();
            if (!cancelled) setUserRole(profile?.role ?? null);
          } else {
            setSession(null);
            setUserRole(null);
          }
          setAuthLoading(false);
        }
      });
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!cancelled) {
          setSession(session);
          if (session) {
            const { data: profile } = await supabase
              .from("profiles")
              .select("role")
              .eq("id", session.user.id)
              .single();
            if (!cancelled) setUserRole(profile?.role ?? null);
          } else {
            setUserRole(null);
          }
        }
      });
      return () => {
        cancelled = true;
        subscription.unsubscribe();
      };
    } catch (err: unknown) {
      if (!cancelled) {
        setAuthError(err instanceof Error ? err.message : "Configuration error");
        setAuthLoading(false);
      }
      return () => { cancelled = true; };
    }
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
        });
        if (error) throw error;
        setAuthError("Check your email to confirm your account (or disable email confirmation in Supabase Auth → Settings).");
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication error");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  return {
    session,
    authLoading,
    authMode,
    setAuthMode,
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    authError,
    setAuthError,
    authSubmitting,
    handleAuth,
    handleLogout,
    userRole,
  };
}
