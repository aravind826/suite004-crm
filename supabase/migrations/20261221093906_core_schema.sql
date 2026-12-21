-- ===== Core tables =====
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  aliases text[] not null default '{}',
  contacts text[] not null default '{}',        -- emails / phone numbers / names used to match briefs
  whatsapp_groups text[] not null default '{}',
  tier text not null default 'premium',
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id text primary key default gen_random_uuid()::text,
  client_id uuid references public.clients(id),
  client_name text not null,                    -- as given; kept even when unmatched
  title text not null,
  project_type text check (project_type in ('motion','cinematic')),
  aspect_ratio text,
  status text not null default 'Brief'
    check (status in ('Brief','In edit','Internal review','With client','Revisions','On hold','Delivered')),
  prio text not null default 'med' check (prio in ('high','med','low')),
  due_at timestamptz,                           -- client deadline
  due_time_confirmed boolean not null default false,
  sent_on date,                                 -- latest version sent to client
  editor text,
  pm text default 'Aravind',
  next_action text,
  link text,
  notes text,
  source text not null default 'manual' check (source in ('board','tally','whatsapp','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.projects (status);
create index on public.projects (client_id);
create index on public.projects (due_at);

create table public.tally_submissions (
  response_id text primary key,
  form_id text,
  received_at timestamptz not null default now(),
  payload jsonb not null,
  project_id text references public.projects(id),
  processed boolean not null default false,
  error text
);

create table public.briefs (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects(id) on delete cascade,
  response_id text references public.tally_submissions(response_id),
  submitted_name text,
  contact text,
  project_type text,
  aspect_ratio text,
  raw_files_url text,
  brand_guidelines text,
  reference_links text,
  notes text,
  target_date date,
  missing text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.project_events (
  id bigint generated always as identity primary key,
  project_id text not null references public.projects(id) on delete cascade,
  at timestamptz not null default now(),
  source text not null default 'app',
  actor text,
  change jsonb not null,
  evidence text,
  confidence numeric
);
create index on public.project_events (project_id, at desc);

create table public.review_queue (
  id bigint generated always as identity primary key,
  project_id text references public.projects(id) on delete cascade,
  kind text not null,                -- e.g. 'needs_client', 'status_change'
  proposed jsonb,
  reason text,
  evidence text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  client_id uuid references public.clients(id),
  kind text not null default 'client' check (kind in ('client','editor','internal')),
  read_up_to timestamptz
);

create table public.sync_runs (
  id bigint generated always as identity primary key,
  source text not null,              -- 'whatsapp' | 'tally' | 'board_migration'
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  changes int default 0,
  note text
);

create table public.team_allowlist (
  email text primary key
);

-- ===== Helpers =====
create or replace function public.is_team()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (auth.jwt() ->> 'email') ~* '@(editlobby\.team|editlobby\.com|424house\.com)$'
    or exists (select 1 from public.team_allowlist a where lower(a.email) = lower(auth.jwt() ->> 'email')),
    false)
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger projects_touch before update on public.projects
for each row execute function public.touch_updated_at();

-- Log every meaningful change to project_events automatically
create or replace function public.log_project_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare d jsonb := '{}'::jsonb; src text := coalesce(nullif(current_setting('app.source', true), ''), 'app');
begin
  if tg_op = 'INSERT' then
    insert into public.project_events(project_id, source, actor, change)
    values (new.id, src, coalesce(auth.jwt() ->> 'email', src), jsonb_build_object('created', jsonb_build_object('status', new.status, 'due_at', new.due_at)));
    return new;
  end if;
  if new.status is distinct from old.status then d := d || jsonb_build_object('status', jsonb_build_array(old.status, new.status)); end if;
  if new.due_at is distinct from old.due_at then d := d || jsonb_build_object('due_at', jsonb_build_array(old.due_at, new.due_at)); end if;
  if new.editor is distinct from old.editor then d := d || jsonb_build_object('editor', jsonb_build_array(old.editor, new.editor)); end if;
  if new.next_action is distinct from old.next_action then d := d || jsonb_build_object('next_action', jsonb_build_array(old.next_action, new.next_action)); end if;
  if new.prio is distinct from old.prio then d := d || jsonb_build_object('prio', jsonb_build_array(old.prio, new.prio)); end if;
  if d <> '{}'::jsonb then
    insert into public.project_events(project_id, source, actor, change)
    values (new.id, src, coalesce(auth.jwt() ->> 'email', src), d);
  end if;
  return new;
end $$;

create trigger projects_log after insert or update on public.projects
for each row execute function public.log_project_change();

-- ===== Row-level security: team only, nobody deletes through the API =====
do $$
declare t text;
begin
  foreach t in array array['clients','projects','tally_submissions','briefs','project_events','review_queue','chats','sync_runs','team_allowlist'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy team_read on public.clients for select to authenticated using (public.is_team());
create policy team_write on public.clients for insert to authenticated with check (public.is_team());
create policy team_update on public.clients for update to authenticated using (public.is_team()) with check (public.is_team());

create policy team_read on public.projects for select to authenticated using (public.is_team());
create policy team_write on public.projects for insert to authenticated with check (public.is_team());
create policy team_update on public.projects for update to authenticated using (public.is_team()) with check (public.is_team());

create policy team_read on public.briefs for select to authenticated using (public.is_team());
create policy team_read on public.project_events for select to authenticated using (public.is_team());
create policy team_read on public.review_queue for select to authenticated using (public.is_team());
create policy team_update on public.review_queue for update to authenticated using (public.is_team()) with check (public.is_team());
create policy team_read on public.chats for select to authenticated using (public.is_team());
create policy team_read on public.sync_runs for select to authenticated using (public.is_team());
-- tally_submissions (raw payloads) and team_allowlist: no API access at all; service role only.

-- Live updates for the app
alter publication supabase_realtime add table public.projects, public.review_queue;
