import { useCallback, useEffect, useState } from "react";
import { backend, supabase, type Session } from "../lib/supabase";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [userRole, setUserRole] = useState<"admin" | "recruiter" | null>(null);

  const loadRole = useCallback(async (user: Session["user"]): Promise<"admin" | "recruiter" | null> => {
    try {
      const { data: profile, error: profileErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileErr) {
        console.error("[useAuth] loadRole query failed:", profileErr);
        return null;
      }

      if (profile?.role === "admin" || profile?.role === "recruiter") {
        return profile.role;
      }

      // Create default recruiter profile on first login when no auth trigger exists
      const email = user.email ?? "";
      const name = user.name || email.split("@")[0] || "user";
      const { error: insertErr } = await supabase
        .from("profiles")
        .insert({ id: user.id, email, name, role: "recruiter" });

      if (insertErr) {
        return null;
      }
      return "recruiter";
    } catch (err) {
      console.error("[useAuth] loadRole failed:", err);
      return null;
    }
  }, []);

  const syncSession = useCallback(async () => {
    try {
      const { data, error } = await backend.auth.getSession();
      if (error || !data?.session?.user) {
        setSession(null);
        setUserRole(null);
        return null;
      }

      const activeSession: Session = {
        user: {
          id: data.session.user.id,
          email: data.session.user.email ?? null,
          name: data.session.user.name ?? null,
        },
      };
      setSession(activeSession);
      const role = await loadRole(activeSession.user);
      setUserRole(role);
      return activeSession;
    } catch (err) {
      console.error("[useAuth] syncSession failed:", err);
      setSession(null);
      setUserRole(null);
      return null;
    }
  }, [loadRole]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await backend.auth.getSession();
        if (cancelled) {
          return;
        }
        if (error || !data?.session?.user) {
          setSession(null);
          setUserRole(null);
          return;
        }
        const activeSession: Session = {
          user: {
            id: data.session.user.id,
            email: data.session.user.email ?? null,
            name: data.session.user.name ?? null,
          },
        };
        setSession(activeSession);
        const role = await loadRole(activeSession.user);
        if (!cancelled) {
          setUserRole(role);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : "Configuration error");
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadRole]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      if (authMode === "login") {
        const { error } = await backend.auth.signIn.email({
          email: authEmail,
          password: authPassword,
        });
        if (error) {
          throw new Error(error.message || "Invalid email or password");
        }
        await syncSession();
      } else {
        const { data, error } = await backend.auth.signUp.email({
          email: authEmail,
          password: authPassword,
          name: authEmail.split("@")[0] || "user",
          callbackURL: typeof window !== "undefined" ? window.location.origin : "",
        });
        if (error) {
          throw new Error(error.message || "Sign-up failed");
        }
        if (data?.session) {
          await syncSession();
        } else {
          setAuthError("Check your email to confirm your account.");
        }
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication error");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    try {
      await backend.auth.signOut();
    } catch (err) {
      console.error("[useAuth] signOut error:", err);
    } finally {
      setSession(null);
      setUserRole(null);
    }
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
