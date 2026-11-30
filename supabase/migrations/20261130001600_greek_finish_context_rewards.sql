begin;
create table public.adle_greek_completion_receipts (
 daily_assignment_id uuid primary key references public.daily_assignments(id) on delete cascade,
 child_id uuid not null,parent_user_id uuid not null,snapshot_fingerprint text not null,
 before_state_version integer not null,before_payload_sha256 text not null,
 after_state_version integer not null,after_payload_sha256 text not null,
 effect_plan jsonb not null,effect_counts jsonb not null,committed_at timestamptz not null,
 check(before_state_version>0 and after_state_version=before_state_version+1),
 check(snapshot_fingerprint~'^[a-f0-9]{64}$' and before_payload_sha256~'^[a-f0-9]{64}$' and after_payload_sha256~'^[a-f0-9]{64}$')
);
alter table public.adle_greek_completion_receipts enable row level security;
revoke all on public.adle_greek_completion_receipts from public,anon,authenticated,service_role;

-- The server planner consumes one exact owned fact envelope. No child/parent,
-- attempt, scheduler policy or reward authority is accepted from the browser.
create function public.adle_greek_finish_context_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;s jsonb;body jsonb;authentic uuid[];
begin
 s:=public.adle_greek_stored_runtime_v1(p_assignment_id,p_child_id,p_parent_user_id);
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id;
 select * into strict c from public.adle_specialist_stage_checkpoints where daily_assignment_id=h.id and child_id=p_child_id and parent_user_id=p_parent_user_id;
 if not public.adle_greek_checkpoint_valid_v1(s,c.checkpoint_payload) then raise exception 'GREEK_FINISH_CHECKPOINT_INVALID';end if;
 select array_agg((w->>'canonicalWordId')::uuid) into authentic from jsonb_array_elements(s->'words') w where w->>'learningItemId' is not null;
 body:=jsonb_build_object('schemaVersion',1,'assignmentId',h.id,'childId',p_child_id,'parentUserId',p_parent_user_id,'assignmentDate',h.assignment_date,'snapshotFingerprint',s#>'{provenance,sourceFingerprint}','assignmentStatus',h.status,
 'checkpoint',jsonb_build_object('stateVersion',c.state_version,'payload',c.checkpoint_payload),
 'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.position) from public.assignment_items i where i.daily_assignment_id=h.id and i.metadata->>'microSkillKey'='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and i.metadata->>'sectionKey' in('lesson_intro','guided_practice','lesson_production','lesson_dictation')),'[]'::jsonb),
 'learningItems',coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from public.adle_learning_items i where i.child_id=p_child_id and i.id in(select (l->>'learningItemId')::uuid from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') l where l->>'learningItemId' is not null)),'[]'::jsonb),
 'schedules',coalesce((select jsonb_agg(to_jsonb(w) order by w.canonical_word_id,w.id) from public.adle_review_schedule_words w where w.child_id=p_child_id and w.row_status='active' and w.canonical_word_id=any(authentic)),'[]'::jsonb),
 'policies',coalesce((select jsonb_agg(to_jsonb(p) order by p.schedule_policy_version) from public.adle_review_policy_versions p where p.is_active or p.schedule_policy_version in(select w.word_schedule_policy_version from public.adle_review_schedule_words w where w.child_id=p_child_id and w.row_status='active' and w.canonical_word_id=any(authentic))),'[]'::jsonb),
 'transitions',coalesce((select jsonb_agg(to_jsonb(e) order by e.schedule_word_id,e.applied_state_revision) from public.adle_review_schedule_transition_events e join public.adle_review_schedule_words w on w.id=e.schedule_word_id where w.child_id=p_child_id and w.row_status='active' and w.canonical_word_id=any(authentic)),'[]'::jsonb),
 'completion', (select to_jsonb(r) from public.adle_greek_completion_receipts r where r.daily_assignment_id=h.id));
 return body||jsonb_build_object('contextFingerprint',public.adle_canonical_json_sha256_v1(body));
