begin;

create table public.adle_parent_session_requests (
  id uuid primary key,
  parent_user_id uuid not null references auth.users(id),
  child_id uuid not null references public.children(id),
  assignment_id uuid not null unique,
  assignment_date date not null,
  session_number integer not null check(session_number>0),
  created_at timestamptz not null default clock_timestamp(),
  unique(child_id,assignment_date,session_number)
);
alter table public.adle_parent_session_requests enable row level security;
revoke all on public.adle_parent_session_requests from public,anon,authenticated;
grant select on public.adle_parent_session_requests to authenticated;
grant select,insert on public.adle_parent_session_requests to service_role;
create policy parent_reads_own_adle_session_requests on public.adle_parent_session_requests
for select to authenticated using(parent_user_id=(select auth.uid()));

alter table public.daily_assignments add column parent_session_request_id uuid unique references public.adle_parent_session_requests(id),
  add column session_number integer not null default 1 check(session_number>0);
alter table public.daily_assignments drop constraint daily_assignments_child_id_assignment_date_title_key;
alter table public.daily_assignments add constraint daily_assignments_child_day_title_session_key unique(child_id,assignment_date,title,session_number);
drop index public.daily_assignments_one_recognized_adle_session_per_child_day_idx;
create unique index daily_assignments_one_recognized_adle_session_per_child_slot_idx
on public.daily_assignments(child_id,assignment_date,session_number)
where (title='ADLE Daily Plan' and assignment_generation_source='adle_composer_v1')
   or (title='ADLE Base-word Family Pilot' and assignment_generation_source='adle_base_word_family_pilot_v1');
alter table public.adle_today_session_orchestrations add column session_number integer not null default 1 check(session_number>0);
alter table public.adle_today_session_orchestrations drop constraint adle_today_session_orchestrations_child_id_assignment_date_key;
alter table public.adle_today_session_orchestrations add constraint adle_today_session_child_day_slot_key unique(child_id,assignment_date,session_number);
-- A parent-requested lesson-only session freezes an empty Review cohort.
alter table public.adle_review_workloads_r6 drop constraint adle_review_workloads_r6_due_count_at_start_check;
alter table public.adle_review_workloads_r6 add constraint adle_review_workloads_r6_due_count_at_start_check check(due_count_at_start>=0);

create function public.claim_parent_adle_session(p_request_id uuid,p_parent_user_id uuid,p_child_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.adle_parent_session_requests%rowtype; day date:=(clock_timestamp() at time zone 'Europe/London')::date; slot integer;
begin
  if p_request_id is null or not exists(select 1 from public.children c where c.id=p_child_id and c.parent_user_id=p_parent_user_id and not c.is_archived) then raise exception 'ADLE_PARENT_SESSION_NOT_AUTHORISED';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':parent-adle-generation',0));
  select * into r from public.adle_parent_session_requests where id=p_request_id;
  if found then
    if r.child_id<>p_child_id or r.parent_user_id<>p_parent_user_id then raise exception 'ADLE_PARENT_REQUEST_SCOPE_MISMATCH';end if;
  else
    select greatest(coalesce((select max(session_number) from public.daily_assignments where child_id=p_child_id and assignment_date=day),0),
      coalesce((select max(session_number) from public.adle_parent_session_requests where child_id=p_child_id and assignment_date=day),0))+1 into slot;
    insert into public.adle_parent_session_requests(id,parent_user_id,child_id,assignment_id,assignment_date,session_number)
    values(p_request_id,p_parent_user_id,p_child_id,gen_random_uuid(),day,slot) returning * into r;
  end if;
  return jsonb_build_object('requestId',r.id,'assignmentId',r.assignment_id,'assignmentDate',r.assignment_date,'sessionNumber',r.session_number);
