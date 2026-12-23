-- Delivered-work gallery + Premium clients tracker sync
alter table public.projects
  add column if not exists delivered_on date,            -- exact delivery date when known
  add column if not exists delivered_month text           -- 'YYYY-MM' when only the month is known
    check (delivered_month is null or delivered_month ~ '^\d{4}-\d{2}$'),
  add column if not exists revision_rounds int,
  add column if not exists extra_links text[] not null default '{}',
  add column if not exists tracker_ref text unique,        -- '<tab>#<n>' in the Premium clients tracker
  add column if not exists last_client_contact_at timestamptz,  -- for the "client silent N days" timer
  add column if not exists last_our_message_at timestamptz;

alter table public.projects drop constraint if exists projects_source_check;
alter table public.projects add constraint projects_source_check
  check (source in ('board','tally','whatsapp','manual','tracker'));

create index if not exists projects_delivered_idx on public.projects (status, delivered_on desc, delivered_month desc);

-- Editors seen in the tracker who aren't on the dropdown roster stay as text on projects.
-- Recently visited projects, per signed-in person (private to them)
create table if not exists public.project_visits (
  email text not null,
  project_id text not null references public.projects(id) on delete cascade,
  visited_at timestamptz not null default now(),
  primary key (email, project_id)
);
alter table public.project_visits enable row level security;
create policy own_read on public.project_visits for select to authenticated
  using (public.is_team() and lower(email) = lower(auth.jwt() ->> 'email'));
create policy own_insert on public.project_visits for insert to authenticated
  with check (public.is_team() and lower(email) = lower(auth.jwt() ->> 'email'));
create policy own_update on public.project_visits for update to authenticated
  using (public.is_team() and lower(email) = lower(auth.jwt() ->> 'email'))
  with check (public.is_team() and lower(email) = lower(auth.jwt() ->> 'email'));
