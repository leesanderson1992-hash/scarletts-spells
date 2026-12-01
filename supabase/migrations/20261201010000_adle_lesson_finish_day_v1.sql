-- Owner authority: owner-2026-12-01-actual-finish-day.
-- No backfill or date/evidence rewrite of previously completed lessons.
begin;
create table public.adle_lesson_finish_anchors (
 daily_assignment_id uuid primary key references public.daily_assignments(id) on delete cascade,
 child_id uuid not null references public.children(id) on delete cascade,
 parent_user_id uuid not null, assignment_date date not null,
 source_finished_at timestamptz not null, finished_at timestamptz not null,
 completed_on date not null, policy_version text not null default 'ADLE_LESSON_FINISH_DAY_V1',
 check(policy_version='ADLE_LESSON_FINISH_DAY_V1'),
 check(finished_at=date_trunc('milliseconds',source_finished_at)),
 check(completed_on=(source_finished_at at time zone 'Europe/London')::date)
);
alter table public.adle_lesson_finish_anchors enable row level security;
revoke all on public.adle_lesson_finish_anchors from public,anon,authenticated,service_role;
create function public.guard_adle_lesson_finish_anchor_v1() returns trigger language plpgsql as $$
begin raise exception 'ADLE_LESSON_FINISH_ANCHOR_IMMUTABLE';end $$;
create trigger adle_lesson_finish_anchor_immutable before update on public.adle_lesson_finish_anchors for each row execute function public.guard_adle_lesson_finish_anchor_v1();
create function public.seal_adle_lesson_finish_anchor_v1(p_assignment uuid,p_child uuid,p_parent uuid,p_at timestamptz) returns public.adle_lesson_finish_anchors
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; a public.adle_lesson_finish_anchors%rowtype;
begin
 select * into strict h from public.daily_assignments where id=p_assignment and child_id=p_child and parent_user_id=p_parent for update;
 if p_at is null or p_at>clock_timestamp() or (p_at at time zone 'Europe/London')::date<h.assignment_date then raise exception 'ADLE_LESSON_FINISH_TIME_INVALID';end if;
 insert into public.adle_lesson_finish_anchors(daily_assignment_id,child_id,parent_user_id,assignment_date,source_finished_at,finished_at,completed_on)
 values(h.id,p_child,p_parent,h.assignment_date,p_at,date_trunc('milliseconds',p_at),(p_at at time zone 'Europe/London')::date) on conflict do nothing;
 select * into strict a from public.adle_lesson_finish_anchors where daily_assignment_id=h.id;
 if a.child_id<>p_child or a.parent_user_id<>p_parent or a.assignment_date<>h.assignment_date then raise exception 'ADLE_LESSON_FINISH_ANCHOR_BINDING_INVALID';end if;
 return a;
end $$;
revoke all on function public.seal_adle_lesson_finish_anchor_v1(uuid,uuid,uuid,timestamptz),public.guard_adle_lesson_finish_anchor_v1() from public,anon,authenticated,service_role;
create function public.adle_lesson_finish_clock_v1(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid) returns jsonb
language plpgsql volatile security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; a public.adle_lesson_finish_anchors%rowtype; t timestamptz:=clock_timestamp();
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id;
 if not exists(select 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false)) then raise exception 'ADLE_LESSON_FINISH_OWNERSHIP_INVALID';end if;
 select * into a from public.adle_lesson_finish_anchors where daily_assignment_id=h.id;
 if found then return jsonb_build_object('policyVersion',a.policy_version,'completedOn',a.completed_on,'observedAt',a.finished_at,'sealed',true,'assignmentDate',h.assignment_date);end if;
 -- Completed historical assignments retain their old temporal contract. No lazy backfill.
 if h.status='completed' then return jsonb_build_object('policyVersion','ADLE_LESSON_ASSIGNMENT_DAY_LEGACY','completedOn',h.assignment_date,'observedAt',t,'sealed',false,'assignmentDate',h.assignment_date);end if;
 return jsonb_build_object('policyVersion','ADLE_LESSON_FINISH_DAY_V1','completedOn',(t at time zone 'Europe/London')::date,'observedAt',t,'sealed',false,'assignmentDate',h.assignment_date);
end $$;
revoke all on function public.adle_lesson_finish_clock_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.adle_lesson_finish_clock_v1(uuid,uuid,uuid) to service_role;
alter table public.adle_controlled_graduation_receipts
 add column temporal_policy_version text not null default 'ADLE_CONTROLLED_OCCURRENCE_DAY_V1',
 add column original_evidence_observed_at timestamptz,
 add column lesson_finish_assignment_id uuid references public.adle_lesson_finish_anchors(daily_assignment_id) on delete cascade;
alter table public.adle_controlled_graduation_receipts add constraint adle_controlled_temporal_contract_check check(
 (temporal_policy_version='ADLE_CONTROLLED_OCCURRENCE_DAY_V1' and original_evidence_observed_at is null and lesson_finish_assignment_id is null)
 or (temporal_policy_version='ADLE_CONTROLLED_FINISH_DAY_V2' and original_evidence_observed_at is not null and lesson_finish_assignment_id is not null and lesson_finish_assignment_id=daily_assignment_id and (decided_at at time zone 'Europe/London')::date=completed_on));
