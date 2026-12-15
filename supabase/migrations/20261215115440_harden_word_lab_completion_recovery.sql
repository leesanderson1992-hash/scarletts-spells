begin;

-- Completion diagnostics survive a failed lesson transaction. No spelling,
-- sentence, reflection or raw exception text is stored here.
create table public.adle_word_lab_completion_events (
  id bigint generated always as identity primary key,
  daily_assignment_id uuid not null references public.daily_assignments(id),
  child_id uuid not null references public.children(id),
  parent_user_id uuid not null references auth.users(id),
  request_id uuid not null,
  outcome text not null check(outcome in('started','confirmed','unconfirmed')),
  created_at timestamptz not null default clock_timestamp()
);
alter table public.adle_word_lab_completion_events enable row level security;
revoke all on public.adle_word_lab_completion_events from public,anon,authenticated;
grant select on public.adle_word_lab_completion_events to authenticated;
grant select,insert on public.adle_word_lab_completion_events to service_role;
grant usage on sequence public.adle_word_lab_completion_events_id_seq to service_role;
create policy parent_reads_own_word_lab_completion_events on public.adle_word_lab_completion_events
for select to authenticated using(parent_user_id=(select auth.uid()));
create index adle_word_lab_completion_events_assignment_created_idx on public.adle_word_lab_completion_events(daily_assignment_id,created_at desc);
create index adle_word_lab_completion_events_parent_idx on public.adle_word_lab_completion_events(parent_user_id);

-- A parent-requested, empty Review cohort has 18 specialist items; a completed
-- Review contributes a nineteenth item. Validate both legitimate shapes.
create or replace function public.adle_base_word_r6_assignment_valid_v1(p_assignment_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(
  select 1 from public.daily_assignments a
  join public.adle_today_session_orchestrations o on o.daily_assignment_id=a.id
   and o.child_id=a.child_id and o.parent_user_id=a.parent_user_id and o.assignment_date=a.assignment_date
  where a.id=p_assignment_id and a.title='ADLE Daily Plan' and a.assignment_generation_source='adle_composer_v1'
   and o.major_stage in('specialist_lesson','session_complete') and o.specialist_generation_status='ready'
   and a.compiled_lesson_snapshot#>>'{route,routeId}'='base_word_lab'
   and public.adle_lesson_snapshot_is_structurally_valid(a.compiled_lesson_snapshot)
   and (
    (o.review_generation_status='completed'
     and (select count(*) from public.assignment_items i where i.daily_assignment_id=a.id)=19
     and exists(select 1 from public.assignment_items i join public.adle_review_sessions r on r.id::text=i.source_entity_id and r.child_id=a.child_id
      where i.daily_assignment_id=a.id and i.position=0 and i.status='completed'
       and i.item_type='review_writing_challenge' and i.source_type='adle_review_session'
       and i.metadata->>'sectionKey'='review_writing_challenge' and r.stage='completed' and r.completed_at is not null))
    or (o.review_generation_status='not_required' and a.parent_session_request_id is not null
     and (select count(*) from public.assignment_items i where i.daily_assignment_id=a.id)=18
     and not exists(select 1 from public.adle_review_sessions r where r.daily_assignment_id=a.id)
     and exists(select 1 from public.adle_review_workloads_r6 w where w.daily_assignment_id=a.id
      and w.child_id=a.child_id and w.assignment_date=a.assignment_date and w.due_count_at_start=0
      and cardinality(w.due_schedule_word_ids)=0 and w.lesson_allowed_at_start))
   )
 )
$$;
revoke all on function public.adle_base_word_r6_assignment_valid_v1(uuid) from public,anon,authenticated;
grant execute on function public.adle_base_word_r6_assignment_valid_v1(uuid) to service_role;

do $$
declare body text; old text:='(case when public.adle_base_word_r6_assignment_valid_v1(p_assignment_id) then 19 else 18 end)';
begin
 select pg_get_functiondef('public.complete_adle_base_word_family_pilot_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)'::regprocedure) into body;
 if strpos(body,old)=0 then raise exception 'BASE_WORD_ITEM_COUNT_GUARD_DRIFT';end if;
 body:=replace(body,old,'(18 + (select count(*) from public.adle_review_sessions where daily_assignment_id=p_assignment_id))');
 execute body;
end $$;
commit;
