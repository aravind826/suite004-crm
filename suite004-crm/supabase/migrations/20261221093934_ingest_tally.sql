-- Text value of one Tally field (resolves choice option ids to their labels)
create or replace function public.tally_field_text(f jsonb)
returns text language plpgsql immutable set search_path = '' as $$
declare v jsonb := f -> 'value'; out text;
begin
  if v is null or v = 'null'::jsonb then return null; end if;
  if jsonb_typeof(v) = 'array' then
    if f ? 'options' then
      select string_agg(o ->> 'text', ', ') into out
      from jsonb_array_elements(f -> 'options') o
      where o ->> 'id' in (select jsonb_array_elements_text(v));
      if out is not null then return out; end if;
    end if;
    select string_agg(coalesce(e ->> 'url', e #>> '{}'), ', ') into out from jsonb_array_elements(v) e;
    return nullif(trim(out), '');
  end if;
  return nullif(trim(v #>> '{}'), '');
end $$;

-- Treat filler answers as empty
create or replace function public.tally_blank(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t is null or lower(trim(t)) in ('', '-', '--', 'na', 'n/a', 'nil', 'none', 'no', '.', 'tbd', 'tbc')
$$;

-- This migration also created a first version of public.ingest_tally(jsonb). That version had a
-- bug (building the "missing" list failed) and was fully replaced by
-- 20261221094222_ingest_tally_fix_missing_list.sql, so its body is left out here.
