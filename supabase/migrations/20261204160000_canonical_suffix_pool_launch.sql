begin;

-- Canonical readers may exclude unresolved historical members while retaining
-- their immutable membership records. Only the service-owned canonical pool
-- compiler may opt into this atomic scope; ordinary launches keep full legacy
-- coverage. Every submitted new version remains mandatory in the pool.
do $migration$
declare body text; old_value text := $old$  perform public.assert_teaching_dictionary_compiler_witnesses(p_compiler_witnesses,array(
    select canonical_word_id from public.canonical_teaching_dictionary_prefix_members where prefix_profile_id=v_profile and p_route_id='dynamic_prefix_word_lab' and row_status='active' and assignment_eligible
    union select canonical_word_id from public.canonical_teaching_dictionary_suffix_members where suffix_profile_id=v_profile and p_route_id='dynamic_affix_word_lab' and row_status='active' and assignment_eligible
    union select canonical_word_id from public.teaching_dictionary_route_content_versions where id=any(p_versions)));$old$; new_value text := $new$  if p_route_id='dynamic_affix_word_lab' and current_setting('app.teaching_dictionary_canonical_suffix_scope',true)=p_micro_skill_key||':'||p_expected_profile::text then
    perform public.assert_teaching_dictionary_compiler_witnesses(p_compiler_witnesses,
      array(select key::uuid from jsonb_object_keys(p_compiler_witnesses) key));
  else
  perform public.assert_teaching_dictionary_compiler_witnesses(p_compiler_witnesses,array(
    select canonical_word_id from public.canonical_teaching_dictionary_prefix_members where prefix_profile_id=v_profile and p_route_id='dynamic_prefix_word_lab' and row_status='active' and assignment_eligible
    union select canonical_word_id from public.canonical_teaching_dictionary_suffix_members where suffix_profile_id=v_profile and p_route_id='dynamic_affix_word_lab' and row_status='active' and assignment_eligible
    union select canonical_word_id from public.teaching_dictionary_route_content_versions where id=any(p_versions)));
  end if;$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure) into body;
  if position(new_value in body)>0 then return; end if;
  if (length(body)-length(replace(body,old_value,'')))/length(old_value)<>1 then
    raise exception 'TEACHING_CANONICAL_SUFFIX_LAUNCH_FUNCTION_CHANGED'; end if;
  execute replace(body,old_value,new_value);
end $migration$;

