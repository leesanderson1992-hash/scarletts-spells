begin;
-- Owner authorised Production release on 14 December 2026.
-- Publication remains separate from activation, with existing editorial/lease guards.
alter table public.teaching_dictionary_prefix_publish_jobs drop constraint teaching_dictionary_prefix_publish_jobs_micro_skill_key_check;
alter table public.teaching_dictionary_prefix_publish_jobs add constraint teaching_dictionary_prefix_publish_jobs_micro_skill_key_check check (micro_skill_key in (
 'D4_MOR_PREFIXES_UN','D4_MOR_PREFIXES_DIS_MIS','D4_MOR_PREFIXES_IN_IM_IL_IR',
 'D4_MOR_PREFIXES_RE_PRE','D4_MOR_PREFIXES_SUB_INTER_SUPER','D4_MOR_PREFIXES_DIA'));
do $repair$
declare body text; old_sql text;
begin
 select pg_get_functiondef('public.launch_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,uuid[],uuid,text,text,jsonb)'::regprocedure) into body;
 old_sql := $old$if p_environment='staging' and p_skill='D4_MOR_PREFIXES_DIA' then$old$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_APPROVED_LAUNCH_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,$new$if p_environment in ('staging','production') and p_skill='D4_MOR_PREFIXES_DIA' then$new$);
 select pg_get_functiondef('public.persist_adle_dynamic_prefix_daily_plan_v3_current_pair(text,uuid,uuid,date,jsonb,jsonb,jsonb,jsonb)'::regprocedure) into body;
 old_sql := $old$p_environment_key='staging' and v_micro='D4_MOR_PREFIXES_DIA'$old$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_APPROVED_PAIR_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,$new$p_environment_key in ('staging','production') and v_micro='D4_MOR_PREFIXES_DIA'$new$);
end $repair$;
commit;
