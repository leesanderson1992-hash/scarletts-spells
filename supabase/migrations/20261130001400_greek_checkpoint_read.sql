begin;
create function public.load_adle_greek_checkpoint_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;orchestration public.adle_today_session_orchestrations%rowtype;s jsonb;last_request uuid;
begin
 s:=public.adle_greek_stored_runtime_v1(p_assignment_id,p_child_id,p_parent_user_id);
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id;
 select * into strict orchestration from public.adle_today_session_orchestrations where daily_assignment_id=h.id and child_id=p_child_id and parent_user_id=p_parent_user_id;
 if h.status not in('pending','completed') or (h.status='pending' and orchestration.major_stage<>'specialist_lesson') or (h.status='completed' and orchestration.major_stage<>'session_complete') then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
 select * into c from public.adle_specialist_stage_checkpoints where daily_assignment_id=h.id;
 if c.daily_assignment_id is not null then
  if c.child_id<>p_child_id or c.parent_user_id<>p_parent_user_id or c.adapter_key<>'greek_root_v1' or c.checkpoint_schema_version<>'greek_root_progress_v1' or c.lesson_snapshot_fingerprint is distinct from s#>>'{provenance,sourceFingerprint}' or not public.adle_greek_checkpoint_valid_v1(s,c.checkpoint_payload) or (h.status='completed') is distinct from (c.checkpoint_payload#>'{state,trial,finished}'='true'::jsonb) or (h.status='completed') is distinct from (c.completed_at is not null) then raise exception 'GREEK_CHECKPOINT_RESTORE_INVALID';end if;
  select request_id into last_request from public.adle_greek_checkpoint_request_receipts where daily_assignment_id=h.id and result_state_version=c.state_version;
 elsif h.status='completed' then raise exception 'GREEK_CHECKPOINT_RESTORE_INVALID';end if;
 return jsonb_build_object('schemaVersion',1,'snapshotFingerprint',s#>'{provenance,sourceFingerprint}','stateVersion',coalesce(c.state_version,0),'checkpoint',c.checkpoint_payload,'lastRequestId',last_request,'completed',h.status='completed','assignmentStatus',h.status,'sessionStage',orchestration.major_stage);
end $$;
revoke all on function public.load_adle_greek_checkpoint_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.load_adle_greek_checkpoint_v1(uuid,uuid,uuid) to service_role;
commit;
