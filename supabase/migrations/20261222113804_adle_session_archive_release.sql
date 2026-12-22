begin;

alter table public.daily_assignments add column archived_at timestamptz;
create table public.adle_session_archive_receipts (
  daily_assignment_id uuid primary key references public.daily_assignments(id) on delete restrict,
  child_id uuid not null references public.children(id),
  parent_user_id uuid not null references auth.users(id),
  archived_at timestamptz not null,
  reason text not null check(reason='historical_unstarted_release'),
  released_review_word_ids uuid[] not null,
  preserved_learning_item_ids uuid[] not null,
  review_state_version integer,
  review_snapshot_fingerprint text,
  lesson_snapshot_fingerprint text,
  result_payload jsonb not null
);
create index adle_archive_receipts_child_idx on public.adle_session_archive_receipts(child_id);
create index adle_archive_receipts_parent_idx on public.adle_session_archive_receipts(parent_user_id);
alter table public.adle_session_archive_receipts enable row level security;
revoke all on public.adle_session_archive_receipts from public,anon,authenticated;
grant select on public.adle_session_archive_receipts to authenticated;
grant select,insert on public.adle_session_archive_receipts to service_role;
create policy parent_reads_own_adle_archive_receipt on public.adle_session_archive_receipts
for select to authenticated using(parent_user_id=(select auth.uid()));

create function public.adle_session_reserves_work_v1(p_assignment uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select 1 from public.daily_assignments where id=p_assignment and archived_at is null)
$$;
revoke all on function public.adle_session_reserves_work_v1(uuid) from public,anon,authenticated;
grant execute on function public.adle_session_reserves_work_v1(uuid) to service_role;

-- Every learning write takes a shared header lock. Archive's exclusive header
-- lock serialises stale tabs against release without changing any saved work.
create function public.guard_archived_adle_work_v1() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare data jsonb; assignment_id uuid; session_id uuid; encounter_id uuid; archived timestamptz;
begin
  data:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  assignment_id:=nullif(data->>'daily_assignment_id','')::uuid;
  if assignment_id is null then
    session_id:=nullif(data->>'review_session_id','')::uuid;
    encounter_id:=nullif(data->>'review_encounter_id','')::uuid;
    if session_id is null and encounter_id is not null then
      select review_session_id into session_id from public.adle_review_word_encounters where id=encounter_id;
    end if;
    if session_id is not null then
      select daily_assignment_id into assignment_id from public.adle_review_sessions where id=session_id;
    end if;
  end if;
  if assignment_id is not null then
    select archived_at into archived from public.daily_assignments where id=assignment_id for share;
    if archived is not null then raise exception 'ADLE_SESSION_ARCHIVED'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.guard_archived_adle_work_v1() from public,anon,authenticated;
do $$ declare table_name text; begin
  foreach table_name in array array['assignment_items','adle_review_sessions','adle_review_word_encounters',
    'adle_review_transition_receipts','adle_review_completion_receipts','adle_assignment_attempt_events',
    'adle_specialist_stage_checkpoints','adle_today_session_orchestrations','adle_review_outcome_events',
    'adle_review_repair_attempts'] loop
    execute format('create trigger aa_adle_archived_work_guard before insert or update or delete on public.%I for each row execute function public.guard_archived_adle_work_v1()',table_name);
  end loop;
end $$;

-- Header archival itself requires a durable, parent-scoped receipt. It is not
-- completion, and cannot be forged via the parent's ordinary header UPDATE.
create function public.guard_adle_archive_header_v1() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='DELETE' then
    if old.archived_at is not null then raise exception 'ADLE_SESSION_ARCHIVED'; end if;
    return old;
  end if;
  if tg_op='UPDATE' and old.archived_at is not null and to_jsonb(new) is distinct from to_jsonb(old)
    then raise exception 'ADLE_SESSION_ARCHIVED'; end if;
  if new.archived_at is not null and not exists(select 1 from public.adle_session_archive_receipts r
    where r.daily_assignment_id=new.id and r.child_id=new.child_id and r.parent_user_id=new.parent_user_id
      and r.archived_at=new.archived_at) then raise exception 'ADLE_ARCHIVE_RECEIPT_REQUIRED'; end if;
  return new;
