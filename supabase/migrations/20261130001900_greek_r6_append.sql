begin;
-- Called from the shared appender as well as the Greek wrapper: selecting the
-- generic RPC cannot bypass canonical admission or the frozen Review gate.
create function public.assert_adle_greek_append_v1(p_assignment uuid,p_snapshot jsonb,p_items jsonb,p_intakes jsonb,p_metadata jsonb) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;o public.adle_today_session_orchestrations%rowtype;w public.adle_review_workloads_r6%rowtype;
begin
 select * into strict h from public.daily_assignments where id=p_assignment for update;
 if p_intakes is distinct from '[]'::jsonb then raise exception 'GREEK_APPEND_CANNOT_CREATE_NEEDS';end if;
 if h.status<>'pending' or h.compiled_lesson_snapshot is not null or h.lesson_route_metadata is not null or h.assignment_generation_source<>'adle_composer_v1' then raise exception 'GREEK_APPEND_HEADER_INVALID';end if;
 select * into strict o from public.adle_today_session_orchestrations where daily_assignment_id=h.id for update;
 select * into strict w from public.adle_review_workloads_r6 where daily_assignment_id=h.id;
 if o.child_id<>h.child_id or o.parent_user_id<>h.parent_user_id or o.assignment_date<>h.assignment_date or o.major_stage<>'specialist_generation'
  or w.child_id<>h.child_id or w.assignment_date<>h.assignment_date or w.authority_version<>'adle_r6_mixed_per_word_due_v1'
  or w.due_count_at_start<1 or w.session_cap_at_start not between 1 and 10 or w.lesson_allowed_at_start is distinct from (w.due_count_at_start<=w.session_cap_at_start)
  or not w.lesson_allowed_at_start then raise exception 'GREEK_APPEND_REVIEW_GATE_INVALID';end if;
 if not exists(select 1 from public.assignment_items where daily_assignment_id=h.id and position=0 and status='completed')
  or exists(select 1 from public.assignment_items where daily_assignment_id=h.id and (position<>0 or status<>'completed')) then raise exception 'GREEK_APPEND_REVIEW_NOT_COMPLETE';end if;
 perform public.assert_adle_greek_assignment_v1(p_snapshot,p_metadata,p_items,h.child_id,h.parent_user_id,h.assignment_date);
end $$;
revoke all on function public.assert_adle_greek_append_v1(uuid,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;

do $migration$ declare original text;patched text;needle text;
begin
 select pg_get_functiondef('public.append_adle_specialist_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb)'::regprocedure) into original;
 needle:='  select * into v_assignment from public.daily_assignments';
 if position(needle in original)=0 then raise exception 'GREEK_APPEND_SHARED_GUARD_PATCH_NOT_FOUND';end if;
 patched:=replace(original,needle,$guard$
  if p_snapshot#>>'{route,routeId}'='greek_root_word_lab' then
    perform public.assert_adle_greek_append_v1(p_daily_assignment_id,p_snapshot,p_items,p_intakes,p_lesson_route_metadata);
  end if;
  select * into v_assignment from public.daily_assignments$guard$);
 execute patched;
end $migration$;

create function public.append_adle_greek_root_stage_r6(p_daily_assignment_id uuid,p_snapshot jsonb,p_items jsonb,p_intakes jsonb,p_lesson_route_metadata jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;o public.adle_today_session_orchestrations%rowtype;stored jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_daily_assignment_id for update;
 if p_snapshot#>>'{route,routeId}' is distinct from 'greek_root_word_lab' or p_intakes is distinct from '[]'::jsonb then raise exception 'GREEK_APPEND_CONTRACT_INVALID';end if;
 if h.compiled_lesson_snapshot is not null then
  -- A lost append response is retried after the orchestration has advanced.
  -- Compare the complete frozen snapshot and items, not just its claimed hash.
  if h.compiled_lesson_snapshot is distinct from p_snapshot or h.lesson_route_metadata is distinct from p_lesson_route_metadata then raise exception 'GREEK_APPEND_REPLAY_CONFLICT';end if;
  select jsonb_agg(jsonb_build_object('childId',i.child_id,'parentUserId',i.parent_user_id,'domainModule',i.domain_module,'itemType',i.item_type,'sourceType',i.source_type,'sourceEntityId',i.source_entity_id,'templateKey',i.template_key,'targetWord',i.target_word,'position',i.position,'status','ready','promptData',i.prompt_data,'metadata',i.metadata) order by i.position) into stored from public.assignment_items i where i.daily_assignment_id=h.id and i.position>0;
  if stored is distinct from p_items then raise exception 'GREEK_APPEND_REPLAY_CONFLICT';end if;
  select * into strict o from public.adle_today_session_orchestrations where daily_assignment_id=h.id for update;
  if o.child_id<>h.child_id or o.parent_user_id<>h.parent_user_id or o.assignment_date<>h.assignment_date or o.specialist_generation_status<>'ready' or o.major_stage<>(case when h.status='completed' then 'session_complete' else 'specialist_lesson' end) then raise exception 'GREEK_APPEND_STAGE_INVALID';end if;
  perform public.adle_greek_lock_runtime_v1(h.id,h.child_id,h.parent_user_id);
  perform public.adle_greek_stored_runtime_v1(h.id,h.child_id,h.parent_user_id);
  return jsonb_build_object('ok',true,'replayed',true,'nextMajorStage',o.major_stage);
 end if;
 return public.append_adle_specialist_stage_r6(h.id,p_snapshot,p_items,p_intakes,p_lesson_route_metadata);
end $$;
revoke all on function public.append_adle_greek_root_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.append_adle_greek_root_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
