-- Reply drafts for clients waiting on us, written by the hourly WhatsApp check (mirrored from the old board).
-- Nothing is ever sent from here: a PM copies the draft and sends it themselves.
create table if not exists public.reply_drafts (
  id text primary key,                     -- chat slug, e.g. 'tiff-x-lobby'
  client text not null,
  chat text,
  since timestamptz,                       -- when the unanswered client message arrived
  asked text,
  draft text not null,
  owner text,
  project_id text references public.projects(id) on delete set null,
  status text not null default 'open' check (status in ('open','done')),
  done_at timestamptz,
  done_by text,
  updated_at timestamptz not null default now()
);
create index if not exists reply_drafts_open_idx on public.reply_drafts (status, since);
alter table public.reply_drafts enable row level security;
create policy team_read on public.reply_drafts for select to authenticated using (public.is_team());
create policy team_update on public.reply_drafts for update to authenticated using (public.is_team()) with check (public.is_team());
alter publication supabase_realtime add table public.reply_drafts;
