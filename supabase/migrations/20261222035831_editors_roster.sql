-- Editor roster for the "Editor" dropdown. projects.editor keeps the name as text,
-- so history and older multi-editor values ("Abhilash, Aryan") stay readable.
create table public.editors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  freelancer boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.editors enable row level security;
create policy team_read on public.editors for select to authenticated using (public.is_team());
create policy team_write on public.editors for insert to authenticated with check (public.is_team());
create policy team_update on public.editors for update to authenticated using (public.is_team()) with check (public.is_team());

insert into public.editors (name, freelancer) values
  ('Divyansh', false),
  ('Neel', false),
  ('Satyam', false),
  ('Yatharth', false),
  ('Peter', false),
  ('Shubh', false),
  ('Aryan', false),
  ('Sagar', false),
  ('Sinan', false),
  ('Abhilash', true),
  ('Gagan', true)
on conflict (name) do nothing;