end $$;
revoke all on function public.adle_greek_finish_context_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.adle_greek_finish_context_v1(uuid,uuid,uuid) to service_role;

-- Reward-owned adapter of moveGoldenNuggetIntoForgeFromDailyAssignmentItem.
-- It consumes already inserted original lesson attempts inside the caller's
-- transaction. It never creates a treasure, a Bar, an authentic use or coins.
create function public.reward_enter_forge_from_adle_lesson_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid,p_words jsonb,p_at timestamptz) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare w jsonb;t public.child_word_treasures%rowtype;context jsonb;outcomes jsonb:='[]';created integer;entered integer:=0;
begin
 if jsonb_typeof(p_words)<>'array' or (select count(distinct x->>'assignmentItemId') from jsonb_array_elements(p_words) x)<>jsonb_array_length(p_words) then raise exception 'ADLE_FORGE_WORDS_INVALID';end if;
 for w in select value from jsonb_array_elements(p_words) order by lower(btrim(value->>'targetWord')),value->>'assignmentItemId' loop
  if not exists(select 1 from public.assignment_items i join public.daily_assignments h on h.id=i.daily_assignment_id join public.adle_assignment_attempt_events e on e.assignment_item_id=i.id and e.daily_assignment_id=h.id and e.attempt_kind='lesson_production' and e.evidence_class='first_exposure_lesson_attempt'
   where i.id=(w->>'assignmentItemId')::uuid and h.id=p_assignment_id and h.child_id=p_child_id and h.parent_user_id=p_parent_user_id and i.child_id=p_child_id and i.parent_user_id=p_parent_user_id and i.target_word=w->>'targetWord' and i.metadata->>'sectionKey'='lesson_production' and nullif(i.metadata->>'adleLearningItemRef','') is not null) then raise exception 'ADLE_FORGE_ATTEMPT_BINDING_INVALID';end if;
  select * into t from public.child_word_treasures where child_id=p_child_id and parent_user_id=p_parent_user_id and corrected_word_normalized=lower(btrim(w->>'targetWord')) for update;
  if not found then outcomes:=outcomes||jsonb_build_array(jsonb_build_object('targetWord',w->>'targetWord','status','missing_word_treasure'));continue;end if;
  if t.status<>'golden_nugget' then outcomes:=outcomes||jsonb_build_array(jsonb_build_object('targetWord',w->>'targetWord','status','already_forged'));continue;end if;
  context:=jsonb_build_object('daily_assignment_id',p_assignment_id,'assignment_item_id',w->>'assignmentItemId','learning_item_id',t.source_learning_item_id,'target_word',w->>'targetWord','assignment_source_type','adle_lesson_completion','assignment_source_entity_id',w->>'assignmentItemId');
  update public.child_word_treasures set status='in_forge',entered_forge_at=coalesce(entered_forge_at,p_at),metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('entered_forge_source','daily_assignment_practice','entered_forge_context',context) where id=t.id;
  insert into public.child_word_treasure_events(treasure_id,child_id,parent_user_id,event_type,source_type,source_entity_id,previous_status,new_status,authentic_use_increment,metadata,created_at)
   values(t.id,p_child_id,p_parent_user_id,'entered_forge','daily_assignment_item',(w->>'assignmentItemId')::uuid,'golden_nugget','in_forge',0,jsonb_build_object('source','daily_assignment_practice')||context,p_at) on conflict do nothing;
  get diagnostics created=row_count;entered:=entered+created;
  outcomes:=outcomes||jsonb_build_array(jsonb_build_object('targetWord',w->>'targetWord','status','entered_forge'));
 end loop;
 return jsonb_build_object('outcomes',outcomes,'enteredForgeCount',entered);
end $$;
revoke all on function public.reward_enter_forge_from_adle_lesson_v1(uuid,uuid,uuid,jsonb,timestamptz) from public,anon,authenticated,service_role;
commit;
