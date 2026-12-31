-- MyWorks cloud MVP
-- One row stores one browser workspace snapshot. Future versions can split this
-- into candidates, records, works and feedback tables without changing auth.
create table if not exists public.myworks_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workspace jsonb not null default '{}'::jsonb,
  schema_version text not null default 'cloud-0.1',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.myworks_workspaces enable row level security;

drop policy if exists "Users can read their own MyWorks workspace" on public.myworks_workspaces;
drop policy if exists "Users can insert their own MyWorks workspace" on public.myworks_workspaces;
drop policy if exists "Users can update their own MyWorks workspace" on public.myworks_workspaces;

create policy "Users can read their own MyWorks workspace"
  on public.myworks_workspaces for select
  using (auth.uid() = user_id);

create policy "Users can insert their own MyWorks workspace"
  on public.myworks_workspaces for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own MyWorks workspace"
  on public.myworks_workspaces for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on table public.myworks_workspaces from anon;
grant select, insert, update on table public.myworks_workspaces to authenticated;

create or replace function public.touch_myworks_workspace_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists myworks_workspaces_touch_updated_at on public.myworks_workspaces;
create trigger myworks_workspaces_touch_updated_at
before update on public.myworks_workspaces
for each row execute function public.touch_myworks_workspace_updated_at();
