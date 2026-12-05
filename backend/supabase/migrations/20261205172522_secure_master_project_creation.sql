-- Secure master-only project creation.
-- Keep the role lookup out of the exposed API schema and enforce authorization in the database.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_master_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'master'
  )
$$;

revoke all on function private.is_master_user() from public, anon;
grant execute on function private.is_master_user() to authenticated;

drop policy if exists projects_insert_owner on public.projects;
create policy projects_insert_owner
on public.projects
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and private.is_master_user()
);

create or replace function public.create_master_project(
  p_name text,
  p_address text default '',
  p_budget numeric default 0
)
returns setof public.projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.role = 'master'
  ) then
    raise exception using errcode = '42501', message = 'Master role required';
  end if;

  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception using errcode = '22023', message = 'Project name is required';
  end if;

  if coalesce(p_budget, 0) < 0 then
    raise exception using errcode = '22023', message = 'Budget cannot be negative';
  end if;

  return query
  insert into public.projects(owner_id, name, address, status, budget)
  values (v_user_id, btrim(p_name), coalesce(p_address, ''), 'active', coalesce(p_budget, 0))
  returning *;
end;
$$;

revoke all on function public.create_master_project(text, text, numeric) from public, anon;
grant execute on function public.create_master_project(text, text, numeric) to authenticated;
