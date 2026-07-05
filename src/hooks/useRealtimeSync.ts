import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Subscribes to Supabase Realtime Postgres Changes on the `documents` and
 * `candidate_scores` tables for the current user. Fires `onRefresh` whenever
 * a relevant INSERT, UPDATE, or DELETE event is received, so the UI can
 * re-fetch data without manual refresh.
 *
 * Falls back gracefully if Realtime is not enabled — the app still works
 * with the manual refreshKey pattern.
 */
export function useRealtimeSync(
  userId: string | null,
  onRefresh: () => void
) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!userId) return;

    try {
      const channel = supabase
        .channel(`user-sync-${userId}`)
        .on(
          "postgres_changes" as any,
          {
            event: "*",
            schema: "public",
            table: "documents",
            filter: `user_id=eq.${userId}`,
          },
          (_payload: unknown) => {
            onRefresh();
          }
        )
        .on(
          "postgres_changes" as any,
          {
            event: "*",
            schema: "public",
            table: "candidate_scores",
            filter: `user_id=eq.${userId}`,
          },
          (_payload: unknown) => {
            onRefresh();
          }
        )
        .subscribe((status: string) => {
          if (status === "SUBSCRIBED") {
            if (import.meta.env.DEV) console.log("[Realtime] Subscribed to documents & candidate_scores changes");
          } else if (status === "CHANNEL_ERROR") {
            if (import.meta.env.DEV) console.warn("[Realtime] Channel error — falling back to manual refresh");
          }
        });

      channelRef.current = channel;
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[Realtime] Could not subscribe — Realtime may not be enabled:", err);
    }

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, onRefresh]);
}
