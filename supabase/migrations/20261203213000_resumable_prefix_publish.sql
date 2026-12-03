begin;
create table public.teaching_dictionary_prefix_publish_jobs (
 id uuid primary key default gen_random_uuid(), environment_key text not null check(environment_key in ('staging','production')),
 micro_skill_key text not null check(micro_skill_key in ('D4_MOR_PREFIXES_UN','D4_MOR_PREFIXES_DIS_MIS','D4_MOR_PREFIXES_IN_IM_IL_IR','D4_MOR_PREFIXES_RE_PRE','D4_MOR_PREFIXES_SUB_INTER_SUPER')),
 created_by uuid not null references auth.users(id), request_id uuid not null,
 word_ids uuid[] not null check(cardinality(word_ids) between 1 and 30),
 draft_ids uuid[] not null check(cardinality(draft_ids) = cardinality(word_ids)),
 checked_count integer not null default 0, assigned_count integer not null default 0,
 phase text not null default 'checking' check(phase in ('checking','assigning','publishing','verifying','completed','blocked')),
 launch_id uuid references public.teaching_dictionary_lesson_launches(id),
 lease_token uuid, lease_until timestamptz, error text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(environment_key,created_by,request_id)
);
alter table public.teaching_dictionary_prefix_publish_jobs enable row level security;
revoke all on public.teaching_dictionary_prefix_publish_jobs from public,anon,authenticated;
grant select,insert,update on public.teaching_dictionary_prefix_publish_jobs to service_role;
create index prefix_publish_jobs_by_owner on public.teaching_dictionary_prefix_publish_jobs(environment_key,created_by,micro_skill_key,created_at desc);

-- Claim a short processing request. The final launch locks the same row and
-- commits its receipt with the release, so a lost HTTP response cannot relaunch it.
create function public.claim_dictionary_prefix_publish_job(p_job uuid,p_actor uuid,p_environment text,p_skill text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare j public.teaching_dictionary_prefix_publish_jobs%rowtype; token uuid;
begin
 select * into j from public.teaching_dictionary_prefix_publish_jobs where id=p_job and created_by=p_actor
 and environment_key=p_environment and micro_skill_key=p_skill for update;
 if j.id is null then raise exception 'PREFIX_JOB_NOT_FOUND'; end if;
 if j.phase in ('completed','blocked') or j.lease_until>clock_timestamp() then return null; end if;
 token:=gen_random_uuid();
 update public.teaching_dictionary_prefix_publish_jobs set lease_token=token,lease_until=clock_timestamp()+interval '5 minutes',error=null,updated_at=clock_timestamp() where id=j.id;
 return token;
end $$;
-- Stage the immutable draft and save its job reference in the same transaction.
-- A lost preparation reply must not leave the next retry using an obsolete token.
create function public.stage_dictionary_prefix_publish_job(p_job uuid,p_token uuid,p_actor uuid,p_environment text,p_skill text,
 p_payload jsonb,p_normalised_word text,p_dialect_code text,p_source_reference text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare j public.teaching_dictionary_prefix_publish_jobs%rowtype; d uuid; prior jsonb; result uuid[];
begin
 select * into j from public.teaching_dictionary_prefix_publish_jobs where id=p_job and created_by=p_actor
 and environment_key=p_environment and micro_skill_key=p_skill for update;
 if j.id is null or j.lease_token is distinct from p_token or j.phase<>'checking'
 or j.checked_count>=cardinality(j.word_ids) then raise exception 'PREFIX_JOB_STALE'; end if;
 select id,payload into d,prior from public.teaching_dictionary_manager_drafts
 where canonical_word_id=j.word_ids[j.checked_count+1] order by created_at desc,id desc limit 1;
 if prior is distinct from p_payload then
  insert into public.teaching_dictionary_manager_drafts(canonical_word_id,normalised_word,dialect_code,payload,source_kind,source_reference,created_by)
  values(j.word_ids[j.checked_count+1],p_normalised_word,p_dialect_code,p_payload,'manual',p_source_reference,p_actor) returning id into d;
 end if;
 perform public.stage_teaching_dictionary_route_draft(d,p_actor);
 result:=j.draft_ids;result[j.checked_count+1]:=d;
 update public.teaching_dictionary_prefix_publish_jobs set draft_ids=result,updated_at=clock_timestamp() where id=j.id;
 return d;
end $$;
revoke all on function public.stage_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.stage_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,jsonb,text,text,text) to service_role;

create function public.launch_dictionary_prefix_publish_job(p_job uuid,p_token uuid,p_actor uuid,p_environment text,p_skill text,
 p_versions uuid[],p_expected_profile uuid,p_expected_profile_hash text,p_preflight_fingerprint text,p_compiler_witnesses jsonb)
returns uuid language plpgsql security definer set search_path=public,pg_temp set jit=off as $$
declare j public.teaching_dictionary_prefix_publish_jobs%rowtype; result uuid;
begin
 select * into j from public.teaching_dictionary_prefix_publish_jobs where id=p_job and created_by=p_actor and environment_key=p_environment and micro_skill_key=p_skill for update;
 if j.id is null or j.lease_token is distinct from p_token or j.phase<>'publishing'
 or j.checked_count<>cardinality(j.draft_ids) or j.assigned_count<>cardinality(j.draft_ids) then raise exception 'PREFIX_JOB_STALE'; end if;
 if cardinality(p_versions)<>cardinality(j.draft_ids) or
 (select count(*) from public.teaching_dictionary_route_content_versions where id=any(p_versions) and draft_id=any(j.draft_ids)
 and route_id='dynamic_prefix_word_lab' and micro_skill_key=p_skill)<>cardinality(j.draft_ids) then raise exception 'PREFIX_JOB_VERSIONS_CHANGED'; end if;
 result:=public.launch_teaching_dictionary_lesson_v2('dynamic_prefix_word_lab',p_skill,p_versions,p_expected_profile,p_expected_profile_hash,p_preflight_fingerprint,p_actor,p_compiler_witnesses);
 update public.teaching_dictionary_prefix_publish_jobs set launch_id=result,phase='verifying',lease_token=null,lease_until=null,updated_at=clock_timestamp() where id=j.id;
 return result;
end $$;
revoke all on function public.claim_dictionary_prefix_publish_job(uuid,uuid,text,text),public.launch_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,uuid[],uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.claim_dictionary_prefix_publish_job(uuid,uuid,text,text),public.launch_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,uuid[],uuid,text,text,jsonb) to service_role;
-- One release at a time per lesson, including across admins and tabs.
create unique index prefix_publish_one_running on public.teaching_dictionary_prefix_publish_jobs(environment_key,micro_skill_key)
 where phase not in ('completed','blocked');
notify pgrst,'reload schema';
commit;
