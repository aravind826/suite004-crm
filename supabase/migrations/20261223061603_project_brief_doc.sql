-- PM-written edit brief for a project (overview, assets, script beats, style, deliverables).
-- Rendered as the "Brief PDF" download. Null = build it from the Tally brief and project fields.
alter table public.projects add column if not exists brief_doc jsonb;
comment on column public.projects.brief_doc is 'Edit brief written by the PM: {overview, keyChange, assets[], howShot, structureIntro, beats[], style[], deliverablesIntro, deliverables[], issued}';