create or replace function public.launch_teaching_dictionary_canonical_suffix_v1(
  p_micro_skill_key text,p_versions uuid[],p_expected_profile uuid,p_expected_profile_hash text,
  p_preflight_fingerprint text,p_actor uuid,p_compiler_witnesses jsonb,p_environment text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare ids uuid[]; result uuid; previous_scope text;
begin
  if p_environment not in ('staging','production') or p_environment is null or p_actor is null
    or not p_micro_skill_key=any(array['D4_MOR_SUFFIXES_ABLE_IBLE','D4_MOR_SUFFIXES_FUL_LESS',
      'D4_MOR_SUFFIXES_NESS','D4_MOR_SUFFIXES_MENT','D4_MOR_SUFFIXES_AL','D4_MOR_SUFFIXES_ITY',
      'D4_MOR_SUFFIXES_OUS','D4_MOR_SUFFIXES_LY'])
    or jsonb_typeof(p_compiler_witnesses) is distinct from 'object' then
    raise exception 'TEACHING_CANONICAL_SUFFIX_SCOPE_REQUIRED'; end if;
  ids:=array(select key::uuid from jsonb_object_keys(p_compiler_witnesses) key);
  if cardinality(ids)<4 or exists(select 1 from public.teaching_dictionary_route_content_versions v
      where v.id=any(p_versions) and not v.canonical_word_id=any(ids)) then
    raise exception 'TEACHING_CANONICAL_SUFFIX_CANDIDATE_COVERAGE_REQUIRED'; end if;
  if exists(select 1 from unnest(ids) word_id where
    exists(select 1 from public.teaching_dictionary_pair_latest_decisions veto
      where veto.environment_key=p_environment and veto.canonical_word_id=word_id
        and veto.micro_skill_key=p_micro_skill_key and veto.action='deassign')
    or not exists(select 1 from public.adle_reviewed_word_skill_pairs pair
      join public.adle_reviewed_word_skill_releases release on release.id=pair.release_id and release.environment_key=p_environment
      where pair.canonical_word_id=word_id and pair.micro_skill_key=p_micro_skill_key and pair.relationship_role='demonstrates'
        and not exists(select 1 from public.adle_reviewed_word_skill_withdrawals withdrawn where withdrawn.release_id=release.id))
    or not exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings binding
      where binding.environment_key=p_environment and binding.canonical_word_id=word_id and binding.micro_skill_key=p_micro_skill_key
        and (not exists(select 1 from public.teaching_dictionary_route_content_versions candidate where candidate.id=any(p_versions) and candidate.canonical_word_id=word_id)
          or exists(select 1 from public.teaching_dictionary_route_content_versions candidate
            join public.teaching_dictionary_manager_drafts draft on draft.id=candidate.draft_id
            where candidate.id=any(p_versions) and candidate.canonical_word_id=word_id
              and binding.sense_id=draft.payload#>>array['skillSenseIds',p_micro_skill_key])))
  ) then raise exception 'TEACHING_CANONICAL_SUFFIX_ASSIGNMENT_CHANGED'; end if;
  -- Existing pool words need a live immutable publication, the exact selected
  -- meaning and a current approved relationship. New versions undergo the
  -- original launch's complete editorial, fingerprint and profile checks.
  if exists(select 1 from unnest(ids) word_id where not exists(
    select 1 from public.teaching_dictionary_route_content_versions v
    where v.id=any(p_versions) and v.canonical_word_id=word_id
      and v.route_id='dynamic_affix_word_lab' and v.micro_skill_key=p_micro_skill_key
  ) and not exists(
    select 1 from public.canonical_teaching_dictionary_suffix_members m
    join public.teaching_dictionary_route_content_versions v on v.id=(m.source_metadata->>'contentVersionId')::uuid
      and v.canonical_word_id=m.canonical_word_id and v.route_id='dynamic_affix_word_lab' and v.micro_skill_key=p_micro_skill_key
    join public.teaching_dictionary_route_content_publications publication on publication.content_version_id=v.id
    join public.teaching_dictionary_manager_drafts d on d.id=v.draft_id
    join public.teaching_dictionary_effective_lesson_sense_bindings b on b.canonical_word_id=m.canonical_word_id
      and b.micro_skill_key=p_micro_skill_key and b.environment_key=p_environment
      and b.sense_id=d.payload#>>array['skillSenseIds',p_micro_skill_key]
    where m.suffix_profile_id=p_expected_profile and m.canonical_word_id=word_id
      and m.row_status='active' and m.assignment_eligible and m.review_status='approved_for_first_exposure'
      and d.payload#>>'{canonicalMorphology,analysisStatus}'='approved'
      and jsonb_typeof(d.payload->'senseSet')='object'
      and not exists(select 1 from public.teaching_dictionary_route_content_rollbacks r where r.content_version_id=v.id)
      and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions veto
        where veto.environment_key=p_environment and veto.canonical_word_id=word_id
          and veto.micro_skill_key=p_micro_skill_key and veto.action='deassign')
      and exists(select 1 from public.adle_reviewed_word_skill_pairs pair
        join public.adle_reviewed_word_skill_releases release on release.id=pair.release_id and release.environment_key=p_environment
        where pair.canonical_word_id=word_id and pair.micro_skill_key=p_micro_skill_key and pair.relationship_role='demonstrates'
          and not exists(select 1 from public.adle_reviewed_word_skill_withdrawals withdrawn where withdrawn.release_id=release.id))
  )) then raise exception 'TEACHING_CANONICAL_SUFFIX_PUBLISHED_POOL_CHANGED'; end if;
  perform public.assert_teaching_dictionary_compiler_witnesses(p_compiler_witnesses,ids);
  previous_scope:=current_setting('app.teaching_dictionary_canonical_suffix_scope',true);
  perform set_config('app.teaching_dictionary_canonical_suffix_scope',p_micro_skill_key||':'||p_expected_profile::text,true);
  result:=public.launch_teaching_dictionary_lesson_v2('dynamic_affix_word_lab',p_micro_skill_key,p_versions,
    p_expected_profile,p_expected_profile_hash,p_preflight_fingerprint,p_actor,p_compiler_witnesses);
  perform set_config('app.teaching_dictionary_canonical_suffix_scope',coalesce(previous_scope,''),true);
  return result;
end $$;
revoke all on function public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
