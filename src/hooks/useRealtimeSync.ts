import { useEffect } from "react";

/**
 * Amplify Gen 3 does not provide Supabase Realtime Postgres Changes channels.
 * Kept as a no-op hook so callers continue working with manual refreshKey updates.
 */
export function useRealtimeSync(
  _userId: string | null,
  _onRefresh: () => void
) {
  useEffect(() => {
    // No-op: manual refreshKey pattern handles UI updates.
  }, [_userId, _onRefresh]);
}
