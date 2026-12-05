-- Renovation customer portal: initial Supabase schema
-- Apply once in Supabase SQL Editor. RLS is enabled on every application table.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  role text not null default 'customer' check (role in ('master','customer')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid references auth.users(id) on delete set null,
  name text not null,
  address text not null default '',
  status text not null default 'active' check (status in ('active','paused','completed','archived')),
  budget numeric(14,2) not null default 0 check (budget >= 0),
  paid numeric(14,2) not null default 0 check (paid >= 0),
  start_date date,
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer','viewer')),
  created_at timestamptz not null default now(),
  primary key (project_id,user_id)
);

create table if not exists public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  email text not null,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.stages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  position integer not null default 0,
  status text not null default 'planned' check (status in ('planned','in_progress','completed','blocked')),
  start_date date,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  category text not null default 'materials',
  amount numeric(14,2) not null check (amount >= 0),
  expense_date date not null default current_date,
  note text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.estimates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft','sent','approved','rejected','superseded')),
  notes text not null default '',
  created_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique(project_id,version)
);

create table if not exists public.estimate_items (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references public.estimates(id) on delete cascade,
  title text not null,
  category text not null default 'work',
  unit text not null default 'шт.',
  quantity numeric(14,3) not null default 1 check (quantity >= 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  position integer not null default 0,
  status text not null default 'planned' check (status in ('planned','in_progress','completed')),
  total numeric(16,2) generated always as (quantity * unit_price) stored
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null default 'Фотоотчёт',
  note text not null default '',
  report_date timestamptz not null default now(),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.report_files (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid references auth.users(id),
  event_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists stages_set_updated_at on public.stages;
create trigger stages_set_updated_at before update on public.stages
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,full_name)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do update set email=excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.can_access_project(target_project uuid)
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists(
    select 1 from public.projects p
    where p.id=target_project and p.owner_id=auth.uid()
  ) or exists(
    select 1 from public.project_members pm
    where pm.project_id=target_project and pm.user_id=auth.uid()
  );
$$;

create or replace function public.can_manage_project(target_project uuid)
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists(
    select 1 from public.projects p
    where p.id=target_project and p.owner_id=auth.uid()
  );
$$;

create or replace function public.accept_project_invitation(invite_token text)
returns uuid language plpgsql security definer set search_path=public,auth,extensions as $$
declare
  invite public.project_invitations%rowtype;
  user_email text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select email into user_email from auth.users where id=auth.uid();

  select * into invite
  from public.project_invitations
  where token_hash=encode(digest(invite_token,'sha256'),'hex')
    and accepted_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Invitation is invalid or expired';
  end if;

  if lower(invite.email) <> lower(coalesce(user_email,'')) then
    raise exception 'Invitation email does not match signed-in user';
  end if;

  insert into public.project_members(project_id,user_id,role)
  values(invite.project_id,auth.uid(),'customer')
  on conflict(project_id,user_id) do nothing;

  update public.project_invitations
  set accepted_at=now(),accepted_by=auth.uid()
  where id=invite.id;

  return invite.project_id;
end;
$$;

grant execute on function public.accept_project_invitation(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_invitations enable row level security;
alter table public.stages enable row level security;
alter table public.expenses enable row level security;
alter table public.estimates enable row level security;
alter table public.estimate_items enable row level security;
alter table public.reports enable row level security;
alter table public.report_files enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists profiles_read_self on public.profiles;
create policy profiles_read_self on public.profiles for select to authenticated
using(id=auth.uid());

drop policy if exists projects_read_member on public.projects;
create policy projects_read_member on public.projects for select to authenticated
using(public.can_access_project(id));
drop policy if exists projects_insert_owner on public.projects;
create policy projects_insert_owner on public.projects for insert to authenticated
with check(owner_id=auth.uid());
drop policy if exists projects_update_owner on public.projects;
create policy projects_update_owner on public.projects for update to authenticated
using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists projects_delete_owner on public.projects;
create policy projects_delete_owner on public.projects for delete to authenticated
using(owner_id=auth.uid());

drop policy if exists project_members_read_related on public.project_members;
create policy project_members_read_related on public.project_members for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists project_members_manage_owner on public.project_members;
create policy project_members_manage_owner on public.project_members for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists invitations_manage_owner on public.project_invitations;
create policy invitations_manage_owner on public.project_invitations for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists stages_read_project on public.stages;
create policy stages_read_project on public.stages for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists stages_write_owner on public.stages;
create policy stages_write_owner on public.stages for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists expenses_read_project on public.expenses;
create policy expenses_read_project on public.expenses for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists expenses_write_owner on public.expenses;
create policy expenses_write_owner on public.expenses for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists estimates_read_project on public.estimates;
create policy estimates_read_project on public.estimates for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists estimates_write_owner on public.estimates;
create policy estimates_write_owner on public.estimates for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists estimate_items_read_project on public.estimate_items;
create policy estimate_items_read_project on public.estimate_items for select to authenticated
using(exists(select 1 from public.estimates e where e.id=estimate_id and public.can_access_project(e.project_id)));
drop policy if exists estimate_items_write_owner on public.estimate_items;
create policy estimate_items_write_owner on public.estimate_items for all to authenticated
using(exists(select 1 from public.estimates e where e.id=estimate_id and public.can_manage_project(e.project_id)))
with check(exists(select 1 from public.estimates e where e.id=estimate_id and public.can_manage_project(e.project_id)));

drop policy if exists reports_read_project on public.reports;
create policy reports_read_project on public.reports for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists reports_write_owner on public.reports;
create policy reports_write_owner on public.reports for all to authenticated
using(public.can_manage_project(project_id)) with check(public.can_manage_project(project_id));

drop policy if exists report_files_read_project on public.report_files;
create policy report_files_read_project on public.report_files for select to authenticated
using(exists(select 1 from public.reports r where r.id=report_id and public.can_access_project(r.project_id)));
drop policy if exists report_files_write_owner on public.report_files;
create policy report_files_write_owner on public.report_files for all to authenticated
using(exists(select 1 from public.reports r where r.id=report_id and public.can_manage_project(r.project_id)))
with check(exists(select 1 from public.reports r where r.id=report_id and public.can_manage_project(r.project_id)));

drop policy if exists activity_read_project on public.activity_log;
create policy activity_read_project on public.activity_log for select to authenticated
using(public.can_access_project(project_id));
drop policy if exists activity_write_owner on public.activity_log;
create policy activity_write_owner on public.activity_log for insert to authenticated
with check(public.can_manage_project(project_id));

insert into storage.buckets(id,name,public)
values('project-reports','project-reports',false)
on conflict(id) do update set public=false;

drop policy if exists project_report_files_read on storage.objects;
create policy project_report_files_read on storage.objects for select to authenticated
using(bucket_id='project-reports' and public.can_access_project((storage.foldername(name))[1]::uuid));
drop policy if exists project_report_files_insert on storage.objects;
create policy project_report_files_insert on storage.objects for insert to authenticated
with check(bucket_id='project-reports' and public.can_manage_project((storage.foldername(name))[1]::uuid));
drop policy if exists project_report_files_update on storage.objects;
create policy project_report_files_update on storage.objects for update to authenticated
using(bucket_id='project-reports' and public.can_manage_project((storage.foldername(name))[1]::uuid))
with check(bucket_id='project-reports' and public.can_manage_project((storage.foldername(name))[1]::uuid));
drop policy if exists project_report_files_delete on storage.objects;
create policy project_report_files_delete on storage.objects for delete to authenticated
using(bucket_id='project-reports' and public.can_manage_project((storage.foldername(name))[1]::uuid));
