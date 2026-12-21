-- ingest_tally now also skips a submission already saved by the other route (webhook vs scheduled
-- API sync), matching on response id or on respondent + submission time. Adds assign_client().
create or replace function public.ingest_tally(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d jsonb := p -> 'data';
  rid text := d ->> 'responseId';
  v_respondent text := nullif(d ->> 'respondentId', '');
  v_submitted timestamptz;
  v_source text := case when p ->> 'source' = 'api' then 'api' else 'webhook' end;
  f jsonb;
  lbl text;
  v_name text; v_title text; v_type text; v_ratio text; v_contact text;
  v_raw text; v_brand text; v_refs text; v_notes text; v_date text;
  v_client uuid; v_client_name text;
  v_due timestamptz; v_date_d date;
  v_missing text[] := '{}';
  v_pid text; v_prio text := 'med';
  existing text;
begin
  if rid is null then raise exception 'payload has no data.responseId'; end if;
  begin v_submitted := nullif(d ->> 'createdAt', '')::timestamptz; exception when others then v_submitted := null; end;

  -- Idempotent across webhook retries AND the scheduled API sync
  existing := public.tally_already_ingested(rid, v_respondent, v_submitted);
  if existing is not null then
    return jsonb_build_object('project_id', existing, 'duplicate', true);
  end if;

  insert into public.tally_submissions(response_id, form_id, payload, respondent_id, submitted_at, source)
  values (rid, d ->> 'formId', p, v_respondent, v_submitted, v_source)
  on conflict (response_id) do update set payload = excluded.payload, received_at = now(),
    respondent_id = excluded.respondent_id, submitted_at = excluded.submitted_at, source = excluded.source;

  -- Map fields by label (Tally keys are random, labels are stable)
  for f in select * from jsonb_array_elements(coalesce(d -> 'fields', '[]'::jsonb)) loop
    lbl := lower(coalesce(f ->> 'label', ''));
    if lbl like '%name/company%' or lbl like '%company name%' or lbl like 'your name%' or lbl = 'name' then v_name := public.tally_field_text(f);
    elsif lbl like 'project name%' then v_title := public.tally_field_text(f);
    elsif lbl like 'project type%' then v_type := public.tally_field_text(f);
    elsif lbl like 'aspect ratio%' then v_ratio := public.tally_field_text(f);
    elsif lbl like '%email%' or lbl like '%whatsapp%' then v_contact := public.tally_field_text(f);
    elsif lbl like 'raw file%' then v_raw := public.tally_field_text(f);
    elsif lbl like 'brand guideline%' then v_brand := public.tally_field_text(f);
    elsif lbl like 'reference%' then v_refs := public.tally_field_text(f);
    elsif lbl like 'additional note%' then v_notes := public.tally_field_text(f);
    elsif lbl like '%delivery date%' or lbl like '%deadline%' then v_date := public.tally_field_text(f);
    end if;
  end loop;

  -- Match the client: exact name/alias, then contact, then name contained in the answer
  select c.id, c.name into v_client, v_client_name from public.clients c
  where lower(c.name) = lower(trim(v_name))
     or lower(trim(v_name)) = any (select lower(a) from unnest(c.aliases) a)
  limit 1;
  if v_client is null and not public.tally_blank(v_contact) then
    select c.id, c.name into v_client, v_client_name from public.clients c
    where exists (select 1 from unnest(c.contacts) k where lower(v_contact) like '%' || lower(k) || '%')
    limit 1;
  end if;
  if v_client is null and v_name is not null then
    select c.id, c.name into v_client, v_client_name from public.clients c
    where lower(v_name) like '%' || lower(c.name) || '%'
       or exists (select 1 from unnest(c.aliases) a where length(a) > 3 and lower(v_name) like '%' || lower(a) || '%')
    order by length(c.name) desc limit 1;
  end if;

  -- Deadline: the form gives a date only -> end of that day IST, time unconfirmed
  begin
    v_date_d := v_date::date;
    v_due := (v_date_d + time '23:59') at time zone 'Asia/Kolkata';
  exception when others then v_date_d := null; v_due := null;
  end;
  if v_due is not null and v_due < now() + interval '3 days' then v_prio := 'high'; end if;

  if public.tally_blank(v_title) then v_missing := array_append(v_missing, 'project name'); end if;
  if public.tally_blank(v_raw) then v_missing := array_append(v_missing, 'raw files'); end if;
  if public.tally_blank(v_brand) then v_missing := array_append(v_missing, 'brand guidelines'); end if;
  if public.tally_blank(v_refs) then v_missing := array_append(v_missing, 'references'); end if;
  if v_due is null then v_missing := array_append(v_missing, 'delivery date'); end if;
  if public.tally_blank(v_ratio) then v_missing := array_append(v_missing, 'aspect ratio'); end if;

  perform set_config('app.source', 'tally', true);

  insert into public.projects(client_id, client_name, title, project_type, aspect_ratio, status, prio,
                              due_at, due_time_confirmed, pm, next_action, link, notes, source)
  values (
    v_client,
    coalesce(v_client_name, nullif(trim(v_name), ''), 'Unknown'),
    coalesce(nullif(trim(v_title), ''), 'Untitled brief'),
    case when v_type ilike '%motion%' then 'motion' when v_type ilike '%cinematic%' then 'cinematic' end,
    v_ratio, 'Brief', v_prio, v_due, false, 'Aravind',
    'New brief: confirm delivery time (IST) and assign an editor'
      || case when cardinality(v_missing) > 0 then '. Missing: ' || array_to_string(v_missing, ', ') else '' end,
    case when v_raw ~* '^https://' then v_raw end,
    v_notes, 'tally')
  returning id into v_pid;

  insert into public.briefs(project_id, response_id, submitted_name, contact, project_type, aspect_ratio,
                            raw_files_url, brand_guidelines, reference_links, notes, target_date, missing)
  values (v_pid, rid, v_name, v_contact, v_type, v_ratio, v_raw, v_brand, v_refs, v_notes, v_date_d, v_missing);

  if v_client is null then
    insert into public.review_queue(project_id, kind, reason, evidence)
    values (v_pid, 'needs_client', 'Brief could not be matched to a client',
            'Submitted as: ' || coalesce(v_name, '(blank)') || ' / ' || coalesce(v_contact, ''));
  end if;

  update public.tally_submissions set processed = true, project_id = v_pid, error = null where response_id = rid;

  return jsonb_build_object('project_id', v_pid, 'client', v_client_name, 'client_matched', v_client is not null,
                            'due_at', v_due, 'missing', to_jsonb(v_missing), 'duplicate', false, 'source', v_source);
end $$;

revoke all on function public.ingest_tally(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_tally(jsonb) to service_role;

-- Team members may assign a client to a brief and resolve the review item in one step
create or replace function public.assign_client(p_project_id text, p_client_name text, p_create boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_client uuid; v_name text;
begin
  if not public.is_team() then raise exception 'not allowed'; end if;
  select id, name into v_client, v_name from public.clients where lower(name) = lower(trim(p_client_name));
  if v_client is null then
    if not p_create then raise exception 'client % not found', p_client_name; end if;
    insert into public.clients(name) values (trim(p_client_name)) returning id, name into v_client, v_name;
  end if;
  perform set_config('app.source', 'app', true);
  update public.projects set client_id = v_client, client_name = v_name where id = p_project_id;
  update public.review_queue set status = 'approved', decided_at = now(), decided_by = auth.jwt() ->> 'email'
  where project_id = p_project_id and kind = 'needs_client' and status = 'pending';
  return jsonb_build_object('client_id', v_client, 'client', v_name);
end $$;
revoke all on function public.assign_client(text, text, boolean) from public, anon;
grant execute on function public.assign_client(text, text, boolean) to authenticated;