end $$;
revoke all on function public.claim_parent_adle_session(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_parent_adle_session(uuid,uuid,uuid) to service_role;

-- Only the service-only persistence wrapper establishes this transaction scope.
create function public.bind_parent_adle_session_slot() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.adle_parent_session_requests%rowtype;
begin
  if tg_table_name='daily_assignments' then
    if tg_op='UPDATE' then
      if old.parent_session_request_id is distinct from new.parent_session_request_id or old.session_number<>new.session_number or (old.parent_session_request_id is not null and (old.parent_user_id<>new.parent_user_id or old.child_id<>new.child_id or old.assignment_date<>new.assignment_date)) then raise exception 'ADLE_PARENT_SESSION_IDENTITY_IMMUTABLE';end if;
      return new;
    end if;
    select * into r from public.adle_parent_session_requests where assignment_id=new.id;
    if found then
      if r.id::text is distinct from current_setting('adle.parent_session_request',true) or r.child_id<>new.child_id or r.parent_user_id<>new.parent_user_id or r.assignment_date<>new.assignment_date then raise exception 'ADLE_PARENT_SLOT_SCOPE_INVALID';end if;
      new.parent_session_request_id:=r.id;new.session_number:=r.session_number;
    elsif new.parent_session_request_id is not null or new.session_number<>1 then raise exception 'ADLE_PARENT_SLOT_NOT_CLAIMED';end if;
  else
    select q.* into r from public.adle_parent_session_requests q join public.daily_assignments d on d.parent_session_request_id=q.id where d.id=new.daily_assignment_id;
    if found then new.session_number:=r.session_number;end if;
  end if;
  return new;
end $$;
create trigger bind_parent_adle_header_slot before insert or update on public.daily_assignments for each row execute function public.bind_parent_adle_session_slot();
create trigger bind_parent_adle_orchestration_slot before insert on public.adle_today_session_orchestrations for each row execute function public.bind_parent_adle_session_slot();
revoke all on function public.bind_parent_adle_session_slot() from public,anon,authenticated;

create table public.adle_session_transition_history (
  id bigint generated always as identity primary key,
  daily_assignment_id uuid not null references public.daily_assignments(id),
  child_id uuid not null references public.children(id),parent_user_id uuid not null references auth.users(id),
  previous_stage text,next_stage text not null,blocker_code text,previous_blocker_code text,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.adle_session_transition_history enable row level security;
revoke all on public.adle_session_transition_history from public,anon,authenticated;
grant select on public.adle_session_transition_history to authenticated,service_role;
create policy parent_reads_own_adle_transition_history on public.adle_session_transition_history for select to authenticated using(parent_user_id=(select auth.uid()));
create function public.record_adle_session_transition() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='INSERT' then
    insert into public.adle_session_transition_history(daily_assignment_id,child_id,parent_user_id,next_stage,blocker_code) values(new.daily_assignment_id,new.child_id,new.parent_user_id,new.major_stage,new.blocker_code);
  elsif old.major_stage is distinct from new.major_stage or old.blocker_code is distinct from new.blocker_code then
    insert into public.adle_session_transition_history(daily_assignment_id,child_id,parent_user_id,previous_stage,next_stage,blocker_code,previous_blocker_code) values(new.daily_assignment_id,new.child_id,new.parent_user_id,old.major_stage,new.major_stage,new.blocker_code,old.blocker_code);
  end if;return new;
end $$;
create trigger record_adle_session_transition after insert or update on public.adle_today_session_orchestrations for each row execute function public.record_adle_session_transition();
revoke all on function public.record_adle_session_transition() from public,anon,authenticated;

create function public.parent_adle_request_is_scoped(p_parent uuid,p_child uuid,p_day date,p_assignment uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.adle_parent_session_requests r where r.id::text=current_setting('adle.parent_session_request',true)
   and r.parent_user_id=p_parent and r.child_id=p_child and r.assignment_date=p_day and r.assignment_id=p_assignment);
$$;
revoke all on function public.parent_adle_request_is_scoped(uuid,uuid,date,uuid) from public,anon,authenticated;
grant execute on function public.parent_adle_request_is_scoped(uuid,uuid,date,uuid) to service_role;

-- Preserve the canonical snapshot, authority, schedule, prompt and cohort checks.
-- Only a claimed, service-authorised parent request bypasses the old single-slot
-- lookup. Default callers retain the original one-session behaviour.
do $$
declare name text; body text; before_body text; start_at integer; end_at integer;
  scope text := 'public.parent_adle_request_is_scoped(p_parent_user_id,p_child_id,p_plan_date,p_assignment_id)';
  reserved text := ' and (not public.parent_adle_request_is_scoped(p_parent_user_id,p_child_id,p_plan_date,p_assignment_id) or not exists(select 1 from public.adle_review_word_encounters reserved join public.adle_review_sessions open_session on open_session.id=reserved.review_session_id where reserved.schedule_word_id=word.id and open_session.completed_at is null and open_session.daily_assignment_id<>p_assignment_id)) ';
begin
  foreach name in array array['persist_adle_review_assignment_r6','persist_adle_review_assignment_c2b6'] loop
    select pg_get_functiondef(to_regprocedure('public.'||name||'(uuid,uuid,date,uuid,uuid,uuid,jsonb)')) into body;
    if name='persist_adle_review_assignment_r6' then
      start_at:=strpos(body,'  select count(*) into v_existing_count');
      end_at:=strpos(body,'  select * into v_policy');
    else
      start_at:=strpos(body,'  select * into v_existing from public.adle_review_sessions');
      end_at:=strpos(body,'  select session_cap into v_cap');
    end if;
    if start_at=0 or end_at<=start_at then raise exception 'ADLE_PARENT_PERSISTENCE_GUARD_DRIFT:%',name;end if;
    body:=left(body,start_at-1)||'  if not '||scope||' then'||chr(10)||substring(body from start_at for end_at-start_at)||'  end if;'||chr(10)||substring(body from end_at);
    before_body:=body;
    body:=regexp_replace(body,'where word.child_id\s*=\s*p_child_id','where word.child_id=p_child_id'||reserved);
    if body=before_body then raise exception 'ADLE_PARENT_DUE_GUARD_DRIFT:%',name;end if;
    execute body;
  end loop;
  select pg_get_functiondef('public.persist_adle_review_workload_r6(uuid,jsonb)'::regprocedure) into body;
  before_body:=body;
  body:=replace(body,'where w.child_id=v_assignment.child_id and w.row_status=''active''',
    'where w.child_id=v_assignment.child_id and w.row_status=''active'' and (not public.parent_adle_request_is_scoped(v_assignment.parent_user_id,v_assignment.child_id,v_assignment.assignment_date,p_assignment_id) or not exists(select 1 from public.adle_review_word_encounters reserved join public.adle_review_sessions open_session on open_session.id=reserved.review_session_id where reserved.schedule_word_id=w.id and open_session.completed_at is null and open_session.daily_assignment_id<>p_assignment_id))');
  if body=before_body then raise exception 'ADLE_PARENT_WORKLOAD_GUARD_DRIFT';end if;
  execute body;
  foreach name in array array['retry_adle_specialist_generation_r6','block_adle_specialist_generation_r6'] loop
    select pg_get_functiondef(to_regprocedure('public.'||name||case when name like 'retry%' then '(uuid)' else '(uuid,text)' end)) into body;
    before_body:=body;
    body:=replace(body,'v_orchestration.review_generation_status = ''completed''','(v_orchestration.review_generation_status = ''completed'' or (v_orchestration.review_generation_status = ''not_required'' and exists(select 1 from public.daily_assignments where id=p_daily_assignment_id and parent_session_request_id is not null)))');
    body:=replace(body,'and review_generation_status = ''completed''','and (review_generation_status = ''completed'' or (review_generation_status = ''not_required'' and exists(select 1 from public.daily_assignments where id=p_daily_assignment_id and parent_session_request_id is not null)))');
    if body=before_body then raise exception 'ADLE_PARENT_RETRY_GUARD_DRIFT:%',name;end if;
    execute body;
  end loop;
end $$;

create function public.persist_parent_adle_review_session(p_request_id uuid,p_parent_user_id uuid,p_child_id uuid,p_plan_date date,
 p_assignment_id uuid,p_review_item_id uuid,p_review_session_id uuid,p_snapshot jsonb,p_workload jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.adle_parent_session_requests%rowtype; result jsonb; existing_session uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':parent-adle-generation',0));
 select * into r from public.adle_parent_session_requests where id=p_request_id for update;
 if not found or r.parent_user_id<>p_parent_user_id or r.child_id<>p_child_id or r.assignment_date<>p_plan_date or r.assignment_id<>p_assignment_id
 or not exists(select 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not is_archived) then raise exception 'ADLE_PARENT_REQUEST_SCOPE_MISMATCH';end if;
 select id into existing_session from public.adle_review_sessions where daily_assignment_id=p_assignment_id;
 if found then return jsonb_build_object('outcome','reused_incomplete','assignmentId',p_assignment_id,'reviewSessionId',existing_session);end if;
 perform set_config('adle.parent_session_request',r.id::text,true);
 if exists(select 1 from jsonb_array_elements(p_snapshot->'targets') target where target#>>'{schedule,wordScheduleVersion}'='adle_review_per_word_schedule_v2') then
  result:=public.persist_adle_review_assignment_c2b6(p_parent_user_id,p_child_id,p_plan_date,p_assignment_id,p_review_item_id,p_review_session_id,p_snapshot,p_workload);
 else
  result:=public.persist_adle_review_assignment_r6(p_parent_user_id,p_child_id,p_plan_date,p_assignment_id,p_review_item_id,p_review_session_id,p_snapshot,p_workload);
 end if;
 if (result->>'assignmentId')::uuid is distinct from r.assignment_id then raise exception 'ADLE_PARENT_REQUEST_REUSED_OTHER_SESSION';end if;
 return result;
end $$;
revoke all on function public.persist_parent_adle_review_session(uuid,uuid,uuid,date,uuid,uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.persist_parent_adle_review_session(uuid,uuid,uuid,date,uuid,uuid,uuid,jsonb,jsonb) to service_role;

create function public.create_parent_adle_lesson_session(p_request_id uuid,p_parent_user_id uuid,p_child_id uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.adle_parent_session_requests%rowtype; cap integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':parent-adle-generation',0));
 select * into r from public.adle_parent_session_requests where id=p_request_id for update;
 if not found or r.parent_user_id<>p_parent_user_id or r.child_id<>p_child_id
 or not exists(select 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not is_archived) then raise exception 'ADLE_PARENT_REQUEST_SCOPE_MISMATCH';end if;
 if exists(select 1 from public.daily_assignments where id=r.assignment_id and parent_user_id=p_parent_user_id and child_id=p_child_id) then return r.assignment_id;end if;
 if not exists(select 1 from public.adle_review_r6_child_rollouts where child_id=p_child_id and rollout_state='active') then raise exception 'review_r6_scope_inactive';end if;
 -- Fail closed if an unreserved scheduled Review became due after the read.
 if exists(select 1 from public.adle_review_schedule_words w where w.child_id=p_child_id and w.row_status='active'
   and case when w.membership_status in ('scheduled','next_day_recovery') then w.word_next_due_on when w.membership_status='catch_up' then w.next_retest_due_on when w.membership_status='awaiting_pre_retirement_check' then w.pre_retirement_check_due_on else null end <=r.assignment_date
   and not exists(select 1 from public.adle_review_word_encounters e join public.adle_review_sessions s on s.id=e.review_session_id where e.schedule_word_id=w.id and s.completed_at is null)) then raise exception 'ADLE_PARENT_DUE_COHORT_CHANGED';end if;
 select least(10,session_cap) into cap from public.adle_review_policy_versions where schedule_policy_version='review_policy_v1_2026-07-04';
 if cap is null then raise exception 'active_review_policy_missing_or_ambiguous';end if;
 perform set_config('adle.parent_session_request',r.id::text,true);
 insert into public.daily_assignments(id,child_id,parent_user_id,assignment_date,title,status,target_words,review_words,assignment_generation_source)
 values(r.assignment_id,r.child_id,r.parent_user_id,r.assignment_date,'ADLE Daily Plan','pending','{}','{}','adle_composer_v1');
 insert into public.adle_today_session_orchestrations(daily_assignment_id,child_id,parent_user_id,assignment_date,major_stage,review_generation_status,specialist_generation_status)
 values(r.assignment_id,r.child_id,r.parent_user_id,r.assignment_date,'specialist_generation','not_required','generating');
 insert into public.adle_review_workloads_r6(daily_assignment_id,child_id,assignment_date,due_schedule_word_ids,due_count_at_start,session_cap_at_start,lesson_allowed_at_start,authority_version)
 values(r.assignment_id,r.child_id,r.assignment_date,'{}',0,cap,true,'adle_r6_mixed_per_word_due_v1');
 return r.assignment_id;
end $$;
revoke all on function public.create_parent_adle_lesson_session(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_parent_adle_lesson_session(uuid,uuid,uuid) to service_role;

-- Serialise lesson reservations as well as request allocation. Existing lesson
-- source/reward identities remain valid because a child receives each skill at
-- most once per day, and an unfinished lesson keeps its skill reserved.
create function public.guard_parent_adle_lesson_reservation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; skill text:=new.metadata->>'microSkillKey';
begin
 select * into h from public.daily_assignments where id=new.daily_assignment_id;
 if h.parent_session_request_id is null or nullif(skill,'') is null then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended(h.child_id::text||':parent-adle-generation',0));
 if exists(select 1 from public.assignment_items i join public.daily_assignments other on other.id=i.daily_assignment_id
   where other.child_id=h.child_id and other.id<>h.id and (other.status<>'completed' or other.assignment_date=h.assignment_date)
   and i.metadata->>'microSkillKey'=skill) then raise exception 'ADLE_LESSON_ALREADY_RESERVED';end if;
 return new;
end $$;
create trigger guard_parent_adle_lesson_reservation before insert on public.assignment_items for each row execute function public.guard_parent_adle_lesson_reservation();
revoke all on function public.guard_parent_adle_lesson_reservation() from public,anon,authenticated;

create function public.guard_parent_adle_prompt_reservation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;
begin
 select * into h from public.daily_assignments where id=new.daily_assignment_id;
 if h.parent_session_request_id is null then return new;end if;
 perform pg_advisory_xact_lock(hashtextextended(h.child_id::text||':parent-adle-generation',0));
 if exists(select 1 from public.adle_review_sessions other join public.daily_assignments a on a.id=other.daily_assignment_id
   cross join lateral jsonb_array_elements(a.compiled_review_snapshot->'promptCandidates') old_prompt
   cross join lateral jsonb_array_elements(h.compiled_review_snapshot->'promptCandidates') new_prompt
   where other.child_id=h.child_id and other.completed_at is null and other.daily_assignment_id<>h.id
     and new_prompt->>'challengeType'<>'reflection' and old_prompt->>'stablePromptKey'=new_prompt->>'stablePromptKey')
 then raise exception 'ADLE_PROMPT_ALREADY_RESERVED';end if;
 return new;
end $$;
create trigger guard_parent_adle_prompt_reservation before insert on public.adle_review_sessions for each row execute function public.guard_parent_adle_prompt_reservation();
revoke all on function public.guard_parent_adle_prompt_reservation() from public,anon,authenticated;
commit;
