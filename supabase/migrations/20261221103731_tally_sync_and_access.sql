-- ===== 1. Tally: one dedupe across webhook + scheduled API sync =====
alter table public.tally_submissions
  add column if not exists respondent_id text,
  add column if not exists submitted_at timestamptz,
  add column if not exists source text not null default 'webhook' check (source in ('webhook','api'));

update public.tally_submissions
set respondent_id = payload->'data'->>'respondentId',
    submitted_at = nullif(payload->'data'->>'createdAt','')::timestamptz
where respondent_id is null;

create index if not exists tally_submissions_respondent_idx on public.tally_submissions (respondent_id, submitted_at);

-- Briefs: "seen" marker drives the New briefs section
alter table public.briefs
  add column if not exists seen_at timestamptz,
  add column if not exists seen_by text;

create policy team_update on public.briefs for update to authenticated using (public.is_team()) with check (public.is_team());

-- Used by ingest_tally: the same submission arriving by webhook and by API is skipped
create or replace function public.tally_already_ingested(p_rid text, p_respondent text, p_at timestamptz)
returns text language sql stable security definer set search_path = '' as $$
  select project_id from public.tally_submissions
  where processed and (
    response_id = p_rid
    or (p_respondent is not null and p_at is not null and respondent_id = p_respondent
        and submitted_at between p_at - interval '2 minutes' and p_at + interval '2 minutes')
  )
  order by received_at limit 1
$$;
revoke all on function public.tally_already_ingested(text, text, timestamptz) from public, anon, authenticated;

-- ===== 2. Sign-in: PMs and founders only (allowlist), not whole domains =====
create or replace function public.is_team()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(exists (
    select 1 from public.team_allowlist a
    where lower(a.email) = lower(auth.jwt() ->> 'email')
  ), false)
$$;
revoke all on function public.is_team() from public, anon;
grant execute on function public.is_team() to authenticated;

alter table public.team_allowlist
  add column if not exists name text,
  add column if not exists role text check (role in ('pm','founder','ops')),
  add column if not exists added_at timestamptz not null default now();

insert into public.team_allowlist(email, name, role) values
  ('aravind@editlobby.team', 'Aravind', 'pm'),
  ('prajjwal@editlobby.team', 'Prajjwal', 'pm'),
  ('unnati@editlobby.team', 'Unnati', 'pm'),
  ('disha@editlobby.com', 'Disha', 'pm'),
  ('nihal@424house.com', 'Nihal', 'founder'),
  ('yosh@424house.com', 'Yosh', 'founder')
on conflict (email) do nothing;

-- Signed-in team members can see who has access (read only)
create policy team_read on public.team_allowlist for select to authenticated using (public.is_team());
create policy team_read on public.tally_submissions for select to authenticated using (false); -- explicit: no API access

-- sync_runs gains a trigger label for the app ("9:40 run", "5:30 run", "manual")
alter table public.sync_runs add column if not exists trigger text;
alter table public.sync_runs add column if not exists found int default 0;
alter table public.sync_runs add column if not exists error text;

alter publication supabase_realtime add table public.briefs, public.sync_runs;
