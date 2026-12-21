-- Trigger-only function: nobody calls it directly
revoke all on function public.log_project_change() from public, anon, authenticated;
-- Used inside RLS policies for signed-in users; never by anonymous visitors
revoke all on function public.is_team() from public, anon;
grant execute on function public.is_team() to authenticated;
-- Helpers used only by ingest_tally
revoke all on function public.tally_field_text(jsonb) from public, anon, authenticated;
revoke all on function public.tally_blank(text) from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
