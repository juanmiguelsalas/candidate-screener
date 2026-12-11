-- Grant authenticated role usage on private schema so RLS policies calling
-- private.current_user_role() succeed instead of failing with 403 Forbidden.

grant usage on schema private to authenticated;
grant execute on function private.current_user_role() to authenticated;

-- Keep purge_old_candidates restricted to service/admin roles.
revoke execute on function private.purge_old_candidates() from public, authenticated, anon;
