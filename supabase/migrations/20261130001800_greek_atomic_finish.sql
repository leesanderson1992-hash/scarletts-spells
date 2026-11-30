begin;
-- Terminal checkpoint writes require an owner-only receipt binding the exact
-- old/new payloads and version. A caller-set session flag is not authority.
create or replace function public.guard_greek_root_checkpoint_v1() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;s jsonb;prior jsonb;r public.adle_greek_completion_receipts%rowtype;
begin
 select * into strict h from public.daily_assignments where id=new.daily_assignment_id;
 if h.compiled_lesson_snapshot#>>'{route,routeId}' is distinct from 'greek_root_word_lab' then return new;end if;
 if new.completed_at is not null then
  select * into r from public.adle_greek_completion_receipts where daily_assignment_id=h.id;
  if tg_op<>'UPDATE' or r.daily_assignment_id is null or r.child_id<>new.child_id or r.parent_user_id<>new.parent_user_id or r.snapshot_fingerprint<>new.lesson_snapshot_fingerprint or r.after_state_version<>new.state_version or r.after_payload_sha256<>public.adle_canonical_json_sha256_v1(new.checkpoint_payload) or r.committed_at is distinct from new.completed_at or new.adapter_key<>'greek_root_v1' or new.checkpoint_schema_version<>'greek_root_progress_v1' then raise exception 'GREEK_CHECKPOINT_FINISH_FORBIDDEN';end if;
  -- Shared R6 convergence may touch updated_at on the already sealed row.
  if h.status='completed' and to_jsonb(new)-'updated_at'=to_jsonb(old)-'updated_at' then return new;end if;
  if h.status<>'pending' or old.completed_at is not null or r.before_state_version<>old.state_version or r.before_payload_sha256<>public.adle_canonical_json_sha256_v1(old.checkpoint_payload) or new.state_version<>old.state_version+1 or new.checkpoint_payload is distinct from jsonb_set(old.checkpoint_payload,'{state,trial,finished}','true'::jsonb) or new.daily_assignment_id<>old.daily_assignment_id or new.child_id<>old.child_id or new.parent_user_id<>old.parent_user_id or new.adapter_key<>old.adapter_key or new.checkpoint_schema_version<>old.checkpoint_schema_version or new.lesson_snapshot_fingerprint<>old.lesson_snapshot_fingerprint or not public.adle_greek_checkpoint_valid_v1(h.compiled_lesson_snapshot,new.checkpoint_payload) then raise exception 'GREEK_CHECKPOINT_FINISH_FORBIDDEN';end if;
  return new;
 end if;
 if h.status<>'pending' then raise exception 'GREEK_CHECKPOINT_SESSION_NOT_OPEN';end if;
 if not exists(select 1 from public.adle_today_session_orchestrations where daily_assignment_id=h.id and child_id=new.child_id and parent_user_id=new.parent_user_id and major_stage='specialist_lesson') then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
 perform public.adle_greek_lock_runtime_v1(h.id,new.child_id,new.parent_user_id);
 s:=public.adle_greek_stored_runtime_v1(h.id,new.child_id,new.parent_user_id);
 if new.adapter_key<>'greek_root_v1' or new.checkpoint_schema_version<>'greek_root_progress_v1' or new.lesson_snapshot_fingerprint is distinct from s#>>'{provenance,sourceFingerprint}' or new.child_id<>h.child_id or new.parent_user_id<>h.parent_user_id then raise exception 'GREEK_CHECKPOINT_BINDING_INVALID';end if;
 if tg_op='UPDATE' then
  if old.completed_at is not null or old.daily_assignment_id<>new.daily_assignment_id or old.child_id<>new.child_id or old.parent_user_id<>new.parent_user_id or old.adapter_key<>new.adapter_key or old.checkpoint_schema_version<>new.checkpoint_schema_version or old.lesson_snapshot_fingerprint<>new.lesson_snapshot_fingerprint or new.state_version<>old.state_version+1 then raise exception 'GREEK_CHECKPOINT_VERSION_CONFLICT';end if;
  prior:=old.checkpoint_payload;
 else if new.state_version<>1 then raise exception 'GREEK_CHECKPOINT_VERSION_CONFLICT';end if;end if;
 if not public.adle_greek_checkpoint_transition_v1(s,prior,new.checkpoint_payload) then raise exception 'GREEK_CHECKPOINT_TRANSITION_INVALID';end if;
 return new;
