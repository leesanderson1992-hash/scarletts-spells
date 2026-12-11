-- Freeze the exact owner-approved selection before any bounded launch.
create table public.teaching_dictionary_suffix_publication_plans (
 id uuid primary key default gen_random_uuid(),
 environment_key text not null check(environment_key in ('staging','production')),
 micro_skill_key text not null,
 created_by uuid not null references auth.users(id),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 origin_profile_id uuid not null,
 origin_profile_hash text not null,
 current_profile_id uuid not null,
 current_profile_hash text not null,
 completed_launch_ids uuid[] not null default '{}',
 version_ids uuid[] not null check(cardinality(version_ids)>0),
 next_index integer not null default 0 check(next_index>=0),
 batch_fingerprint text check(batch_fingerprint ~ '^[a-f0-9]{64}$'),
 revision integer not null default 0,
 status text not null default 'active' check(status in ('active','completed','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(next_index<=cardinality(version_ids)),
 unique(environment_key,micro_skill_key,created_by,fingerprint)
);
create unique index teaching_dictionary_suffix_one_active_plan
 on public.teaching_dictionary_suffix_publication_plans(environment_key,micro_skill_key,created_by) where status='active';
alter table public.teaching_dictionary_suffix_publication_plans enable row level security;
revoke all on public.teaching_dictionary_suffix_publication_plans from public,anon,authenticated;
grant select,insert,update on public.teaching_dictionary_suffix_publication_plans to service_role;


create function public.read_teaching_dictionary_suffix_plan_origin(p_plan uuid,p_actor uuid,p_environment text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare plan public.teaching_dictionary_suffix_publication_plans%rowtype; receipt public.teaching_dictionary_lesson_launches%rowtype;
 head public.canonical_teaching_dictionary_suffix_profiles%rowtype; expected uuid; launch uuid;
begin
 select * into plan from public.teaching_dictionary_suffix_publication_plans where id=p_plan;
 if plan.id is null or plan.status<>'active' or plan.created_by is distinct from p_actor or plan.environment_key is distinct from p_environment
 then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
 expected:=plan.origin_profile_id;
 foreach launch in array plan.completed_launch_ids loop
   select * into receipt from public.teaching_dictionary_lesson_launches where id=launch;
   if receipt.id is null or receipt.previous_profile_id is distinct from expected
     or receipt.micro_skill_key is distinct from plan.micro_skill_key or receipt.route_id<>'dynamic_affix_word_lab'
     or receipt.published_by is distinct from p_actor
     or exists(select 1 from public.teaching_dictionary_lesson_launch_rollbacks where launch_id=launch)
   then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
   expected:=receipt.published_profile_id;
 end loop;
 -- A committed current batch can precede its lost verification acknowledgement.
 select * into receipt from public.teaching_dictionary_lesson_launches
   where preflight_fingerprint=plan.batch_fingerprint and micro_skill_key=plan.micro_skill_key
     and route_id='dynamic_affix_word_lab' and published_by=p_actor order by published_at desc limit 1;
 if receipt.id is not null and not receipt.id=any(plan.completed_launch_ids) then
   if receipt.previous_profile_id is distinct from expected or exists(select 1 from public.teaching_dictionary_lesson_launch_rollbacks where launch_id=receipt.id)
   then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
   expected:=receipt.published_profile_id;
 end if;
 select * into head from public.canonical_teaching_dictionary_suffix_profiles where micro_skill_key=plan.micro_skill_key and row_status='active';
 if head.id is distinct from expected or head.id is distinct from plan.current_profile_id or head.source_row_hash is distinct from plan.current_profile_hash or (cardinality(plan.completed_launch_ids)=0 and receipt.id is null and head.source_row_hash is distinct from plan.origin_profile_hash)
 then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
 return jsonb_build_object('profileId',plan.origin_profile_id,'sourceRowHash',plan.origin_profile_hash);
end $$;
revoke all on function public.read_teaching_dictionary_suffix_plan_origin(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.read_teaching_dictionary_suffix_plan_origin(uuid,uuid,text) to service_role;

-- Serialise cancellation and launch: a stale tab can never launch a cancelled plan.
create function public.launch_teaching_dictionary_suffix_plan_batch(
 p_plan uuid,p_environment text,p_canonical boolean,p_micro_skill_key text,p_versions uuid[],
 p_expected_profile uuid,p_expected_profile_hash text,p_preflight_fingerprint text,p_actor uuid,p_compiler_witnesses jsonb
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare plan public.teaching_dictionary_suffix_publication_plans%rowtype; origin jsonb; result uuid;
begin
 select * into plan from public.teaching_dictionary_suffix_publication_plans where id=p_plan for update;
 if plan.id is null or plan.status<>'active' or plan.created_by is distinct from p_actor
   or plan.environment_key is distinct from p_environment or plan.micro_skill_key is distinct from p_micro_skill_key
   or plan.batch_fingerprint is distinct from p_preflight_fingerprint
   or p_versions is distinct from plan.version_ids[plan.next_index+1:least(plan.next_index+20,cardinality(plan.version_ids))]
 then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
 origin:=public.read_teaching_dictionary_suffix_plan_origin(p_plan,p_actor,p_environment);
 perform set_config('app.teaching_dictionary_suffix_plan_origin',origin::text,true);
 if p_canonical then
   result:=public.launch_teaching_dictionary_canonical_suffix_v1(p_micro_skill_key,p_versions,p_expected_profile,
     p_expected_profile_hash,p_preflight_fingerprint,p_actor,p_compiler_witnesses,p_environment);
 else
 result:=public.launch_teaching_dictionary_lesson_v2('dynamic_affix_word_lab',p_micro_skill_key,p_versions,p_expected_profile,
   p_expected_profile_hash,p_preflight_fingerprint,p_actor,p_compiler_witnesses);
 end if;
 update public.teaching_dictionary_suffix_publication_plans set
   current_profile_id=head.id,current_profile_hash=head.source_row_hash
   from public.canonical_teaching_dictionary_suffix_profiles head
   join public.teaching_dictionary_lesson_launches receipt on receipt.published_profile_id=head.id
   where teaching_dictionary_suffix_publication_plans.id=p_plan and receipt.id=result;
 perform set_config('app.teaching_dictionary_suffix_plan_origin','',true);
 return result;
end $$;
create function public.cancel_teaching_dictionary_suffix_plan(p_plan uuid,p_actor uuid,p_environment text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare plan public.teaching_dictionary_suffix_publication_plans%rowtype;
begin
 select * into plan from public.teaching_dictionary_suffix_publication_plans where id=p_plan for update;
 if plan.id is null or plan.created_by is distinct from p_actor or plan.environment_key is distinct from p_environment
 then raise exception 'TEACHING_SUFFIX_PUBLICATION_PLAN_CHANGED'; end if;
 if plan.status<>'active' then return; end if;
 if exists(select 1 from public.teaching_dictionary_lesson_launches receipt
   where receipt.preflight_fingerprint=plan.batch_fingerprint and receipt.published_by=p_actor
     and receipt.micro_skill_key=plan.micro_skill_key and receipt.route_id='dynamic_affix_word_lab'
     and not exists(select 1 from public.teaching_dictionary_publish_jobs job where job.id=receipt.id and job.status='completed')
 ) then raise exception 'TEACHING_SUFFIX_BATCH_VERIFICATION_REQUIRED'; end if;
 update public.teaching_dictionary_suffix_publication_plans set status='cancelled',revision=revision+1,updated_at=now() where id=p_plan;
end $$;
revoke all on function public.launch_teaching_dictionary_suffix_plan_batch(uuid,text,boolean,text,uuid[],uuid,text,text,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.cancel_teaching_dictionary_suffix_plan(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.launch_teaching_dictionary_suffix_plan_batch(uuid,text,boolean,text,uuid[],uuid,text,text,uuid,jsonb) to service_role;
grant execute on function public.cancel_teaching_dictionary_suffix_plan(uuid,uuid,text) to service_role;

notify pgrst, 'reload schema';

-- The origin exception exists only inside the locked, validated plan wrapper.
do $patch$ declare original text; patched text; begin
 select pg_get_functiondef('public.publish_teaching_dictionary_suffix_reviewed_content(uuid,uuid)'::regprocedure) into original;
 patched:=replace(original,
 $$and v_member->>'expectedProfileId' is distinct from current_setting('app.adle_lesson_root_id',true) then$$,
 $$and v_member->>'expectedProfileId' is distinct from current_setting('app.adle_lesson_root_id',true)
    and v_member->>'expectedProfileId' is distinct from (nullif(current_setting('app.teaching_dictionary_suffix_plan_origin',true),'')::jsonb->>'profileId') then$$);
 patched:=replace(patched,
 $$and v_member->>'expectedSourceRowHash' is distinct from current_setting('app.adle_lesson_root_hash',true) then$$,
 $$and v_member->>'expectedSourceRowHash' is distinct from current_setting('app.adle_lesson_root_hash',true)
    and v_member->>'expectedSourceRowHash' is distinct from (nullif(current_setting('app.teaching_dictionary_suffix_plan_origin',true),'')::jsonb->>'sourceRowHash') then$$);
 if patched=original then raise exception 'Suffix origin guard patch did not match'; end if;
 execute patched;
end $patch$;
