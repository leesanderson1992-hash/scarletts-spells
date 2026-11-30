-- Owner-approved one-authentic-family fallback. Historical snapshots retain
-- their two-target cardinality; practice never acquires learner lineage.
begin;

create function public.adle_base_word_practice_family_payload_valid_v1(p jsonb)
returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare practice jsonb; target jsonb; slot jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object'
    or p->>'familySelectionPolicyVersion' is distinct from 'base_word_reviewed_practice_family_v1'
    or jsonb_typeof(p->'authenticTargets') is distinct from 'array'
    or jsonb_typeof(p->'familySections') is distinct from 'array'
    or jsonb_typeof(p->'independentSlots') is distinct from 'array'
    or jsonb_typeof(p->'independentWords') is distinct from 'array'
    or jsonb_array_length(p->'authenticTargets')<>1
    or jsonb_array_length(p->'familySections')<>2
    or jsonb_array_length(p->'independentSlots')<>6
    or jsonb_array_length(p->'independentWords')<>6
    or (select count(distinct s->>'baseFamilyKey') from jsonb_array_elements(p->'familySections') s)<>2
    or (select count(distinct s#>>'{baseWord,canonicalWordId}') from jsonb_array_elements(p->'familySections') s)<>2
    or (select count(distinct s->>'canonicalWordId') from jsonb_array_elements(p->'independentSlots') s)<>6
    or (select count(*) from jsonb_array_elements(p->'familySections') s where jsonb_array_length(s->'authenticTargetWordIds')=0)<>1
    or (select count(*) from jsonb_array_elements(p->'familySections') s where jsonb_array_length(s->'authenticTargetWordIds')=1)<>1
    or (select count(*) from jsonb_array_elements(p->'independentSlots') s where s->>'assignmentRole'='primary_authentic_target')<>1
    then return false; end if;
  target:=p->'authenticTargets'->0;
  if nullif(target->>'canonicalWordId','') is null or nullif(target->>'learningItemId','') is null
    or nullif(target->>'sourceRef','') is null then return false; end if;
  select s into practice from jsonb_array_elements(p->'familySections') s where jsonb_array_length(s->'authenticTargetWordIds')=0;
  if not exists(select 1 from jsonb_array_elements(p->'familySections') s
      where s->'authenticTargetWordIds' ? (target->>'canonicalWordId'))
    or not exists(select 1 from jsonb_array_elements(p->'independentSlots') s
      where s->>'baseFamilyKey'=practice->>'baseFamilyKey' and s->>'canonicalWordId'<>practice#>>'{baseWord,canonicalWordId}'
        and exists(select 1 from jsonb_array_elements(practice->'guidedWords') w
          where w->>'canonicalWordId'=s->>'canonicalWordId' and jsonb_array_length(w->'parts')>1))
    then return false; end if;
  for slot in select value from jsonb_array_elements(p->'independentSlots') loop
    if not exists(select 1 from jsonb_array_elements(p->'familySections') s,
          jsonb_array_elements(s->'guidedWords') w where s->>'baseFamilyKey'=slot->>'baseFamilyKey'
          and w->>'canonicalWordId'=slot->>'canonicalWordId')
      or not exists(select 1 from jsonb_array_elements(p->'independentWords') w where w->>'canonicalWordId'=slot->>'canonicalWordId')
      or slot->>'assignmentRole' is null
      or slot->>'assignmentRole' not in ('primary_authentic_target','queued_family_practice','generated_family_practice')
      or (slot->>'assignmentRole'='primary_authentic_target' and (
        slot->>'provenance' is distinct from 'authentic_target' or slot->>'learnerProvenance' is distinct from 'verified_misspelling'
        or slot->>'canonicalWordId' is distinct from target->>'canonicalWordId'
        or nullif(slot->>'learningItemId','') is null or slot->>'learningItemId' is distinct from target->>'learningItemId'))
      or (slot->>'assignmentRole'='queued_family_practice' and (
        slot->>'provenance' is distinct from 'transfer' or slot->>'learnerProvenance' is distinct from 'verified_misspelling'
        or nullif(slot->>'learningItemId','') is null))
      or (slot->>'assignmentRole'='generated_family_practice' and (
        slot->>'provenance' is distinct from 'transfer' or slot->>'learnerProvenance' is distinct from 'generated_family_practice'
        or slot->'learningItemId' is distinct from 'null'::jsonb))
      or (slot->>'baseFamilyKey'=practice->>'baseFamilyKey' and slot->>'assignmentRole' is distinct from 'generated_family_practice')
      then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $$;
revoke all on function public.adle_base_word_practice_family_payload_valid_v1(jsonb) from public,anon;
grant execute on function public.adle_base_word_practice_family_payload_valid_v1(jsonb) to authenticated,service_role;

do $migration$
declare definition text; old text; replacement text;
begin
  definition:=pg_get_functiondef('public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(jsonb)'::regprocedure);
  old:='  for v_activity in select value from jsonb_array_elements(p_snapshot->''activities'') loop';
  replacement:=$guard$  if v_route='base_word_lab' and p_snapshot#>'{payload,resolvedLesson,sourcePayload}' ? 'familySelectionPolicyVersion'
      and not public.adle_base_word_practice_family_payload_valid_v1(p_snapshot#>'{payload,resolvedLesson,sourcePayload}')
    then return false; end if;
$guard$||old;
  if position(old in definition)=0 then raise exception 'Base Word structural validator predecessor differs'; end if;
  execute replace(definition,old,replacement);
end $migration$;

do $migration$
declare signature text; definition text; old text; replacement text;
begin
  foreach signature in array array[
    'public.complete_adle_base_word_family_pilot_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)',
    'public.complete_adle_base_word_family_pilot_v2(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)'
  ] loop
    definition:=pg_get_functiondef(signature::regprocedure);
    old:='not between 2 and 6';
    replacement:=$guard$not between (select case when public.adle_base_word_practice_family_payload_valid_v1(
      assignment.compiled_lesson_snapshot#>'{payload,resolvedLesson,sourcePayload}') then 1 else 2 end
      from public.daily_assignments assignment where assignment.id=p_assignment_id
        and assignment.child_id=p_child_id and assignment.parent_user_id=p_parent_user_id) and 6$guard$;
    if position(old in definition)=0 then raise exception 'Base Word completion predecessor differs: %',signature; end if;
    execute replace(definition,old,replacement);
  end loop;
end $migration$;

commit;
