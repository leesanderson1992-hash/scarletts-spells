-- Review Finish must serialize ASCII contract keys in the same order as
-- canonicalSnapshotJson. Database locale order sorts scheduleWordId after
-- schedulerReducerInputState; JavaScript sorts it before. Keep the existing
-- shared serializer and all issued snapshots/receipts unchanged.
begin;

create function public.adle_review_finish_json_text_v1(p_value jsonb)
returns text language plpgsql immutable strict set search_path=public as $$
declare v_result text;
begin
  if jsonb_typeof(p_value)='object' then
    select '{'||coalesce(string_agg(to_jsonb(e.key)::text||':'||
      public.adle_review_finish_json_text_v1(e.value),',' order by e.key collate "C"),'')||'}'
      into v_result from jsonb_each(p_value) e;
    return v_result;
  elsif jsonb_typeof(p_value)='array' then
    select '['||coalesce(string_agg(public.adle_review_finish_json_text_v1(e.value),
      ',' order by e.ordinality),'')||']' into v_result
      from jsonb_array_elements(p_value) with ordinality e(value,ordinality);
    return v_result;
  end if;
  return p_value::text;
end $$;

create function public.adle_review_finish_json_sha256_v1(p_value jsonb)
returns text language sql immutable strict set search_path=public,extensions as $$
  select encode(extensions.digest(convert_to(
    public.adle_review_finish_json_text_v1(p_value),'utf8'),'sha256'),'hex')
$$;
revoke all on function public.adle_review_finish_json_text_v1(jsonb),
  public.adle_review_finish_json_sha256_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_review_finish_json_text_v1(jsonb),
  public.adle_review_finish_json_sha256_v1(jsonb) to service_role;

-- Preserve the installed ownership, security, guards and completion behavior.
-- Only these two Review writers adopt the corrected serialization boundary.
do $$
declare target regprocedure; definition text; expected_calls integer;
begin
  for target,expected_calls in select * from (values
    ('public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text)'::regprocedure,2),
    ('public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)'::regprocedure,1)
  ) functions(signature,calls) loop
    definition:=pg_get_functiondef(target);
    if (length(definition)-length(replace(definition,'public.adle_canonical_json_sha256_v1(','')))
      /length('public.adle_canonical_json_sha256_v1(') <> expected_calls
    then raise exception 'review_finish_canonical_boundary_drift: %',target; end if;
    execute replace(definition,'public.adle_canonical_json_sha256_v1(',
      'public.adle_review_finish_json_sha256_v1(');
  end loop;
end $$;
-- Explicitly reassert the privileged writer boundary after replacing their
-- definitions; do not rely on installed or platform default ACLs.
revoke all on function public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text),
  public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)
  from public,anon,authenticated;
grant execute on function public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text),
  public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)
  to service_role;
commit;
