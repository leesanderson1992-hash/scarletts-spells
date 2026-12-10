begin;

-- Retain immutable resolver authority for suffix targets with later suffixes.
create or replace function public.adle_dynamic_affix_specialist_snapshot_is_structurally_valid_v3(p_snapshot jsonb)
returns boolean language plpgsql immutable security definer
set search_path = public, extensions, pg_temp as $$
declare v_activity jsonb; v_binding jsonb; v_ordinal integer; v_item_count integer; v_target_count integer; v_word jsonb;
begin
  v_item_count := coalesce((p_snapshot#>>'{assignment,itemCount}')::integer, 0);
  select count(*) into v_target_count from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,sourcePayload,words,lesson}') w where w.value ? 'targetSuffix';
  if jsonb_typeof(p_snapshot) <> 'object'
    or (select count(*) from jsonb_object_keys(p_snapshot)) <> 15
    or p_snapshot->>'snapshotSchemaVersion' <> '3'
    or p_snapshot->>'compilerVersion' <> 'adle_specialist_snapshot_compiler_v3'
    or p_snapshot->>'validatorVersion' <> 'adle_specialist_snapshot_validator_v3'
    or p_snapshot->>'canonicalContractRegistryVersion' <> 'adle_specialist_canonical_contracts_v1'
    or p_snapshot#>>'{route,routeId}' <> 'dynamic_affix_word_lab'
    or p_snapshot#>>'{route,routeVersion}' <> 'v3'
    or p_snapshot#>>'{recipe,recipeKey}' <> 'dynamic_affix_word_lab'
    or p_snapshot#>>'{recipe,recipeVersion}' <> 'v3'
    or p_snapshot#>>'{payload,kind}' <> 'dynamic_affix_lesson_v3'
    or p_snapshot#>>'{payload,version}' <> '3'
    or jsonb_typeof(p_snapshot#>'{payload,resolvedLesson}') <> 'object'
    or p_snapshot#>>'{runtime,adapterKey}' <> 'dynamic_affix_v3'
    or p_snapshot#>>'{runtime,rendererKey}' <> 'morphology_guided'
    or p_snapshot#>>'{assignment,generationSource}' <> 'adle_composer_v1'
    or v_item_count not in (16,18)
    or jsonb_typeof(p_snapshot->'words') <> 'array' or jsonb_array_length(p_snapshot->'words') <> 4
    or jsonb_typeof(p_snapshot->'activities') <> 'array' or jsonb_array_length(p_snapshot->'activities') not in (7,8)
    or jsonb_typeof(p_snapshot->'segments') <> 'array' or jsonb_array_length(p_snapshot->'segments') <> 1
    or jsonb_typeof(p_snapshot->'contentVersions') <> 'array' or jsonb_array_length(p_snapshot->'contentVersions') <> 17 + v_target_count
    or p_snapshot#>>'{provenance,sourceKind}' <> 'compiled_specialist_assignment'
    or p_snapshot#>>'{provenance,fingerprintAlgorithm}' <> 'sha256'
    or p_snapshot#>>'{provenance,fingerprintVersion}' <> '1'
    or coalesce(p_snapshot#>>'{provenance,sourceFingerprint}','') !~ '^[a-f0-9]{64}$'
  then return false; end if;

  -- Resolver authority is frozen with the lesson, independent of later edits.
  if (select count(*) from jsonb_array_elements(p_snapshot->'contentVersions') a
      where a.value->>'authorityType'='suffix_resolver_mapping') <> v_target_count then return false; end if;
  for v_word in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,sourcePayload,words,lesson}') where value ? 'targetSuffix' loop
    if v_word->>'source' is distinct from 'authentic'
      or (select count(*) from jsonb_array_elements(p_snapshot->'contentVersions') a
        where a.value->>'authorityType'='suffix_resolver_mapping'
          and a.value->>'authorityId' like (v_word->>'canonicalWordId') || ':resolver:%'
          and a.value->>'version'='suffix-resolver-target-v1'
          and a.value->>'sourceHash' ~ '^[a-f0-9]{64}$') <> 1 then return false; end if;
  end loop;

  for v_activity, v_ordinal in
    select value, ordinality::integer from jsonb_array_elements(p_snapshot->'activities') with ordinality
  loop
    if jsonb_typeof(v_activity) <> 'object'
      or v_activity->>'contractVersion' <> '3' or v_activity->>'order' <> v_ordinal::text
      or nullif(btrim(v_activity->>'activityId'),'') is null
      or jsonb_typeof(v_activity->'itemBindings') <> 'array'
      or jsonb_typeof(v_activity->'wordSnapshotIds') <> 'array'
      or jsonb_typeof(v_activity->'payload') <> 'object'
      or concat(v_activity#>>'{canonical,concept}','.',v_activity#>>'{canonical,mode}','@',v_activity#>>'{canonical,contractVersion}') not in (
        'INTRODUCTION.teaching_page@1','MEANING_DISCOVERY.suffix@1','CLEAVER.find_boundaries@1',
        'MEANING_SORT.meaning@1','WORD_ASSEMBLY.definition_word_builder@1',
        'COVER_CHECK.component_marked@1','DICTATION.target_token@1',
        'LESSON_REFLECTION.standard_lesson_reflection@1')
      or (v_activity->>'ownership' = 'route_owned' and (v_activity->>'activityId' not in ('discover','lesson-reflection') or jsonb_array_length(v_activity->'itemBindings') <> 0))
      or (v_activity->>'ownership' = 'assignment_items' and jsonb_array_length(v_activity->'itemBindings') < 1)
      or v_activity->>'ownership' not in ('route_owned','assignment_items')
    then return false; end if;
    for v_binding in select value from jsonb_array_elements(v_activity->'itemBindings') loop
      if jsonb_typeof(v_binding) <> 'object' or nullif(btrim(v_binding->>'sourceEntityId'),'') is null
        or coalesce(v_binding->>'position','') !~ '^[0-9]+$'
        or v_binding->>'inputSource' <> 'assignment_items.prompt_data' then return false; end if;
    end loop;
  end loop;
  if (select count(*) <> v_item_count from jsonb_array_elements(p_snapshot->'activities') a,
      jsonb_array_elements(a.value->'itemBindings') b)
    or (select count(*) <> count(distinct b.value->>'sourceEntityId') from jsonb_array_elements(p_snapshot->'activities') a,
      jsonb_array_elements(a.value->'itemBindings') b)
    or public.adle_generic_snapshot_json_sha256_v1(p_snapshot #- '{provenance,sourceFingerprint}')
      <> p_snapshot#>>'{provenance,sourceFingerprint}' then return false;
  end if;
  return true;
exception when others then return false;
end $$;

commit;