end $$;
create function public.guard_greek_completion_surfaces_v1() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare assignment_id uuid;h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;r public.adle_greek_completion_receipts%rowtype;
begin
 if tg_table_name='daily_assignments' then
  if new.status<>'completed' or old.status='completed' or old.compiled_lesson_snapshot#>>'{route,routeId}' is distinct from 'greek_root_word_lab' then return new;end if;assignment_id:=new.id;h:=new;
 else
  if new.major_stage<>'session_complete' then return new;end if;assignment_id:=new.daily_assignment_id;select * into strict h from public.daily_assignments where id=assignment_id;
  if h.compiled_lesson_snapshot#>>'{route,routeId}' is distinct from 'greek_root_word_lab' then return new;end if;
 end if;
 select * into c from public.adle_specialist_stage_checkpoints where daily_assignment_id=assignment_id;
 select * into r from public.adle_greek_completion_receipts where daily_assignment_id=assignment_id;
 if h.status<>'completed' or r.daily_assignment_id is null or c.completed_at is distinct from r.committed_at or c.state_version is distinct from r.after_state_version or public.adle_canonical_json_sha256_v1(c.checkpoint_payload) is distinct from r.after_payload_sha256 or r.child_id<>h.child_id or r.parent_user_id<>h.parent_user_id or c.checkpoint_payload#>'{state,trial,finished}' is distinct from 'true'::jsonb then raise exception 'GREEK_COMPLETION_RECEIPT_REQUIRED';end if;
 return new;
end $$;
create trigger greek_assignment_completion_guard before update of status on public.daily_assignments for each row execute function public.guard_greek_completion_surfaces_v1();
create trigger greek_orchestration_completion_guard before insert or update of major_stage on public.adle_today_session_orchestrations for each row execute function public.guard_greek_completion_surfaces_v1();

create function public.complete_adle_greek_root_lesson_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid,p_snapshot_fingerprint text,p_expected_state_version integer,p_plan jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;o public.adle_today_session_orchestrations%rowtype;r public.adle_greek_completion_receipts%rowtype;
 s jsonb;context jsonb;projection jsonb;legacy jsonb;row jsonb;w jsonb;l jsonb;target jsonb;transition jsonb;receipt jsonb;envelope jsonb;state_after jsonb;
 v_source_ref text;word_id uuid;bundle_id uuid;schedule_id uuid;cover_id uuid;dictation_id uuid;receipt_id uuid;at_time timestamptz:=clock_timestamp();reward jsonb;counts jsonb;old_count integer;authentic_count integer;