create or replace function public.persist_adle_controlled_graduation_finish_day_v2(
  p_child_id uuid,
  p_daily_assignment_id uuid,
  p_canonical_word_id uuid,
  p_source_ref text,
  p_controlled_cycle_kind text,
  p_cover_write_attempt_event_id uuid,
  p_sentence_dictation_attempt_event_id uuid,
  p_later_clean_attempt_event_id uuid,
  p_decision text,
  p_decision_reason text,
  p_completed_on date,
  p_decided_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_assignment public.daily_assignments%rowtype;
  v_cover public.adle_assignment_attempt_events%rowtype;
  v_dictation public.adle_assignment_attempt_events%rowtype;
  v_later public.adle_assignment_attempt_events%rowtype;
  v_cover_position integer;
  v_dictation_position integer;
  v_later_position integer;
  v_existing public.adle_controlled_graduation_receipts%rowtype;
  v_receipt public.adle_controlled_graduation_receipts%rowtype;
  v_cover_outcome text;
  v_dictation_outcome text;
  v_later_outcome text;
  v_envelope jsonb;
  v_fingerprint text;
  v_anchor public.adle_lesson_finish_anchors%rowtype;
  v_observed_at timestamptz;
begin
  if nullif(btrim(p_source_ref), '') is null
    or coalesce(p_controlled_cycle_kind, '') not in ('GOVERNED_OR_PAIR', 'LATER_CLEAN_CONTROLLED_PRODUCTION')
    or coalesce(p_decision, '') not in ('PASS', 'NOT_PASSED')
    or nullif(btrim(p_decision_reason), '') is null
    or p_completed_on is null
    or p_decided_at is null
  then raise exception 'adle_c2b2_controlled_envelope_malformed'; end if;

  select * into v_assignment
  from public.daily_assignments assignment
  where assignment.id = p_daily_assignment_id
    and assignment.child_id = p_child_id
  for update;
  if not found then raise exception 'adle_c2b2_controlled_assignment_conflict';end if;
  select * into strict v_anchor from public.adle_lesson_finish_anchors where daily_assignment_id=p_daily_assignment_id and child_id=p_child_id and parent_user_id=v_assignment.parent_user_id;
  if v_anchor.completed_on<>p_completed_on or v_anchor.finished_at is distinct from p_decided_at then raise exception 'ADLE_CONTROLLED_FINISH_ANCHOR_CONFLICT';end if;

  select * into v_existing
  from public.adle_controlled_graduation_receipts receipt
  where receipt.child_id = p_child_id
    and receipt.daily_assignment_id = p_daily_assignment_id
    and receipt.canonical_word_id = p_canonical_word_id
    and receipt.source_ref = p_source_ref
    and receipt.controlled_policy_version = 'ADLE_CONTROLLED_GRADUATION_V1_OR'
    and receipt.controlled_cycle_kind = p_controlled_cycle_kind;
  if found then
    if v_existing.temporal_policy_version<>'ADLE_CONTROLLED_FINISH_DAY_V2' or v_existing.completed_on<>p_completed_on or v_existing.decided_at<>p_decided_at
      or v_existing.cover_write_attempt_event_id is distinct from p_cover_write_attempt_event_id or v_existing.sentence_dictation_attempt_event_id is distinct from p_sentence_dictation_attempt_event_id or v_existing.later_clean_attempt_event_id is distinct from p_later_clean_attempt_event_id or v_existing.decision<>p_decision or v_existing.decision_reason<>p_decision_reason then
      raise exception 'adle_c2b2_controlled_idempotency_conflict';
    end if;
    return jsonb_build_object(
      'status', 'already_persisted',
      'receiptId', v_existing.id,
      'decision', v_existing.decision
    );
  end if;

  if p_controlled_cycle_kind = 'GOVERNED_OR_PAIR' then
    if p_cover_write_attempt_event_id is null
      or p_sentence_dictation_attempt_event_id is null
      or p_later_clean_attempt_event_id is not null
      or p_cover_write_attempt_event_id = p_sentence_dictation_attempt_event_id
    then raise exception 'adle_c2b2_controlled_pair_shape_conflict'; end if;

    -- Stable lock order prevents concurrent cross-role reuse of a voter.
    perform 1
    from public.adle_assignment_attempt_events attempt
    where attempt.id in (
      p_cover_write_attempt_event_id, p_sentence_dictation_attempt_event_id
    )
    order by attempt.id::text
    for update;

    select attempt.*
    into v_cover
    from public.adle_assignment_attempt_events attempt
    join public.assignment_items item on item.id = attempt.assignment_item_id
    where attempt.id = p_cover_write_attempt_event_id;
    select item.position into v_cover_position
    from public.assignment_items item
    where item.id = v_cover.assignment_item_id;
    select attempt.*
    into v_dictation
    from public.adle_assignment_attempt_events attempt
    join public.assignment_items item on item.id = attempt.assignment_item_id
    where attempt.id = p_sentence_dictation_attempt_event_id;
    select item.position into v_dictation_position
    from public.assignment_items item
    where item.id = v_dictation.assignment_item_id;

    if v_cover.id is null or v_dictation.id is null
      or v_cover.child_id <> p_child_id or v_dictation.child_id <> p_child_id
      or v_cover.parent_user_id <> v_assignment.parent_user_id
      or v_dictation.parent_user_id <> v_assignment.parent_user_id
      or v_cover.daily_assignment_id <> p_daily_assignment_id
      or v_dictation.daily_assignment_id <> p_daily_assignment_id
      or v_cover.canonical_word_id <> p_canonical_word_id
      or v_dictation.canonical_word_id <> p_canonical_word_id
      or not exists (
        select 1 from public.assignment_items item
        where item.id = v_cover.assignment_item_id
          and item.daily_assignment_id = p_daily_assignment_id
          and item.child_id = p_child_id
          and item.parent_user_id = v_assignment.parent_user_id
          and item.metadata->>'sectionKey' = 'lesson_production'
      )
      or not exists (
        select 1 from public.assignment_items item
        where item.id = v_dictation.assignment_item_id
          and item.daily_assignment_id = p_daily_assignment_id
          and item.child_id = p_child_id
          and item.parent_user_id = v_assignment.parent_user_id
          and item.metadata->>'sectionKey' = 'lesson_dictation'
      )
      or v_cover.attempt_kind <> 'lesson_production'
      or v_dictation.attempt_kind <> 'lesson_dictation'
      or v_cover.section_key <> 'lesson_production'
      or v_dictation.section_key <> 'lesson_dictation'
      or v_cover.evidence_class <> 'first_exposure_lesson_attempt'
      or v_dictation.evidence_class <> 'first_exposure_lesson_attempt'
      or v_cover.is_correct is null or v_dictation.is_correct is null
      or v_cover.source_ref not in (
        p_source_ref, p_source_ref || ':' || v_cover_position::text
      )
      or v_dictation.source_ref not in (
        p_source_ref, p_source_ref || ':' || v_dictation_position::text
      )
    then raise exception 'adle_c2b2_controlled_voter_lineage_conflict'; end if;

    if exists (
      select 1 from public.adle_controlled_graduation_receipts receipt
      where p_cover_write_attempt_event_id in (
          receipt.cover_write_attempt_event_id,
          receipt.sentence_dictation_attempt_event_id,
          receipt.later_clean_attempt_event_id
        )
        or p_sentence_dictation_attempt_event_id in (
          receipt.cover_write_attempt_event_id,
          receipt.sentence_dictation_attempt_event_id,
          receipt.later_clean_attempt_event_id
        )
    ) then raise exception 'adle_c2b2_controlled_voter_already_used'; end if;

    v_cover_outcome := case when v_cover.is_correct then 'PASS' else 'FAIL' end;
    v_dictation_outcome := case when v_dictation.is_correct then 'PASS' else 'FAIL' end;
  else
    if p_cover_write_attempt_event_id is not null
      or p_sentence_dictation_attempt_event_id is not null
      or p_later_clean_attempt_event_id is null
    then raise exception 'adle_c2b2_later_controlled_shape_conflict'; end if;

    perform 1 from public.adle_assignment_attempt_events attempt
    where attempt.id = p_later_clean_attempt_event_id for update;
    select attempt.*
    into v_later
    from public.adle_assignment_attempt_events attempt
    join public.assignment_items item on item.id = attempt.assignment_item_id
    where attempt.id = p_later_clean_attempt_event_id;
    select item.position into v_later_position
    from public.assignment_items item
    where item.id = v_later.assignment_item_id;

    if v_later.id is null
      or v_later.child_id <> p_child_id
      or v_later.parent_user_id <> v_assignment.parent_user_id
      or v_later.daily_assignment_id <> p_daily_assignment_id
      or v_later.canonical_word_id <> p_canonical_word_id
      or not exists (
        select 1 from public.assignment_items item
        where item.id = v_later.assignment_item_id
          and item.daily_assignment_id = p_daily_assignment_id
          and item.child_id = p_child_id
          and item.parent_user_id = v_assignment.parent_user_id
          and item.metadata->>'sectionKey' = v_later.attempt_kind
      )
      or v_later.attempt_kind not in ('lesson_production', 'lesson_dictation')
      or v_later.section_key <> v_later.attempt_kind
      or v_later.evidence_class <> 'first_exposure_lesson_attempt'
      or v_later.is_correct is null
      or v_later.source_ref not in (
        p_source_ref, p_source_ref || ':' || v_later_position::text
      )
    then raise exception 'adle_c2b2_later_controlled_lineage_conflict'; end if;

    if exists (
      select 1 from public.adle_controlled_graduation_receipts receipt
      where p_later_clean_attempt_event_id in (
        receipt.cover_write_attempt_event_id,
        receipt.sentence_dictation_attempt_event_id,
        receipt.later_clean_attempt_event_id
      )
    ) then raise exception 'adle_c2b2_controlled_voter_already_used'; end if;
    v_later_outcome := case when v_later.is_correct then 'PASS' else 'FAIL' end;
  end if;

  select max(created_at) into v_observed_at from public.adle_assignment_attempt_events where id in(p_cover_write_attempt_event_id,p_sentence_dictation_attempt_event_id,p_later_clean_attempt_event_id);
  if v_observed_at is null or v_observed_at>v_anchor.source_finished_at then raise exception 'ADLE_CONTROLLED_EVIDENCE_AFTER_FINISH';end if;
  v_envelope := jsonb_build_object(
    'childId', p_child_id,
    'dailyAssignmentId', p_daily_assignment_id,
    'canonicalWordId', p_canonical_word_id,
    'sourceRef', p_source_ref,
    'controlledPolicyVersion', 'ADLE_CONTROLLED_GRADUATION_V1_OR',
    'controlledCycleKind', p_controlled_cycle_kind,
    'coverWriteAttemptEventId', p_cover_write_attempt_event_id,
    'coverWriteOutcome', v_cover_outcome,
    'sentenceDictationAttemptEventId', p_sentence_dictation_attempt_event_id,
    'sentenceDictationOutcome', v_dictation_outcome,
    'laterCleanAttemptEventId', p_later_clean_attempt_event_id,
    'laterCleanOutcome', v_later_outcome,
    'decision', p_decision,
    'decisionReason', p_decision_reason,
    'completedOn', p_completed_on,
    'decidedAt', p_decided_at,
    'temporalPolicyVersion','ADLE_CONTROLLED_FINISH_DAY_V2',
    'originalEvidenceObservedAt',v_observed_at
  );
  v_fingerprint := public.adle_canonical_json_sha256_v1(v_envelope);


  insert into public.adle_controlled_graduation_receipts (
    child_id, daily_assignment_id, canonical_word_id, source_ref,
    controlled_policy_version, controlled_cycle_kind,
    cover_write_attempt_event_id, cover_write_outcome,
    sentence_dictation_attempt_event_id, sentence_dictation_outcome,
    later_clean_attempt_event_id, later_clean_outcome,
    decision, decision_reason, completed_on, decided_at, source_fingerprint,temporal_policy_version,original_evidence_observed_at,lesson_finish_assignment_id
  ) values (
    p_child_id, p_daily_assignment_id, p_canonical_word_id, p_source_ref,
    'ADLE_CONTROLLED_GRADUATION_V1_OR', p_controlled_cycle_kind,
    p_cover_write_attempt_event_id, v_cover_outcome,
    p_sentence_dictation_attempt_event_id, v_dictation_outcome,
    p_later_clean_attempt_event_id, v_later_outcome,
    p_decision, p_decision_reason, p_completed_on, p_decided_at,
    v_fingerprint,'ADLE_CONTROLLED_FINISH_DAY_V2',v_observed_at,p_daily_assignment_id
  ) returning * into v_receipt;

  return jsonb_build_object(
    'status', 'persisted',
    'receiptId', v_receipt.id,
    'decision', v_receipt.decision
  );
end;
$$;
revoke all on function public.persist_adle_controlled_graduation_finish_day_v2(uuid,uuid,uuid,text,text,uuid,uuid,uuid,text,text,date,timestamptz) from public,anon,authenticated;
grant execute on function public.persist_adle_controlled_graduation_finish_day_v2(uuid,uuid,uuid,text,text,uuid,uuid,uuid,text,text,date,timestamptz) to service_role;

-- Only pristine lesson-generated legacy schedule state is rebased before its
-- Finish anchor becomes visible. All source/history events stay immutable.
create function public.rebase_adle_unsealed_lesson_dates_v1(p_assignment uuid,p_day date,p_allow_partial boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;b record;old_day date;delta integer;prefix text;
begin
 select * into strict h from public.daily_assignments where id=p_assignment;
 prefix:='lesson:'||h.child_id||':'||h.assignment_date||':';
 if not p_allow_partial and exists(select 1 from public.adle_taught_word_history t where t.child_id=h.child_id and left(t.source_ref,length(prefix))=prefix and t.row_status='active' and t.occurred_on<>p_day) then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 for b in select * from public.adle_review_bundles where child_id=h.child_id and left(source_ref,length(prefix))=prefix and row_status='active' for update loop
  select min(taught_on) into old_day from public.adle_review_schedule_words where bundle_id=b.id and row_status='active';
  if old_day is null or old_day=p_day then continue;end if;
  if not p_allow_partial then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
  if exists(select 1 from public.adle_review_schedule_words w where w.bundle_id=b.id and w.row_status='active' and (w.taught_on<>old_day or w.membership_status<>'scheduled' or w.word_schedule_policy_version='ADLE_SPACED_REVIEW_REGRESSION_V1')) or b.interval_index<>0 or exists(select 1 from public.adle_review_schedule_words w where w.bundle_id=b.id and w.row_status='active' and (coalesce(w.word_interval_index,0)<>0 or coalesce(w.catch_up_stage,0)<>0 or w.word_last_review_completed_at is not null)) or exists(select 1 from public.adle_review_outcome_events e where e.bundle_id=b.id and e.event_type<>'reactivated_for_new_skill') then raise exception 'ADLE_UNSEALED_LESSON_REBASE_NOT_PRISTINE';end if;
  delta:=p_day-old_day;
  update public.adle_review_bundles set next_due_on=next_due_on+delta where id=b.id;
  update public.adle_review_schedule_words set taught_on=p_day,word_next_due_on=case when word_next_due_on is null then null else word_next_due_on+delta end where bundle_id=b.id and row_status='active';
  update public.adle_review_schedule_word_routes r set attached_on=p_day from public.adle_review_schedule_words w where r.schedule_word_id=w.id and w.bundle_id=b.id and r.row_status='active';
 end loop;
end $$;
revoke all on function public.rebase_adle_unsealed_lesson_dates_v1(uuid,date,boolean) from public,anon,authenticated,service_role;

-- Controlled graduation stays with the existing TypeScript reducer handoff.
-- Greek performs its existing planned handoff inside atomic Finish; shared
-- callers retain their existing retryable post-completion handoff.
create function public.seal_adle_completed_lesson_day_v1() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.adle_lesson_finish_anchors%rowtype;t timestamptz;expected text;allow_partial boolean;
begin
 if current_setting('app.adle_lesson_finish_timing',true) is distinct from 'ADLE_LESSON_FINISH_DAY_V1' then return new;end if;
 if new.status<>'completed' or old.status='completed' or not exists(select 1 from public.assignment_items where daily_assignment_id=new.id and metadata->>'sectionKey' in('lesson_production','lesson_dictation')) then return new;end if;
 select * into a from public.adle_lesson_finish_anchors where daily_assignment_id=new.id;
 if not found then
  select completed_at into t from public.adle_specialist_stage_checkpoints where daily_assignment_id=new.id;
  t:=coalesce(t,clock_timestamp());a:=public.seal_adle_lesson_finish_anchor_v1(new.id,new.child_id,new.parent_user_id,t);
 end if;
 expected:=current_setting('app.adle_lesson_finish_day',true);allow_partial:=current_setting('app.adle_lesson_allow_partial_rebase',true)='true';
 if nullif(expected,'') is not null and expected<>a.completed_on::text then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform public.rebase_adle_unsealed_lesson_dates_v1(new.id,a.completed_on,allow_partial);
 return new;
end $$;
create trigger zz_adle_completed_lesson_day_v1 after update of status on public.daily_assignments for each row when(old.status is distinct from new.status) execute function public.seal_adle_completed_lesson_day_v1();
revoke all on function public.seal_adle_completed_lesson_day_v1() from public,anon,authenticated,service_role;
create function public.complete_adle_lesson_items_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_item_ids uuid[],p_expected_completed_on date) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; result boolean;
begin
 if auth.uid() is distinct from p_parent_user_id then raise exception 'ADLE_LESSON_FINISH_OWNERSHIP_INVALID';end if;
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 if exists(select 1 from public.assignment_items where id=any(p_item_ids) and (daily_assignment_id<>h.id or metadata->>'sectionKey' not in('lesson_intro','guided_practice','lesson_production','lesson_dictation','lesson_reflection','lesson_probe','lesson_context_choice'))) then raise exception 'ADLE_LESSON_FINISH_ITEMS_INVALID';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_allow_partial_rebase','true',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 result:=public.complete_adle_assignment_items_v1(p_parent_user_id,p_child_id,p_assignment_id,p_item_ids);
 if not result then raise exception 'ADLE_LESSON_FINISH_REVIEW_INCOMPLETE';end if;
 return result;
end $$;
revoke all on function public.complete_adle_lesson_items_finish_day_v1(uuid,uuid,uuid,uuid[],date) from public,anon;
grant execute on function public.complete_adle_lesson_items_finish_day_v1(uuid,uuid,uuid,uuid[],date) to authenticated;

-- Opt-in service wrappers: original RPCs and live callers retain their contract.
create function public.complete_adle_latin_root_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_latin_root_lesson_v1(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection);
 return r;
end $$;
revoke all on function public.complete_adle_latin_root_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_latin_root_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_weak_vowel_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_weak_vowel_lesson_v1(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection);
 return r;
end $$;
revoke all on function public.complete_adle_weak_vowel_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_weak_vowel_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_homophone_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_homophone_lesson_v2(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection);
 return r;
end $$;
revoke all on function public.complete_adle_homophone_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_homophone_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_comparative_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_placement_outcomes jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_comparative_lesson_v1(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection,p_placement_outcomes);
 return r;
end $$;
revoke all on function public.complete_adle_comparative_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_comparative_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_ing_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_ing_lesson_v1(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection);
 return r;
end $$;
revoke all on function public.complete_adle_ing_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_ing_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_word_lab_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_reflection jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_release_bound_word_lab_v2(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_reflection);
 return r;
end $$;
revoke all on function public.complete_adle_word_lab_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_word_lab_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create function public.complete_adle_base_word_finish_day_v1(p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_micro_skill_key text,p_source_ref text,p_assignment_item_ids uuid[],p_attempts jsonb,p_lesson jsonb,p_transfer_misses jsonb,p_expected_completed_on date) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;r jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date for update;
 if h.status<>'completed' and p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 r:=public.complete_adle_base_word_family_pilot_v2(p_parent_user_id,p_child_id,p_assignment_id,p_plan_date,p_micro_skill_key,p_source_ref,p_assignment_item_ids,p_attempts,p_lesson,p_transfer_misses);
 return r;
end $$;
revoke all on function public.complete_adle_base_word_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_base_word_finish_day_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;
create or replace function public.adle_greek_finish_context_finish_day_v2(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid) returns jsonb
language plpgsql volatile security definer set search_path=public,pg_temp as $$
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
 'completionDay',public.adle_lesson_finish_clock_v1(h.id,p_child_id,p_parent_user_id),
 'completion', (select to_jsonb(r) from public.adle_greek_completion_receipts r where r.daily_assignment_id=h.id));
 return body||jsonb_build_object('contextFingerprint',public.adle_canonical_json_sha256_v1(body#-'{completionDay,observedAt}'));
end $$;


create or replace function public.adle_greek_legacy_finish_day_plan_valid_v2(s jsonb,c jsonb,p jsonb,legacy jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare active_policy jsonb;word jsonb;line jsonb;item jsonb;fact jsonb;bundle jsonb:='null';schedule jsonb:='[]';taught jsonb:='[]';transitions jsonb:='[]';bundle_id jsonb:=legacy#>'{bundle,bundleId}';eligible integer:=0;is_pinned boolean;
begin
 if (select count(*) from jsonb_array_elements(c->'policies') x where x->>'is_active'='true')<>1 then return false;end if;
 select value into strict active_policy from jsonb_array_elements(c->'policies') where value->>'is_active'='true';
 if active_policy->>'schedule_policy_version'<>'review_policy_v1_2026-07-04' or jsonb_typeof(active_policy->'catch_up_offsets_days')<>'array' then return false;end if;
 for word in select value from jsonb_array_elements(p->'producedWords') loop
  select value into strict line from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') where value->'canonicalWordId'=word->'canonicalWordId';
  if line->>'learningItemId' is null then continue;end if;
  select value into strict item from jsonb_array_elements(c->'learningItems') where value->'id'=line->'learningItemId';
  if item->'child_id' is distinct from s#>'{assignment,childId}' or item->'canonical_word_id' is distinct from word->'canonicalWordId' or item->'micro_skill_key' is distinct from s#>'{taxonomy,microSkillKey}' or item->>'row_status'<>'active' or coalesce(item->>'item_status','') not in('pending','pending_reteach') or item->'source_kind' is distinct from line->'sourceKind' or item->'source_ref' is distinct from line->'sourceRef' then return false;end if;
  taught:=taught||jsonb_build_array(jsonb_build_object('childId',s#>'{assignment,childId}','canonicalWordId',word->'canonicalWordId','eventKind','taught','occurredOn',c#>'{completionDay,completedOn}','sourceRef',p->'sourceRef','rowStatus','active','attemptText',word->'attemptText'));
  fact:=jsonb_build_object('learningItemId',item->'id','childId',item->'child_id','canonicalWordId',item->'canonical_word_id','microSkillKey',item->'micro_skill_key','itemStatus',item->'item_status','sourceKind',item->'source_kind','sourceRef',item->'source_ref','sourceAttemptText',item->'source_attempt_text','reteachPriority',item->'reteach_priority','ejectedOn',item->'ejected_on','intakeOn',item->'intake_on','rowStatus',item->'row_status');
  if word->>'correct'='true' then fact:=jsonb_set(fact,'{itemStatus}','"awaiting_review_outcome"');end if;
  transitions:=transitions||jsonb_build_array(fact);
  is_pinned:=exists(select 1 from jsonb_array_elements(c->'schedules') x where x->'canonical_word_id'=word->'canonicalWordId' and x->>'word_schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1' and x->>'word_schedule_version'='adle_review_per_word_schedule_v2');
  if word->>'correct'='true' and not is_pinned then
   eligible:=eligible+1;
   schedule:=schedule||jsonb_build_array(jsonb_build_object('childId',s#>'{assignment,childId}','canonicalWordId',word->'canonicalWordId','bundleId',bundle_id,'membershipStatus','scheduled','catchUpStage',0,'nextRetestDueOn',null,'failedReviewOn',null,'preRetirementCheckDueOn',null,'last28DayReviewOn',null,'reteachCycleCount',case when item->>'source_kind'='review_ejection' and item->>'reteach_priority'='true' then 1 else 0 end,'taughtOn',c#>'{completionDay,completedOn}','rowStatus','active'));
  end if;
 end loop;
 if eligible>0 then
  if not public.adle_greek_uuid_v1(legacy#>>'{bundle,bundleId}') then return false;end if;
  bundle:=jsonb_build_object('bundleId',bundle_id,'childId',s#>'{assignment,childId}','sourceRef',p->'sourceRef','intervalIndex',0,'nextDueOn',((c#>>'{completionDay,completedOn}')::date+(active_policy#>>'{interval_ladder_days,0}')::integer)::text,'schedulePolicyVersion',active_policy->'schedule_policy_version','bundleStatus','active','rowStatus','active');
 end if;
 return legacy=jsonb_build_object('bundle',bundle,'scheduleWords',schedule,'taughtEvents',taught,'itemTransitions',transitions);
exception when others then return false;
end $$;


create or replace function public.complete_adle_greek_root_finish_day_v2(p_assignment_id uuid,p_child_id uuid,p_parent_user_id uuid,p_snapshot_fingerprint text,p_expected_state_version integer,p_plan jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;c public.adle_specialist_stage_checkpoints%rowtype;o public.adle_today_session_orchestrations%rowtype;r public.adle_greek_completion_receipts%rowtype;
 s jsonb;context jsonb;projection jsonb;legacy jsonb;row jsonb;w jsonb;l jsonb;target jsonb;transition jsonb;receipt jsonb;envelope jsonb;state_after jsonb;
 v_source_ref text;word_id uuid;bundle_id uuid;schedule_id uuid;cover_id uuid;dictation_id uuid;receipt_id uuid;at_time timestamptz:=clock_timestamp();finish_anchor public.adle_lesson_finish_anchors%rowtype;finish_day date;reward jsonb;counts jsonb;old_count integer;authentic_count integer;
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
 context:=public.adle_greek_finish_context_finish_day_v2(h.id,p_child_id,p_parent_user_id);
 if not public.adle_greek_exact_keys_v1(p_plan,array['schemaVersion','contextFingerprint','expectedStateVersion','beforePayloadFingerprint','projection','legacy','targetPlans']) or p_plan->'schemaVersion' is distinct from '1'::jsonb or p_plan->>'contextFingerprint' is distinct from context->>'contextFingerprint' or p_plan->>'expectedStateVersion' is distinct from c.state_version::text or p_plan->>'beforePayloadFingerprint' is distinct from public.adle_canonical_json_sha256_v1(c.checkpoint_payload) then raise exception 'GREEK_FINISH_CONTEXT_CHANGED';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 finish_day:=(context#>>'{completionDay,completedOn}')::date;
 at_time:=clock_timestamp();
 if finish_day<>(at_time at time zone 'Europe/London')::date then raise exception 'GREEK_FINISH_DAY_CHANGED_REPLAN';end if;
 finish_anchor:=public.seal_adle_lesson_finish_anchor_v1(h.id,p_child_id,p_parent_user_id,at_time);
 if exists(select 1 from public.assignment_items i where i.daily_assignment_id=h.id and not exists(select 1 from jsonb_array_elements(context->'items') x where x->>'id'=i.id::text) and i.status<>'completed') then raise exception 'GREEK_FINISH_REVIEW_INCOMPLETE';end if;
 projection:=public.adle_greek_completion_projection_v1(s,c.checkpoint_payload,h.id,context->'items');legacy:=p_plan->'legacy';v_source_ref:=projection->>'sourceRef';
 if not public.adle_greek_legacy_finish_day_plan_valid_v2(s,context,projection,legacy) then raise exception 'GREEK_FINISH_PLAN_SCOPE_INVALID';end if;
 if projection is distinct from p_plan->'projection' or c.checkpoint_payload#>'{state,trial,finished}' is distinct from 'false'::jsonb then raise exception 'GREEK_FINISH_PROJECTION_INVALID';end if;
 if exists(select 1 from public.adle_assignment_attempt_events e where e.assignment_item_id in(select (x->>'id')::uuid from jsonb_array_elements(context->'items') x)) or exists(select 1 from public.adle_taught_word_history th where th.child_id=p_child_id and th.source_ref=v_source_ref) then raise exception 'GREEK_FINISH_EXISTING_EFFECTS_CONFLICT';end if;
 -- Validate plan scope before writes. Educational transition results remain
 -- the existing TypeScript helpers' output, pinned to the exact context SHA.
 select count(*) into authentic_count from jsonb_array_elements(s->'words') x where x->>'learningItemId' is not null;
 if jsonb_array_length(legacy->'taughtEvents')<>authentic_count or jsonb_array_length(legacy->'itemTransitions')<>authentic_count or exists(select 1 from jsonb_array_elements(legacy->'taughtEvents') x where x->>'childId'<>p_child_id::text or x->>'sourceRef'<>v_source_ref or x->>'eventKind'<>'taught' or x->>'occurredOn'<>finish_day::text or not exists(select 1 from jsonb_array_elements(s->'words') y where y->>'canonicalWordId'=x->>'canonicalWordId' and y->>'learningItemId' is not null)) then raise exception 'GREEK_FINISH_PLAN_SCOPE_INVALID';end if;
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
  select schedule_id,li.id,li.micro_skill_key,finish_day,1,'active' from public.adle_learning_items li where li.child_id=p_child_id and li.canonical_word_id=word_id and li.id in(select (x->>'learningItemId')::uuid from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') x where x->>'learningItemId' is not null);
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
   row:=envelope||jsonb_build_object('membershipStatus','scheduled','wordIntervalIndex',0,'wordNextDueOn',(finish_day+1)::text,'preRetirementCheckDueOn',null);
   if target->'transition' is distinct from jsonb_build_object('fromState',envelope,'toState',row,'reason','CONTROLLED_PASS_TO_DAY_1','reducerVersion','ADLE_SPACED_REVIEW_REGRESSION_V1') then raise exception 'GREEK_FINISH_TARGET_TRANSITION_INVALID';end if;
  elsif target->'transition' is distinct from 'null'::jsonb then raise exception 'GREEK_FINISH_TARGET_TRANSITION_INVALID';end if;
  select id into strict cover_id from public.adle_assignment_attempt_events where daily_assignment_id=h.id and assignment_item_id=(target->>'coverItemId')::uuid and canonical_word_id=(target->>'canonicalWordId')::uuid and attempt_kind='lesson_production';
  select id into strict dictation_id from public.adle_assignment_attempt_events where daily_assignment_id=h.id and assignment_item_id=(target->>'dictationItemId')::uuid and canonical_word_id=(target->>'canonicalWordId')::uuid and attempt_kind='lesson_dictation';
  if (target->>'decision') is distinct from (select case when bool_or(is_correct) then 'PASS' else 'NOT_PASSED' end from public.adle_assignment_attempt_events where id in(cover_id,dictation_id)) or target->>'decisionReason' is distinct from (case when target->>'decision'='PASS' then 'CONTROLLED_OR_PASS' else 'CONTROLLED_BOTH_FAILED' end) then raise exception 'GREEK_FINISH_CONTROLLED_DECISION_INVALID';end if;
  envelope:=jsonb_build_object('childId',p_child_id,'dailyAssignmentId',h.id,'canonicalWordId',target->'canonicalWordId','sourceRef',v_source_ref,'controlledPolicyVersion','ADLE_CONTROLLED_GRADUATION_V1_OR','controlledCycleKind','GOVERNED_OR_PAIR','coverWriteAttemptEventId',cover_id,'coverWriteOutcome',(select case when is_correct then 'PASS' else 'FAIL' end from public.adle_assignment_attempt_events where id=cover_id),'sentenceDictationAttemptEventId',dictation_id,'sentenceDictationOutcome',(select case when is_correct then 'PASS' else 'FAIL' end from public.adle_assignment_attempt_events where id=dictation_id),'laterCleanAttemptEventId',null,'laterCleanOutcome',null,'decision',target->'decision','decisionReason',target->'decisionReason','completedOn',finish_day,'decidedAt',finish_anchor.finished_at);
  receipt:=public.persist_adle_controlled_graduation_finish_day_v2(p_child_id,h.id,(target->>'canonicalWordId')::uuid,v_source_ref,'GOVERNED_OR_PAIR',cover_id,dictation_id,null,target->>'decision',target->>'decisionReason',finish_day,finish_anchor.finished_at);
  receipt_id:=(receipt->>'receiptId')::uuid;
  transition:=target->'transition';
  if transition<>'null'::jsonb then
   envelope:=jsonb_build_object('scheduleWordId',target->'scheduleWordId','transitionKind','CONTROLLED_PASS_APPLIED','sourceReviewOutcomeEventId',null,'sourceControlledGraduationReceiptId',receipt_id,'idempotencyKey','controlled-pass:'||receipt_id,'expectedStateRevision',target->'expectedStateRevision','fromState',transition->'fromState','toState',transition->'toState','transitionReason',transition->'reason','reducerVersion',transition->'reducerVersion','occurredAt',finish_anchor.finished_at);
   perform public.persist_adle_review_schedule_transition_c2b2((target->>'scheduleWordId')::uuid,'CONTROLLED_PASS_APPLIED',null,receipt_id,'controlled-pass:'||receipt_id,(target->>'expectedStateRevision')::bigint,transition->'fromState',transition->'toState',transition->>'reason',transition->>'reducerVersion',finish_anchor.finished_at,public.adle_canonical_json_sha256_v1(envelope));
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

revoke all on function public.adle_greek_finish_context_finish_day_v2(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.adle_greek_finish_context_finish_day_v2(uuid,uuid,uuid) to service_role;
revoke all on function public.adle_greek_legacy_finish_day_plan_valid_v2(jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;
revoke all on function public.complete_adle_greek_root_finish_day_v2(uuid,uuid,uuid,text,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.complete_adle_greek_root_finish_day_v2(uuid,uuid,uuid,text,integer,jsonb) to service_role;
commit;
