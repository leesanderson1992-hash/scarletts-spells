begin;
-- The learner sees the resolved immutable presentation. Its reflection is
-- authoritative for modern snapshots; legacy item payloads retain their own
-- prompt. Keep the existing ownership, release, evidence and atomicity checks.
do $migration$
declare body text; old_value text := $old$    or p_reflection->>'contentVersion'<>v_payload->>'contentVersion'
    or p_reflection->>'promptKey'<>v_payload#>>'{activities,reflection,promptKey}'
    or p_reflection->>'promptText'<>v_payload#>>'{activities,reflection,promptText}'$old$;
  new_value text := $new$    or p_reflection->>'contentVersion' is distinct from v_payload->>'contentVersion'
    or nullif(btrim(p_reflection->>'promptKey'),'') is null
    or nullif(btrim(p_reflection->>'promptText'),'') is null
    or p_reflection->>'promptKey' is distinct from (case
      when v_header.compiled_lesson_snapshot#>>'{payload,kind}'='compound_word_lesson_v2'
        then v_header.compiled_lesson_snapshot#>>'{payload,resolvedLesson,reflection,promptKey}'
      else v_payload#>>'{activities,reflection,promptKey}' end)
    or p_reflection->>'promptText' is distinct from (case
      when v_header.compiled_lesson_snapshot#>>'{payload,kind}'='compound_word_lesson_v2'
        then v_header.compiled_lesson_snapshot#>>'{payload,resolvedLesson,reflection,promptText}'
      else v_payload#>>'{activities,reflection,promptText}' end)$new$;
begin
 select pg_get_functiondef('public.complete_adle_release_bound_word_lab_v2(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)'::regprocedure) into body;
 if position(new_value in body)>0 then return; end if;
 if (length(body)-length(replace(body,old_value,'')))/length(old_value)<>1 then
   raise exception 'COMPOUND_FROZEN_REFLECTION_FUNCTION_CHANGED'; end if;
 body:=replace(body,old_value,new_value);
 if position('    or v_evidence_route_count<>8' in body)=0 then
   raise exception 'COMPOUND_EVIDENCE_COUNT_FUNCTION_CHANGED'; end if;
 body:=replace(body,'    or v_evidence_route_count<>8',$evidence$    or exists(
      with expected as (
        select event.id attempt_event_id,learning.id learning_item_id,p_micro_skill_key micro_skill_key
        from public.adle_assignment_attempt_events event
        join public.assignment_items item on item.id=event.assignment_item_id
        join public.adle_learning_items learning
          on learning.id=nullif(item.metadata->>'adleLearningItemRef','')::uuid
          and learning.child_id=p_child_id and learning.canonical_word_id=event.canonical_word_id
          and learning.micro_skill_key=p_micro_skill_key and learning.source_kind='verified_misspelling'
          and learning.row_status='active'
        where event.daily_assignment_id=p_assignment_id and item.daily_assignment_id=p_assignment_id
          and event.canonical_word_id is not null
      ), actual as (
        select route.attempt_event_id,route.learning_item_id,route.micro_skill_key
        from public.adle_assignment_attempt_event_routes route
        join public.adle_assignment_attempt_events event on event.id=route.attempt_event_id
        where event.daily_assignment_id=p_assignment_id
      )
      (select * from expected except select * from actual)
      union all (select * from actual except select * from expected)
    )$evidence$);
 execute body;
end $migration$;
notify pgrst,'reload schema';
commit;
