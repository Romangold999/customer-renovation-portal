-- Applied to Supabase project stfeuknazjvanhbhbopp on 2026-12-05.
-- Every newly created customer link revokes all older active links for this project.
create or replace function public.create_project_access_code(target_project uuid)
returns text
language plpgsql
security definer
set search_path to 'public', 'auth', 'extensions'
as $function$
declare new_code text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles where id=auth.uid() and role='master') then
    raise exception 'Master access required';
  end if;
  if not public.can_manage_project(target_project) then
    raise exception 'Project not found or access denied';
  end if;
  update public.project_access_codes set revoked_at=now()
  where project_id=target_project and revoked_at is null;
  new_code := encode(gen_random_bytes(16),'hex');
  insert into public.project_access_codes(project_id,code_hash,created_by,expires_at)
  values(target_project,encode(digest(new_code,'sha256'),'hex'),auth.uid(),now()+interval '365 days');
  return new_code;
end;
$function$;
