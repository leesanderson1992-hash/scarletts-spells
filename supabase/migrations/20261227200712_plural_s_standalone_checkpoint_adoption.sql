begin;
-- Admit a published, child-scoped staging plural lesson to specialist-only
-- checkpoints without changing the child's separate Review rollout policy.
do $migration$
declare definition text;witness text:='  if v_rollout_state is distinct from ''active'' and v_weak_vowel_lesson is not true then';
begin
 select pg_get_functiondef('public.adopt_adle_specialist_only_session_r6(uuid)'::regprocedure) into strict definition;
 if position(witness in definition)=0 or position('PLURAL_SPECIALIST_ADOPTION_SCOPE_INVALID' in definition)>0
 then raise exception 'PLURAL_SPECIALIST_ADOPTION_PREDECESSOR_CHANGED';end if;
 execute replace(definition,witness,$branch$
  if v_assignment.compiled_lesson_snapshot#>>'{route,routeId}'='plural_s_word_lab' then
    if not public.adle_plural_s_snapshot_valid_v3(v_assignment.compiled_lesson_snapshot)
      or not public.adle_plural_s_issued_finish_authority_v1(v_assignment.lesson_route_metadata,v_assignment.child_id)
      or v_assignment.compiled_lesson_snapshot#>>'{payload,resolvedLesson,practiceDate}' is distinct from v_assignment.assignment_date::text
      or not exists(select 1 from public.children c where c.id=v_assignment.child_id
        and c.parent_user_id=v_assignment.parent_user_id and not c.is_archived)
      then raise exception 'PLURAL_SPECIALIST_ADOPTION_SCOPE_INVALID';end if;
    v_weak_vowel_lesson:=true;
  end if;
$branch$||witness);
end $migration$;
notify pgrst,'reload schema';
commit;
