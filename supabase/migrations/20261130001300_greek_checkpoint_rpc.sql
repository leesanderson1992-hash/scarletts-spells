begin;
create table public.adle_greek_checkpoint_request_receipts (
 daily_assignment_id uuid not null references public.daily_assignments(id) on delete cascade,
 request_id uuid not null,child_id uuid not null,parent_user_id uuid not null,
 lesson_snapshot_fingerprint text not null check(lesson_snapshot_fingerprint~'^[a-f0-9]{64}$'),
 payload_fingerprint text not null check(payload_fingerprint~'^[a-f0-9]{64}$'),
 expected_state_version integer not null check(expected_state_version>=0),
 result_state_version integer not null check(result_state_version=expected_state_version+1),
 created_at timestamptz not null default clock_timestamp(),primary key(daily_assignment_id,request_id)
);
alter table public.adle_greek_checkpoint_request_receipts enable row level security;
revoke all on public.adle_greek_checkpoint_request_receipts from public,anon,authenticated,service_role;
create function public.adle_greek_stored_runtime_v1(p_assignment_id uuid,p_child uuid,p_parent uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; r public.adle_route_activation_revisions%rowtype; m public.adle_curriculum_release_manifests%rowtype; c jsonb; expected_release jsonb; expected_metadata jsonb;s jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child and parent_user_id=p_parent;
 if not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not coalesce(is_archived,false)) then raise exception 'GREEK_SESSION_OWNERSHIP_INVALID';end if;
 s:=h.compiled_lesson_snapshot;
 if not public.adle_greek_snapshot_shape_valid_v3(s) or s#>>'{assignment,childId}' is distinct from p_child::text or s#>>'{assignment,parentUserId}' is distinct from p_parent::text or s#>>'{assignment,date}' is distinct from h.assignment_date::text or h.assignment_generation_source<>'adle_composer_v1' then raise exception 'GREEK_SESSION_SNAPSHOT_INVALID';end if;
 select * into strict r from public.adle_route_activation_revisions where id=(s#>>'{release,activationRevisionId}')::uuid;
 select * into strict m from public.adle_curriculum_release_manifests where id=r.release_manifest_id;
 expected_release:=jsonb_build_object('activationRevisionId',r.id,'releaseManifestId',m.id,'releaseKey',m.release_key,'releaseManifestSha256',m.release_manifest_sha256,'dependencyFingerprint',m.dependency_fingerprint);
 expected_metadata:=jsonb_build_object('metadataSchemaVersion',2,'route',s->'route','recipe',s->'recipe','payload',jsonb_build_object('kind','greek_root_lesson_v1','version',1),'curriculumRelease',expected_release);
 if r.route_id<>'greek_root_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or r.release_manifest_sha256<>m.release_manifest_sha256 or r.dependency_fingerprint<>m.dependency_fingerprint or s->'release' is distinct from expected_release or h.lesson_route_metadata is distinct from expected_metadata then raise exception 'GREEK_SESSION_RELEASE_INVALID';end if;
 c:=public.adle_greek_release_context_v1(m.id,false);
 if s#>'{payload,resolvedLesson,facts}' is distinct from jsonb_build_object('families',c#>'{closure,families}','words',c#>'{closure,words}') or s#>'{payload,resolvedLesson,roster}' is distinct from c#>'{closure,roster}' or s#>'{payload,teaching}' is distinct from c->'teaching' then raise exception 'GREEK_SESSION_FROZEN_FACTS_INVALID';end if;
 if h.status<>'completed' and public.adle_incomplete_assignment_runtime_policy_v2(r.id) is distinct from 'allow_existing' then raise exception 'GREEK_SESSION_SAFETY_REVOKED';end if;
 return s;
end $$;
-- Hold the current head while an incomplete session writes. The activation
-- setter updates this row, so pause/revoke cutover and a new write have a
-- defined order instead of racing between policy read and checkpoint commit.
create function public.adle_greek_lock_runtime_v1(p_assignment_id uuid,p_child uuid,p_parent uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r public.adle_route_activation_revisions%rowtype;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child and parent_user_id=p_parent;
 if h.status='completed' then return;end if;
 select * into strict r from public.adle_route_activation_revisions where id=(h.compiled_lesson_snapshot#>>'{release,activationRevisionId}')::uuid;
 perform 1 from public.adle_route_activation_heads where environment_key=r.environment_key and route_id=r.route_id and route_version=r.route_version and micro_skill_key=r.micro_skill_key for share;
 if not found then raise exception 'GREEK_SESSION_SAFETY_REVOKED';end if;
end $$;
revoke all on function public.adle_greek_lock_runtime_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role;
create function public.guard_greek_root_checkpoint_v1() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;s jsonb;prior jsonb;
begin
 select * into strict h from public.daily_assignments where id=new.daily_assignment_id;
 if h.compiled_lesson_snapshot#>>'{route,routeId}' is distinct from 'greek_root_word_lab' then return new;end if;
 if h.status<>'pending' then raise exception 'GREEK_CHECKPOINT_SESSION_NOT_OPEN';end if;
 if not exists(select 1 from public.adle_today_session_orchestrations where daily_assignment_id=h.id and child_id=new.child_id and parent_user_id=new.parent_user_id and major_stage='specialist_lesson') then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
 perform public.adle_greek_lock_runtime_v1(h.id,new.child_id,new.parent_user_id);
 s:=public.adle_greek_stored_runtime_v1(h.id,new.child_id,new.parent_user_id);
 if new.adapter_key<>'greek_root_v1' or new.checkpoint_schema_version<>'greek_root_progress_v1' or new.lesson_snapshot_fingerprint is distinct from s#>>'{provenance,sourceFingerprint}' or new.child_id<>h.child_id or new.parent_user_id<>h.parent_user_id then raise exception 'GREEK_CHECKPOINT_BINDING_INVALID';end if;
 -- Client checkpoints cannot finish a lesson or mark the shared stage complete.
 -- Atomic Finish adds its exact server-only terminal transition separately.
 if new.completed_at is not null then raise exception 'GREEK_CHECKPOINT_FINISH_FORBIDDEN';end if;
 if tg_op='UPDATE' then
  if old.completed_at is not null or old.daily_assignment_id<>new.daily_assignment_id or old.child_id<>new.child_id or old.parent_user_id<>new.parent_user_id or old.adapter_key<>new.adapter_key or old.checkpoint_schema_version<>new.checkpoint_schema_version or old.lesson_snapshot_fingerprint<>new.lesson_snapshot_fingerprint or new.state_version<>old.state_version+1 then raise exception 'GREEK_CHECKPOINT_VERSION_CONFLICT';end if;
  prior:=old.checkpoint_payload;
 else
  if new.state_version<>1 then raise exception 'GREEK_CHECKPOINT_VERSION_CONFLICT';end if;
 end if;
 if not public.adle_greek_checkpoint_transition_v1(s,prior,new.checkpoint_payload) then raise exception 'GREEK_CHECKPOINT_TRANSITION_INVALID';end if;
 return new;
end $$;
create trigger greek_root_checkpoint_guard before insert or update on public.adle_specialist_stage_checkpoints for each row execute function public.guard_greek_root_checkpoint_v1();
create function public.persist_adle_greek_checkpoint_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid,p_request jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;receipt public.adle_greek_checkpoint_request_receipts%rowtype;s jsonb;payload_sha text;v_request_id uuid;expected integer;ack jsonb;result_version integer;
begin
 perform 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false) for share;
 if not found then raise exception 'GREEK_CHECKPOINT_OWNERSHIP_INVALID';end if;
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if not public.adle_greek_exact_keys_v1(p_request,array['schemaVersion','parentUserId','assignmentId','snapshotFingerprint','requestId','expectedStateVersion','payload','payloadFingerprint']) or p_request->'schemaVersion' is distinct from '1'::jsonb or p_request->>'parentUserId' is distinct from p_parent_user_id::text or p_request->>'assignmentId' is distinct from p_assignment_id::text or p_request->>'snapshotFingerprint' is distinct from h.compiled_lesson_snapshot#>>'{provenance,sourceFingerprint}' or not public.adle_greek_uuid_v1(p_request->>'requestId') or not public.adle_greek_integer_v1(p_request->'expectedStateVersion',0,2147483646) then raise exception 'GREEK_CHECKPOINT_REQUEST_INVALID';end if;
 payload_sha:=public.adle_weak_vowel_json_sha256_v1(p_request->'payload');
 if p_request->>'payloadFingerprint' is distinct from payload_sha then raise exception 'GREEK_CHECKPOINT_PAYLOAD_HASH_INVALID';end if;
 v_request_id:=(p_request->>'requestId')::uuid;expected:=(p_request->>'expectedStateVersion')::numeric::integer;
 select * into receipt from public.adle_greek_checkpoint_request_receipts where daily_assignment_id=p_assignment_id and adle_greek_checkpoint_request_receipts.request_id=v_request_id;
 if found then
  if receipt.child_id<>p_child_id or receipt.parent_user_id<>p_parent_user_id or receipt.lesson_snapshot_fingerprint<>p_request->>'snapshotFingerprint' or receipt.payload_fingerprint<>payload_sha or receipt.expected_state_version<>expected then raise exception 'GREEK_CHECKPOINT_REQUEST_REUSE_CONFLICT';end if;
  return jsonb_build_object('ok',true,'requestId',v_request_id,'stateVersion',receipt.result_state_version,'payloadFingerprint',payload_sha);
 end if;
 perform public.adle_greek_lock_runtime_v1(p_assignment_id,p_child_id,p_parent_user_id);
 s:=public.adle_greek_stored_runtime_v1(p_assignment_id,p_child_id,p_parent_user_id);
 if h.status<>'pending' then raise exception 'GREEK_CHECKPOINT_SESSION_NOT_OPEN';end if;
 perform 1 from public.adle_today_session_orchestrations where daily_assignment_id=h.id and child_id=p_child_id and parent_user_id=p_parent_user_id and major_stage='specialist_lesson' for share;
 if not found then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
 select * into c from public.adle_specialist_stage_checkpoints where daily_assignment_id=h.id for update;
 if coalesce(c.state_version,0)<>expected or c.completed_at is not null then raise exception 'GREEK_CHECKPOINT_VERSION_CONFLICT';end if;
 if not public.adle_greek_checkpoint_transition_v1(s,c.checkpoint_payload,p_request->'payload') then raise exception 'GREEK_CHECKPOINT_TRANSITION_INVALID';end if;
 ack:=public.persist_adle_specialist_checkpoint_r6(h.id,p_child_id,p_parent_user_id,'greek_root_v1','greek_root_progress_v1',p_request->>'snapshotFingerprint',p_request->'payload',expected,false);
 result_version:=(ack->>'stateVersion')::integer;
 if result_version<>expected+1 then raise exception 'GREEK_CHECKPOINT_ACK_INVALID';end if;
 insert into public.adle_greek_checkpoint_request_receipts(daily_assignment_id,request_id,child_id,parent_user_id,lesson_snapshot_fingerprint,payload_fingerprint,expected_state_version,result_state_version)
 values(h.id,v_request_id,p_child_id,p_parent_user_id,p_request->>'snapshotFingerprint',payload_sha,expected,result_version);
 return jsonb_build_object('ok',true,'requestId',v_request_id,'stateVersion',result_version,'payloadFingerprint',payload_sha);
end $$;
revoke all on function public.adle_greek_stored_runtime_v1(uuid,uuid,uuid),public.persist_adle_greek_checkpoint_v1(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.adle_greek_stored_runtime_v1(uuid,uuid,uuid),public.persist_adle_greek_checkpoint_v1(uuid,uuid,uuid,jsonb) to service_role;
commit;