end $$;
create trigger aa_adle_archive_header_guard before insert or update or delete on public.daily_assignments
for each row execute function public.guard_adle_archive_header_v1();
revoke all on function public.guard_adle_archive_header_v1() from public,anon,authenticated;

create function public.archive_unstarted_adle_session_v1(p_assignment uuid,p_parent uuid,p_child uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; s public.adle_review_sessions%rowtype;
  prior public.adle_session_archive_receipts%rowtype; cp record;
  at_time timestamptz:=clock_timestamp(); words uuid[]; learning uuid[]; result jsonb;
begin
  if p_assignment is null or p_parent is null or p_child is null
    or (auth.uid() is not null and auth.uid()<>p_parent)
    or not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not is_archived)
    then raise exception 'ADLE_ARCHIVE_NOT_AUTHORISED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child::text||':parent-adle-generation',0));
  -- Review writers lock their session before the header. Keep the same order.
  select * into s from public.adle_review_sessions where daily_assignment_id=p_assignment for update;
  select * into h from public.daily_assignments where id=p_assignment and child_id=p_child and parent_user_id=p_parent for update;
  if h.id is null then raise exception 'ADLE_ARCHIVE_NOT_AUTHORISED'; end if;
  select * into prior from public.adle_session_archive_receipts where daily_assignment_id=h.id;
  if found then return prior.result_payload||jsonb_build_object('replayed',true); end if;
  if h.assignment_generation_source not in ('adle_composer_v1','adle_base_word_family_pilot_v1')
    or h.status='completed' or h.assignment_date>=(at_time at time zone 'Europe/London')::date
    or exists(select 1 from public.adle_today_session_orchestrations where daily_assignment_id=h.id and major_stage='session_complete')
    then raise exception 'ADLE_ARCHIVE_INELIGIBLE'; end if;
  if not exists(select 1 from public.daily_assignments newer where newer.child_id=p_child and newer.parent_user_id=p_parent
    and newer.assignment_generation_source in ('adle_composer_v1','adle_base_word_family_pilot_v1')
    and newer.archived_at is null and newer.status<>'completed' and
    (newer.assignment_date>h.assignment_date or (newer.assignment_date=h.assignment_date and newer.session_number>h.session_number)))
    then raise exception 'ADLE_ARCHIVE_CURRENT_SESSION'; end if;
  if s.id is not null and s.completed_at is null and (s.stage<>'challenge_selection'
    or s.writing_started_at is not null or s.submitted_writing_text is not null or btrim(s.draft_text)<>''
    or s.state_version<>0 or exists(select 1 from public.adle_review_word_encounters where review_session_id=s.id and original_outcome<>'pending'))
    then raise exception 'ADLE_ARCHIVE_SAVED_WORK_IN_PROGRESS'; end if;
  if exists(select 1 from public.adle_assignment_attempt_events where daily_assignment_id=h.id
    and (s.completed_at is null or evidence_class<>'scheduled_review_attempt'))
    then raise exception 'ADLE_ARCHIVE_SAVED_WORK_IN_PROGRESS'; end if;
  for cp in select checkpoint_payload,completed_at from public.adle_specialist_stage_checkpoints where daily_assignment_id=h.id loop
    if cp.completed_at is not null or coalesce(cp.checkpoint_payload#>>'{state,stage}','') not in ('intro','learn')
      or exists(select 1 from jsonb_each(coalesce(cp.checkpoint_payload->'state','{}'::jsonb)) e
        where e.key not in ('stage','muted') and e.value not in ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb,'[]'::jsonb,'{}'::jsonb))
      then raise exception 'ADLE_ARCHIVE_SAVED_WORK_IN_PROGRESS'; end if;
  end loop;
  if s.id is null and exists(select 1 from public.assignment_items where daily_assignment_id=h.id)
    and not exists(select 1 from public.assignment_items where daily_assignment_id=h.id and status<>'completed')
    then raise exception 'ADLE_ARCHIVE_ALREADY_COMPLETE'; end if;
  select coalesce(array_agg(distinct canonical_word_id),'{}'::uuid[]) into words
    from public.adle_review_word_encounters where review_session_id=s.id and s.completed_at is null;
  select coalesce(array_agg(distinct li.id),'{}'::uuid[]) into learning
    from public.adle_learning_items li where li.child_id=p_child and li.row_status='active' and li.item_status='pending'
    and (exists(select 1 from public.assignment_items i where i.daily_assignment_id=h.id and (i.metadata->>'adleLearningItemRef'=li.id::text or i.metadata->>'learningItemId'=li.id::text))
      or exists(select 1 from jsonb_array_elements(coalesce(h.compiled_lesson_snapshot->'words','[]'::jsonb)) w where w->>'learningItemId'=li.id::text));
  result:=jsonb_build_object('archived',true,'replayed',false,'assignmentId',h.id,'releasedReviewWordCount',cardinality(words),
    'preservedLearningItemCount',cardinality(learning),'archivedAt',at_time);
  insert into public.adle_session_archive_receipts(daily_assignment_id,child_id,parent_user_id,archived_at,reason,
    released_review_word_ids,preserved_learning_item_ids,review_state_version,review_snapshot_fingerprint,lesson_snapshot_fingerprint,result_payload)
  values(h.id,p_child,p_parent,at_time,'historical_unstarted_release',words,learning,s.state_version,s.snapshot_fingerprint,
    h.compiled_lesson_snapshot#>>'{provenance,sourceFingerprint}',result);
  update public.daily_assignments set archived_at=at_time where id=h.id;
  return result;
end $$;
revoke all on function public.archive_unstarted_adle_session_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.archive_unstarted_adle_session_v1(uuid,uuid,uuid) to service_role;

-- Keep installed governed checks and overloads. Change only reservation reads.
-- Fail on schema drift instead of silently releasing only one of the readers.
do $$
declare target regprocedure; body text; previous text; modified text; n integer;
begin
  for target in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
    and proname in ('persist_adle_review_assignment_r6','persist_adle_review_assignment_c2b6',
      'persist_adle_review_workload_r6','create_parent_adle_lesson_session',
      'guard_parent_adle_lesson_reservation','guard_parent_adle_prompt_reservation') loop
    body:=pg_get_functiondef(target); modified:=body;
    modified:=replace(modified,'open_session.completed_at is null','open_session.completed_at is null and public.adle_session_reserves_work_v1(open_session.daily_assignment_id)');
    modified:=replace(modified,'other.completed_at is null','other.completed_at is null and public.adle_session_reserves_work_v1(other.daily_assignment_id)');
    modified:=replace(modified,'s.completed_at is null','s.completed_at is null and public.adle_session_reserves_work_v1(s.daily_assignment_id)');
    modified:=replace(modified,'and completed_at is null','and completed_at is null and public.adle_session_reserves_work_v1(adle_review_sessions.daily_assignment_id)');
    modified:=replace(modified,'(other.status<>''completed'' or other.assignment_date=h.assignment_date)',
      'other.archived_at is null and (other.status<>''completed'' or other.assignment_date=h.assignment_date)');
    if modified=body and pg_get_function_identity_arguments(target) not like '%p_workload%' then
      raise exception 'ADLE_ARCHIVE_RESERVATION_GUARD_DRIFT:%',target; end if;
    if modified<>body then
      execute modified;
      execute format('revoke all on function %s from public,anon,authenticated',target);
      execute format('grant execute on function %s to service_role',target);
    end if;
  end loop;
end $$;
commit;
