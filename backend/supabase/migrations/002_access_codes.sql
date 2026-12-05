-- Customer access by high-entropy code. Apply after schema.sql.
create table if not exists public.project_access_codes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null default (now() + interval '365 days'),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.project_access_codes enable row level security;
revoke all on public.project_access_codes from anon, authenticated;

drop policy if exists projects_insert_owner on public.projects;
create policy projects_insert_owner on public.projects for insert to authenticated
with check(owner_id=auth.uid() and exists(select 1 from public.profiles pr where pr.id=auth.uid() and pr.role='master'));

create or replace function public.create_project_access_code(target_project uuid)
returns text language plpgsql security definer set search_path=public,auth,extensions as $$
declare new_code text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid() and role='master') then raise exception 'Master access required'; end if;
  if not public.can_manage_project(target_project) then raise exception 'Project not found or access denied'; end if;
  new_code := encode(gen_random_bytes(16),'hex');
  insert into public.project_access_codes(project_id,code_hash,created_by,expires_at)
  values(target_project,encode(digest(new_code,'sha256'),'hex'),auth.uid(),now()+interval '365 days');
  return new_code;
end;
$$;

create or replace function public.claim_project_access_code(input_code text)
returns uuid language plpgsql security definer set search_path=public,auth,extensions as $$
declare code_row public.project_access_codes%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(coalesce(input_code,'')) < 24 then raise exception 'Invalid access code'; end if;
  select * into code_row from public.project_access_codes
  where code_hash=encode(digest(input_code,'sha256'),'hex') and revoked_at is null and expires_at > now()
  order by created_at desc limit 1 for update;
  if not found then raise exception 'Access code is invalid, expired or revoked'; end if;
  insert into public.project_members(project_id,user_id,role)
  values(code_row.project_id,auth.uid(),'customer') on conflict(project_id,user_id) do nothing;
  return code_row.project_id;
end;
$$;

grant execute on function public.create_project_access_code(uuid) to authenticated;
grant execute on function public.claim_project_access_code(text) to authenticated;
grant select,insert,update,delete on public.profiles,public.projects,public.project_members,public.stages,public.expenses,public.estimates,public.estimate_items,public.reports,public.report_files,public.activity_log to authenticated;
grant usage,select on all sequences in schema public to authenticated;