begin
 perform 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false) for update;
 if not found then raise exception 'GREEK_FINISH_OWNERSHIP_INVALID';end if;
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if p_snapshot_fingerprint is distinct from h.compiled_lesson_snapshot#>>'{provenance,sourceFingerprint}' or p_expected_state_version is null or p_expected_state_version<1 or p_expected_state_version>2147483646 then raise exception 'GREEK_FINISH_REQUEST_INVALID';end if;
 select * into r from public.adle_greek_completion_receipts where daily_assignment_id=h.id;
 if h.status='completed' then
  if r.daily_assignment_id is null or r.child_id<>p_child_id or r.parent_user_id<>p_parent_user_id or r.snapshot_fingerprint<>p_snapshot_fingerprint or r.before_state_version<>p_expected_state_version then raise exception 'GREEK_FINISH_RETRY_CONFLICT';end if;
  return public.load_adle_greek_checkpoint_v1(h.id,p_child_id,p_parent_user_id);
 end if;
 if h.status<>'pending' or r.daily_assignment_id is not null then raise exception 'GREEK_FINISH_STAGE_CONFLICT';end if;
 perform public.adle_greek_lock_runtime_v1(h.id,p_child_id,p_parent_user_id);
 s:=public.adle_greek_stored_runtime_v1(h.id,p_child_id,p_parent_user_id);
 select * into strict o from public.adle_today_session_orchestrations where daily_assignment_id=h.id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if o.major_stage<>'specialist_lesson' or o.specialist_generation_status<>'ready' then raise exception 'GREEK_FINISH_STAGE_CONFLICT';end if;
 select * into strict c from public.adle_specialist_stage_checkpoints where daily_assignment_id=h.id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if c.state_version<>p_expected_state_version or c.completed_at is not null then raise exception 'GREEK_FINISH_VERSION_CONFLICT';end if;
 perform 1 from public.assignment_items where daily_assignment_id=h.id order by position for update;
 perform 1 from public.adle_learning_items where child_id=p_child_id and id in(select (x->>'learningItemId')::uuid from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') x where x->>'learningItemId' is not null) order by id for update;
 perform 1 from public.adle_review_schedule_words where child_id=p_child_id and row_status='active' and canonical_word_id in(select (x->>'canonicalWordId')::uuid from jsonb_array_elements(s->'words') x where x->>'learningItemId' is not null) order by canonical_word_id,id for update;
 perform 1 from public.adle_review_policy_versions where is_active or schedule_policy_version in(select word_schedule_policy_version from public.adle_review_schedule_words where child_id=p_child_id and row_status='active') order by schedule_policy_version for share;
 context:=public.adle_greek_finish_context_v1(h.id,p_child_id,p_parent_user_id);
 if not public.adle_greek_exact_keys_v1(p_plan,array['schemaVersion','contextFingerprint','expectedStateVersion','beforePayloadFingerprint','projection','legacy','targetPlans']) or p_plan->'schemaVersion' is distinct from '1'::jsonb or p_plan->>'contextFingerprint' is distinct from context->>'contextFingerprint' or p_plan->>'expectedStateVersion' is distinct from c.state_version::text or p_plan->>'beforePayloadFingerprint' is distinct from public.adle_canonical_json_sha256_v1(c.checkpoint_payload) then raise exception 'GREEK_FINISH_CONTEXT_CHANGED';end if;
 if exists(select 1 from public.assignment_items i where i.daily_assignment_id=h.id and not exists(select 1 from jsonb_array_elements(context->'items') x where x->>'id'=i.id::text) and i.status<>'completed') then raise exception 'GREEK_FINISH_REVIEW_INCOMPLETE';end if;
 projection:=public.adle_greek_completion_projection_v1(s,c.checkpoint_payload,h.id,context->'items');legacy:=p_plan->'legacy';v_source_ref:=projection->>'sourceRef';
 if not public.adle_greek_legacy_finish_plan_valid_v1(s,context,projection,legacy) then raise exception 'GREEK_FINISH_PLAN_SCOPE_INVALID';end if;
 if projection is distinct from p_plan->'projection' or c.checkpoint_payload#>'{state,trial,finished}' is distinct from 'false'::jsonb then raise exception 'GREEK_FINISH_PROJECTION_INVALID';end if;
 if exists(select 1 from public.adle_assignment_attempt_events e where e.assignment_item_id in(select (x->>'id')::uuid from jsonb_array_elements(context->'items') x)) or exists(select 1 from public.adle_taught_word_history th where th.child_id=p_child_id and th.source_ref=v_source_ref) then raise exception 'GREEK_FINISH_EXISTING_EFFECTS_CONFLICT';end if;
 -- Validate plan scope before writes. Educational transition results remain
 -- the existing TypeScript helpers' output, pinned to the exact context SHA.
 select count(*) into authentic_count from jsonb_array_elements(s->'words') x where x->>'learningItemId' is not null;
 if jsonb_array_length(legacy->'taughtEvents')<>authentic_count or jsonb_array_length(legacy->'itemTransitions')<>authentic_count or exists(select 1 from jsonb_array_elements(legacy->'taughtEvents') x where x->>'childId'<>p_child_id::text or x->>'sourceRef'<>v_source_ref or x->>'eventKind'<>'taught' or x->>'occurredOn'<>h.assignment_date::text or not exists(select 1 from jsonb_array_elements(s->'words') y where y->>'canonicalWordId'=x->>'canonicalWordId' and y->>'learningItemId' is not null)) then raise exception 'GREEK_FINISH_PLAN_SCOPE_INVALID';end if;
 if exists(select 1 from jsonb_array_elements(legacy->'scheduleWords') x where x->>'childId'<>p_child_id::text or not exists(select 1 from jsonb_array_elements(projection->'wordPolicies') y where y->>'canonicalWordId'=x->>'canonicalWordId' and y->>'scheduleEligible'='true') or exists(select 1 from jsonb_array_elements(context->'schedules') y where y->>'canonical_word_id'=x->>'canonicalWordId' and y->>'word_schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1' and y->>'word_schedule_version'='adle_review_per_word_schedule_v2')) then raise exception 'GREEK_FINISH_PLAN_SCOPE_INVALID';end if;
 for row in select value from jsonb_array_elements(projection->'attempts') loop
  insert into public.adle_assignment_attempt_events(child_id,parent_user_id,daily_assignment_id,assignment_item_id,canonical_word_id,micro_skill_key,section_key,template_key,target_word,attempt_text,is_correct,attempt_kind,evidence_class,source_ref,created_at)
  values(p_child_id,p_parent_user_id,h.id,(row->>'assignmentItemId')::uuid,(row->>'canonicalWordId')::uuid,row->>'microSkillKey',row->>'sectionKey',row->>'templateKey',row->>'targetWord',row->>'attemptText',(row->>'isCorrect')::boolean,row->>'attemptKind',row->>'evidenceClass',row->>'sourceRef',at_time);
 end loop;
 insert into public.adle_assignment_attempt_event_routes(attempt_event_id,learning_item_id,micro_skill_key)
 select e.id,(i.metadata->>'adleLearningItemRef')::uuid,s#>>'{taxonomy,microSkillKey}' from public.adle_assignment_attempt_events e join public.assignment_items i on i.id=e.assignment_item_id where e.daily_assignment_id=h.id and e.attempt_kind in('lesson_production','lesson_dictation') and nullif(i.metadata->>'adleLearningItemRef','') is not null and exists(select 1 from jsonb_array_elements(context->'items') x where x->>'id'=i.id::text);
 if legacy->'bundle'<>'null'::jsonb then
  row:=legacy->'bundle';bundle_id:=(row->>'bundleId')::uuid;
  insert into public.adle_review_bundles(id,child_id,source_ref,interval_index,next_due_on,schedule_policy_version,bundle_status,row_status) values(bundle_id,p_child_id,v_source_ref,(row->>'intervalIndex')::integer,(row->>'nextDueOn')::date,row->>'schedulePolicyVersion',row->>'bundleStatus',row->>'rowStatus');
 end if;
 for row in select value from jsonb_array_elements(legacy->'scheduleWords') loop
  word_id:=(row->>'canonicalWordId')::uuid;
  update public.adle_review_schedule_word_routes set row_status='superseded' where schedule_word_id in(select id from public.adle_review_schedule_words where child_id=p_child_id and canonical_word_id=word_id and row_status='active');
  update public.adle_review_schedule_words set row_status='superseded',updated_at=at_time where child_id=p_child_id and canonical_word_id=word_id and row_status='active';
  insert into public.adle_review_schedule_words(child_id,canonical_word_id,bundle_id,membership_status,catch_up_stage,next_retest_due_on,failed_review_on,pre_retirement_check_due_on,last_28_day_review_on,reteach_cycle_count,taught_on,row_status)
  values(p_child_id,word_id,bundle_id,row->>'membershipStatus',(row->>'catchUpStage')::integer,(row->>'nextRetestDueOn')::date,(row->>'failedReviewOn')::date,(row->>'preRetirementCheckDueOn')::date,(row->>'last28DayReviewOn')::date,(row->>'reteachCycleCount')::integer,(row->>'taughtOn')::date,row->>'rowStatus') returning id into schedule_id;
  insert into public.adle_review_schedule_word_routes(schedule_word_id,learning_item_id,micro_skill_key,attached_on,attachment_ordinal,row_status)
  select schedule_id,li.id,li.micro_skill_key,h.assignment_date,1,'active' from public.adle_learning_items li where li.child_id=p_child_id and li.canonical_word_id=word_id and li.id in(select (x->>'learningItemId')::uuid from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') x where x->>'learningItemId' is not null);
  if not found then raise exception 'GREEK_FINISH_SCHEDULE_LINEAGE_INVALID';end if;
 end loop;
 insert into public.adle_taught_word_history(child_id,canonical_word_id,event_kind,occurred_on,source_ref,row_status,attempt_text)
 select p_child_id,(value->>'canonicalWordId')::uuid,value->>'eventKind',(value->>'occurredOn')::date,v_source_ref,value->>'rowStatus',value->>'attemptText' from jsonb_array_elements(legacy->'taughtEvents');
 for row in select value from jsonb_array_elements(legacy->'itemTransitions') loop
  update public.adle_learning_items set item_status=row->>'itemStatus',reteach_priority=(row->>'reteachPriority')::boolean,ejected_on=(row->>'ejectedOn')::date,row_status=row->>'rowStatus',updated_at=at_time where id=(row->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(row->>'canonicalWordId')::uuid and micro_skill_key=s#>>'{taxonomy,microSkillKey}' and row_status='active' and item_status in('pending','pending_reteach');
  if not found then raise exception 'GREEK_FINISH_LINEAGE_CHANGED';end if;
 end loop;
 if jsonb_typeof(p_plan->'targetPlans') is distinct from 'array' or jsonb_array_length(p_plan->'targetPlans')<>(select count(*) from jsonb_array_elements(context->'schedules') x where x->>'word_schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1' and x->>'word_schedule_version'='adle_review_per_word_schedule_v2') or (select count(distinct x->>'scheduleWordId') from jsonb_array_elements(p_plan->'targetPlans') x)<>jsonb_array_length(p_plan->'targetPlans') then raise exception 'GREEK_FINISH_TARGET_SCOPE_INVALID';end if;
 for target in select value from jsonb_array_elements(p_plan->'targetPlans') order by value->>'scheduleWordId' loop
  if not exists(select 1 from jsonb_array_elements(context->'schedules') x where x->>'id'=target->>'scheduleWordId' and x->>'canonical_word_id'=target->>'canonicalWordId' and x->>'word_schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1' and x->>'word_schedule_version'='adle_review_per_word_schedule_v2' and x->>'word_schedule_transition_count'=target->>'expectedStateRevision') then raise exception 'GREEK_FINISH_TARGET_SCOPE_INVALID';end if;
  select value into strict w from jsonb_array_elements(context->'schedules') where value->>'id'=target->>'scheduleWordId';
  select value into strict l from jsonb_array_elements(context->'policies') where value->>'schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1';
  if not public.adle_greek_exact_keys_v1(target,array['canonicalWordId','scheduleWordId','coverItemId','dictationItemId','decision','decisionReason','expectedStateRevision','transition']) or l->>'transition_family'<>'REGRESSION_V1' or l->'interval_ladder_days' is distinct from '[1,3,7,14,28,56]'::jsonb or l->'catch_up_offsets_days' is distinct from 'null'::jsonb or l->'recovery_delay_days'<>'1'::jsonb or l->>'due_anchor'<>'ROLLING_FROM_COMPLETION' or l->>'controlled_graduation_policy_version'<>'ADLE_CONTROLLED_GRADUATION_V1_OR' then raise exception 'GREEK_FINISH_TARGET_POLICY_INVALID';end if;
  if w->>'membership_status'='controlled_reacquisition' and target->>'decision'='PASS' then
   envelope:=jsonb_build_object('stateShapeVersion',w->'word_schedule_version','schedulePolicyVersion',w->'word_schedule_policy_version','membershipStatus',w->'membership_status','wordIntervalIndex',w->'word_interval_index','wordNextDueOn',w->'word_next_due_on','consecutiveIndependentFailures',w->'consecutive_independent_failures','failureEpisodeId',w->'failure_episode_id','preRetirementCheckDueOn',w->'pre_retirement_check_due_on','last28DayReviewOn',w->'last_28_day_review_on','wordLastReviewCompletedOn',w->'word_last_review_completed_on','wordLastReviewCompletedAt',w->'word_last_review_completed_at');
   row:=envelope||jsonb_build_object('membershipStatus','scheduled','wordIntervalIndex',0,'wordNextDueOn',(h.assignment_date+1)::text,'preRetirementCheckDueOn',null);
   if target->'transition' is distinct from jsonb_build_object('fromState',envelope,'toState',row,'reason','CONTROLLED_PASS_TO_DAY_1','reducerVersion','ADLE_SPACED_REVIEW_REGRESSION_V1') then raise exception 'GREEK_FINISH_TARGET_TRANSITION_INVALID';end if;
  elsif target->'transition' is distinct from 'null'::jsonb then raise exception 'GREEK_FINISH_TARGET_TRANSITION_INVALID';end if;
  select id into strict cover_id from public.adle_assignment_attempt_events where daily_assignment_id=h.id and assignment_item_id=(target->>'coverItemId')::uuid and canonical_word_id=(target->>'canonicalWordId')::uuid and attempt_kind='lesson_production';
  select id into strict dictation_id from public.adle_assignment_attempt_events where daily_assignment_id=h.id and assignment_item_id=(target->>'dictationItemId')::uuid and canonical_word_id=(target->>'canonicalWordId')::uuid and attempt_kind='lesson_dictation';
  if (target->>'decision') is distinct from (select case when bool_or(is_correct) then 'PASS' else 'NOT_PASSED' end from public.adle_assignment_attempt_events where id in(cover_id,dictation_id)) or target->>'decisionReason' is distinct from (case when target->>'decision'='PASS' then 'CONTROLLED_OR_PASS' else 'CONTROLLED_BOTH_FAILED' end) then raise exception 'GREEK_FINISH_CONTROLLED_DECISION_INVALID';end if;
  envelope:=jsonb_build_object('childId',p_child_id,'dailyAssignmentId',h.id,'canonicalWordId',target->'canonicalWordId','sourceRef',v_source_ref,'controlledPolicyVersion','ADLE_CONTROLLED_GRADUATION_V1_OR','controlledCycleKind','GOVERNED_OR_PAIR','coverWriteAttemptEventId',cover_id,'coverWriteOutcome',(select case when is_correct then 'PASS' else 'FAIL' end from public.adle_assignment_attempt_events where id=cover_id),'sentenceDictationAttemptEventId',dictation_id,'sentenceDictationOutcome',(select case when is_correct then 'PASS' else 'FAIL' end from public.adle_assignment_attempt_events where id=dictation_id),'laterCleanAttemptEventId',null,'laterCleanOutcome',null,'decision',target->'decision','decisionReason',target->'decisionReason','completedOn',h.assignment_date,'decidedAt',at_time);
  receipt:=public.persist_adle_controlled_graduation_receipt_c2b2(p_child_id,h.id,(target->>'canonicalWordId')::uuid,v_source_ref,'GOVERNED_OR_PAIR',cover_id,dictation_id,null,target->>'decision',target->>'decisionReason',h.assignment_date,at_time,public.adle_canonical_json_sha256_v1(envelope));
  receipt_id:=(receipt->>'receiptId')::uuid;
  transition:=target->'transition';
  if transition<>'null'::jsonb then
   envelope:=jsonb_build_object('scheduleWordId',target->'scheduleWordId','transitionKind','CONTROLLED_PASS_APPLIED','sourceReviewOutcomeEventId',null,'sourceControlledGraduationReceiptId',receipt_id,'idempotencyKey','controlled-pass:'||receipt_id,'expectedStateRevision',target->'expectedStateRevision','fromState',transition->'fromState','toState',transition->'toState','transitionReason',transition->'reason','reducerVersion',transition->'reducerVersion','occurredAt',at_time);
   perform public.persist_adle_review_schedule_transition_c2b2((target->>'scheduleWordId')::uuid,'CONTROLLED_PASS_APPLIED',null,receipt_id,'controlled-pass:'||receipt_id,(target->>'expectedStateRevision')::bigint,transition->'fromState',transition->'toState',transition->>'reason',transition->>'reducerVersion',at_time,public.adle_canonical_json_sha256_v1(envelope));
  end if;
 end loop;
 row:=projection->'reflection';
 insert into public.adle_child_learning_reflections(child_id,parent_user_id,daily_assignment_id,micro_skill_key,content_version,prompt_key,prompt_text,reflection_text,created_at,updated_at)
 values(p_child_id,p_parent_user_id,h.id,s#>>'{taxonomy,microSkillKey}',row->>'contentVersion',row->>'promptKey',row->>'promptText',row->>'reflectionText',at_time,at_time);
 reward:=public.reward_enter_forge_from_adle_lesson_v1(h.id,p_child_id,p_parent_user_id,projection->'rewardWordItems',at_time);
 state_after:=jsonb_set(c.checkpoint_payload,'{state,trial,finished}','true'::jsonb);
 counts:=jsonb_build_object('items',jsonb_array_length(context->'items'),'attempts',jsonb_array_length(projection->'attempts'),'taught',authentic_count,'scheduled',jsonb_array_length(legacy->'scheduleWords'),'controlledReceipts',jsonb_array_length(p_plan->'targetPlans'),'reward',reward);
 insert into public.adle_greek_completion_receipts(daily_assignment_id,child_id,parent_user_id,snapshot_fingerprint,before_state_version,before_payload_sha256,after_state_version,after_payload_sha256,effect_plan,effect_counts,committed_at)
 values(h.id,p_child_id,p_parent_user_id,p_snapshot_fingerprint,c.state_version,public.adle_canonical_json_sha256_v1(c.checkpoint_payload),c.state_version+1,public.adle_canonical_json_sha256_v1(state_after),p_plan,counts,at_time);
 update public.assignment_items set status='completed' where daily_assignment_id=h.id and id in(select (x->>'id')::uuid from jsonb_array_elements(context->'items') x);
 update public.adle_specialist_stage_checkpoints set checkpoint_payload=state_after,state_version=state_version+1,completed_at=at_time,updated_at=at_time where daily_assignment_id=h.id;
 -- Existing R6 convergence closes the owned orchestration. Its timestamp-only
 -- checkpoint touch is admitted only against the exact sealed receipt above.
 update public.daily_assignments set status='completed' where id=h.id;
 if (select count(*) from public.adle_assignment_attempt_events e where e.assignment_item_id in(select (x->>'id')::uuid from jsonb_array_elements(context->'items') x))<>36 or (select count(*) from public.assignment_items i where i.daily_assignment_id=h.id and i.status='completed')<>(select count(*) from public.assignment_items where daily_assignment_id=h.id) or not exists(select 1 from public.adle_today_session_orchestrations where daily_assignment_id=h.id and major_stage='session_complete') then raise exception 'GREEK_FINISH_READBACK_INVALID';end if;
 return public.load_adle_greek_checkpoint_v1(h.id,p_child_id,p_parent_user_id);
end $$;
revoke all on function public.complete_adle_greek_root_lesson_v1(uuid,uuid,uuid,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.complete_adle_greek_root_lesson_v1(uuid,uuid,uuid,text,integer,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
