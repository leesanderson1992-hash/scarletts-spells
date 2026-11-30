begin;
-- Extend only the existing lesson-only exception. This neither enrols a child
-- in Review nor changes the Review rollout gate. Greek stored-runtime checks
-- apply even when the generic adopter is invoked directly by service_role.
do $migration$ declare original text;patched text;needle text;
begin
 select pg_get_functiondef('public.adopt_adle_specialist_only_session_r6(uuid)'::regprocedure) into original;
 patched:=replace(original,
   'in (''weak_vowel_word_lab'',''latin_root_word_lab'')',
   'in (''weak_vowel_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'')');
 if patched=original then raise exception 'GREEK_ADOPTION_ROUTE_PATCH_NOT_FOUND';end if;
 needle:='  select rollout_state into v_rollout_state';
 if position(needle in patched)=0 then raise exception 'GREEK_ADOPTION_GUARD_PATCH_NOT_FOUND';end if;
 patched:=replace(patched,needle,$guard$
  if v_assignment.compiled_lesson_snapshot#>>'{route,routeId}'='greek_root_word_lab' then
    perform public.adle_greek_lock_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    perform public.adle_greek_stored_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    if v_assignment.status not in('pending','completed') then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
  end if;
  select rollout_state into v_rollout_state$guard$);
 execute patched;
end $migration$;

create function public.adopt_adle_greek_session_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;o public.adle_today_session_orchestrations%rowtype;result jsonb;
begin
 perform 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false) for share;
 if not found then raise exception 'GREEK_CHECKPOINT_OWNERSHIP_INVALID';end if;
 select * into h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if not found then raise exception 'GREEK_CHECKPOINT_OWNERSHIP_INVALID';end if;
 perform public.adle_greek_lock_runtime_v1(h.id,p_child_id,p_parent_user_id);
 perform public.adle_greek_stored_runtime_v1(h.id,p_child_id,p_parent_user_id);
 -- A Review-backed day already owns its orchestration. Only a genuinely
 -- lesson-only day goes through the generic adoption exception.
 select * into o from public.adle_today_session_orchestrations where daily_assignment_id=h.id for update;
 if found then
  result:=jsonb_build_object('ok',true,'adopted',true,'nextMajorStage',o.major_stage);
 else
  result:=public.adopt_adle_specialist_only_session_r6(h.id);
  select * into strict o from public.adle_today_session_orchestrations where daily_assignment_id=h.id;
 end if;
 if o.child_id<>p_child_id or o.parent_user_id<>p_parent_user_id or o.assignment_date<>h.assignment_date or o.specialist_generation_status<>'ready' or o.major_stage<>(case when h.status='completed' then 'session_complete' else 'specialist_lesson' end) or result->>'adopted'<>'true' then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
 return result;
end $$;
revoke all on function public.adopt_adle_greek_session_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.adopt_adle_greek_session_v1(uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
