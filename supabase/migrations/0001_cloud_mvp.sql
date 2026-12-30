create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'MyWorks 工作区',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.agent_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tool_name text not null,
  device_name text,
  token_hash text,
  scopes text[] not null default array['records:read', 'records:propose'],
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  last_called_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  project text,
  task text,
  title text not null,
  decision text not null,
  agent_work text,
  result text,
  evidence_status text not null default 'pending' check (evidence_status in ('verified', 'pending', 'failed')),
  open_question text,
  reusable_method text,
  occurred_at timestamptz not null default now(),
  capture_mode text not null default 'explicit' check (capture_mode in ('explicit', 'trusted_auto')),
  state text not null default 'pending' check (state in ('pending', 'confirmed_record', 'needs_polish', 'rejected', 'expired')),
  source_connection_id uuid references public.agent_connections(id) on delete set null,
  idempotency_key text,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  rejected_at timestamptz,
  rejected_by uuid references auth.users(id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists records_workspace_idempotency_key_idx
  on public.records (workspace_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.record_versions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.records(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  edited_by uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.output_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('career_proof', 'skill', 'weekly_review')),
  title text not null,
  body text not null default '',
  status text not null default 'private' check (status in ('private', 'draft', 'needs_polish', 'ready_for_publish', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.output_record_links (
  output_id uuid not null references public.output_items(id) on delete cascade,
  record_id uuid not null references public.records(id) on delete cascade,
  primary key (output_id, record_id)
);

create table if not exists public.agent_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete set null,
  connection_id uuid references public.agent_connections(id) on delete set null,
  event_type text not null,
  idempotency_key text,
  status text not null,
  error_code text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists records_workspace_state_idx on public.records (workspace_id, state, occurred_at desc);
create index if not exists output_items_workspace_status_idx on public.output_items (workspace_id, status, updated_at desc);

create or replace function public.myworks_is_member(target_workspace uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace and user_id = auth.uid()
  );
$$;

create or replace function public.myworks_create_workspace_for_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare new_workspace uuid;
begin
  insert into public.workspaces (owner_id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), 'MyWorks') || ' 工作区')
  returning id into new_workspace;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_workspace, new.id, 'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_myworks on auth.users;
create trigger on_auth_user_created_myworks
after insert on auth.users
for each row execute procedure public.myworks_create_workspace_for_user();

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.agent_connections enable row level security;
alter table public.records enable row level security;
alter table public.record_versions enable row level security;
alter table public.output_items enable row level security;
alter table public.output_record_links enable row level security;
alter table public.agent_events enable row level security;
alter table public.audit_logs enable row level security;

create policy workspaces_member_select on public.workspaces for select using (public.myworks_is_member(id));
create policy workspaces_owner_update on public.workspaces for update using (owner_id = auth.uid());
create policy workspace_members_self_select on public.workspace_members for select using (user_id = auth.uid() or public.myworks_is_member(workspace_id));
create policy agent_connections_member_all on public.agent_connections for all using (public.myworks_is_member(workspace_id)) with check (public.myworks_is_member(workspace_id));
create policy records_member_all on public.records for all using (public.myworks_is_member(workspace_id)) with check (public.myworks_is_member(workspace_id));
create policy record_versions_member_all on public.record_versions for all using (public.myworks_is_member(workspace_id)) with check (public.myworks_is_member(workspace_id));
create policy output_items_member_all on public.output_items for all using (public.myworks_is_member(workspace_id)) with check (public.myworks_is_member(workspace_id));
create policy output_record_links_member_all on public.output_record_links for all using (exists (select 1 from public.output_items o where o.id = output_id and public.myworks_is_member(o.workspace_id)));
create policy agent_events_member_select on public.agent_events for select using (workspace_id is null or public.myworks_is_member(workspace_id));
create policy audit_logs_member_select on public.audit_logs for select using (workspace_id is null or public.myworks_is_member(workspace_id));
