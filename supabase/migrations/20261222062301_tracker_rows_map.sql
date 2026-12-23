-- One row per Premium clients tracker row, pointing at the project it became or was matched to.
-- The 2-hourly sync uses it to spot new rows and status changes without creating duplicates.
create table public.tracker_rows (
  ref text primary key,                 -- '<tab>#<n>'
  project_id text references public.projects(id) on delete set null,
  match text not null check (match in ('created','matched','skipped')),
  sheet_status text,
  row jsonb not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.tracker_rows enable row level security;
create policy team_read on public.tracker_rows for select to authenticated using (public.is_team());
