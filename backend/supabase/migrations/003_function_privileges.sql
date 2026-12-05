-- 003: least-privilege EXECUTE grants for application functions.
-- Apply after schema.sql and 002_access_codes.sql.
-- Trigger functions are intentionally not callable by API roles.

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- RLS policy helpers: authenticated users need EXECUTE because policies call them.
revoke all on function public.can_access_project(uuid) from public, anon, authenticated;
grant execute on function public.can_access_project(uuid) to authenticated;

revoke all on function public.can_manage_project(uuid) from public, anon, authenticated;
grant execute on function public.can_manage_project(uuid) to authenticated;

-- Invitation acceptance is callable only by a signed-in user.
revoke all on function public.accept_project_invitation(text) from public, anon, authenticated;
grant execute on function public.accept_project_invitation(text) to authenticated;

-- Project access-code RPCs are callable only by signed-in users.
revoke all on function public.create_project_access_code(uuid) from public, anon, authenticated;
grant execute on function public.create_project_access_code(uuid) to authenticated;

revoke all on function public.claim_project_access_code(text) from public, anon, authenticated;
grant execute on function public.claim_project_access_code(text) to authenticated;
