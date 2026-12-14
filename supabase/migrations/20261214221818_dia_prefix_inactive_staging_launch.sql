begin;
-- A scoped staging publish job can publish reviewed words without activation.
do $repair$
declare body text; old_sql text; new_sql text;
begin
 select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure) into body;
 old_sql := $old$where micro_skill_key=p_micro_skill_key and row_status='active' and production_enabled=true for update;$old$;
 new_sql := $new$where micro_skill_key=p_micro_skill_key and row_status='active'
      and (production_enabled=true or (p_micro_skill_key='D4_MOR_PREFIXES_DIA'
        and current_setting('app.dia_prefix_staging_publish',true)=p_micro_skill_key||':'||p_expected_profile::text)) for update;$new$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_LAUNCH_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,new_sql);

 select pg_get_functiondef('public.launch_dictionary_prefix_publish_job(uuid,uuid,uuid,text,text,uuid[],uuid,text,text,jsonb)'::regprocedure) into body;
 old_sql := $old$ result:=public.launch_teaching_dictionary_lesson_v2($old$;
 new_sql := $new$ if p_environment='staging' and p_skill='D4_MOR_PREFIXES_DIA' then
   perform set_config('app.dia_prefix_staging_publish',p_skill||':'||p_expected_profile::text,true);
 end if;
 result:=public.launch_teaching_dictionary_lesson_v2($new$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_JOB_SOURCE_CHANGED'; end if;
 body := replace(body,old_sql,new_sql);
 body := replace(body,' update public.teaching_dictionary_prefix_publish_jobs set launch_id=result',
  $restore$ perform set_config('app.dia_prefix_staging_publish','',true);
 update public.teaching_dictionary_prefix_publish_jobs set launch_id=result$restore$);
 execute body;
end $repair$;
commit;
