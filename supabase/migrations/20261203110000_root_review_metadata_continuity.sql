begin;

create function public.adle_root_word_content_v1(p jsonb) returns jsonb
language sql immutable strict set search_path=public,pg_temp as $$
  select p-'reviewedAt'-'morphologyId'
$$;
revoke all on function public.adle_root_word_content_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_root_word_content_v1(jsonb) to service_role;

-- Keep the release, exact approved family, reviewed source membership, sense
-- selection, exclusions and deassignment guards. Only audit-only rereviews
-- may reuse the frozen published content without another editorial action.
do $$
declare body text; marker text:='full_word.value=w.value';
begin
  select pg_get_functiondef('public.adle_latin_root_reviewed_subset_current_v1(jsonb)'::regprocedure) into body;
  if position(marker in body)=0 then raise exception 'ROOT_REVALIDATION_PREDECESSOR_CHANGED'; end if;
  body:=replace(body,'FUNCTION public.adle_latin_root_reviewed_subset_current_v1(',
    'FUNCTION public.adle_latin_root_reviewed_subset_content_current_v1(');
  execute replace(body,marker,'public.adle_root_word_content_v1(full_word.value)=public.adle_root_word_content_v1(w.value)');
end $$;
revoke all on function public.adle_latin_root_reviewed_subset_content_current_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_latin_root_reviewed_subset_content_current_v1(jsonb) to service_role;

-- Runtime may reuse an already immutable published authority. Package
-- admission continues to require exact current audit IDs and timestamps.
do $$
declare body text; signature text; marker text:='public.adle_latin_root_reviewed_subset_current_v1(';
begin
  foreach signature in array array[
    'public.assert_adle_latin_root_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid)',
    'public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)'
  ] loop
    select pg_get_functiondef(to_regprocedure(signature)) into body;
    if body is null or position(marker in body)=0 then raise exception 'ROOT_RUNTIME_REVALIDATION_PREDECESSOR_CHANGED: %',signature; end if;
    execute replace(body,marker,'public.adle_latin_root_reviewed_subset_content_current_v1(');
  end loop;
end $$;

notify pgrst,'reload schema';
commit;
