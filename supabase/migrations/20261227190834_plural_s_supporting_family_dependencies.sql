begin;
-- Save unresolved native workbook connections without reapproving shared facts
-- or turning supporting Dictionary entries into lesson targets.
create function public.record_plural_s_workbook_family_dependencies(
 p_word uuid,p_expected_reviewed_at timestamptz,p_dependencies jsonb,p_file_hash text,p_actor uuid
) returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare item jsonb;analysis record;part jsonb;revision timestamptz;dictionary_only boolean;n integer:=0;
begin
 if p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or coalesce(p_file_hash,'')!~'^[a-f0-9]{64}$' or jsonb_typeof(p_dependencies) is distinct from 'array'
  or jsonb_array_length(p_dependencies)>20
  or not exists(select 1 from public.micro_skill_catalog where micro_skill_key='D4_INF_PLURALS_S' and is_active and is_assignable)
 then raise exception 'PLURAL_FAMILY_REQUEST_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('plural-family-dependencies:'||p_word::text,0));
 select reviewed_at into revision from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 if revision is null or revision is distinct from p_expected_reviewed_at then raise exception 'PLURAL_FAMILY_SOURCE_CHANGED';end if;
 for item in select value from jsonb_array_elements(p_dependencies) loop
  if jsonb_typeof(item#>'{context,dictionaryOnly}') is distinct from 'boolean' then raise exception 'PLURAL_FAMILY_ROLE_REQUIRED';end if;
  dictionary_only:=(item#>>'{context,dictionaryOnly}')::boolean;
  select * into analysis from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=item->>'senseId';
  select value into part from jsonb_array_elements(analysis.morphology_parts) where value->>'id'=item->>'componentPartId' and value->>'kind' in ('base','root');
  if analysis.id is null or part is null or (not dictionary_only and not exists(
   select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') sense
   where ss.canonical_word_id=p_word and sense->>'id'=item->>'senseId' and sense->>'partOfSpeech'='noun'))
   or (not dictionary_only and (nullif(item#>>'{context,pluralFacts,plural_teaching_base}','') is null
    or item#>>'{context,pluralFacts,plural_meaning_activity}' is distinct from 'match_only'
    or coalesce(item#>>'{context,pluralFacts,plural_singular_sort}','') not in ('Yes','No')))
  then raise exception 'PLURAL_FAMILY_PART_OR_LESSON_CHOICE_INVALID';end if;
  insert into public.teaching_dictionary_family_dependencies(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id,base_form,base_kind,expected_meaning,expected_morphology_id,expected_reviewed_at,context,reviewed_by)
  values('staging','D4_INF_PLURALS_S',p_word,item->>'senseId',part->>'id',lower(part->>'sourceText'),case when part->>'kind'='root' then 'bound_root' else 'free_base' end,part->>'gloss',analysis.id,revision,
   (item->'context')||jsonb_build_object('nativeWorkbookFileHash',p_file_hash),p_actor)
  on conflict(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id) do update
   set expected_morphology_id=excluded.expected_morphology_id,expected_reviewed_at=excluded.expected_reviewed_at,base_form=excluded.base_form,base_kind=excluded.base_kind,expected_meaning=excluded.expected_meaning,
    context=excluded.context,reviewed_by=excluded.reviewed_by,
    confirmed_family_key=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.confirmed_family_key else null end,
    status=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.status else 'waiting' end,
    updated_at=clock_timestamp();
  n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.record_plural_s_workbook_family_dependencies(uuid,timestamptz,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.record_plural_s_workbook_family_dependencies(uuid,timestamptz,jsonb,text,uuid) to service_role;
notify pgrst,'reload schema';
commit;
