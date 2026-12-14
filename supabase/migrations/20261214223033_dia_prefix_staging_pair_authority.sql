begin;
-- Preserve the shared pair lock and deassignment veto. Admit dia only in staging.
do $repair$
declare body text; old_sql text; new_sql text;
begin
 select pg_get_functiondef('public.persist_adle_dynamic_prefix_daily_plan_v3_current_pair(text,uuid,uuid,date,jsonb,jsonb,jsonb,jsonb)'::regprocedure) into body;
 old_sql := $old$or v_micro is null or v_micro not in (
      'D4_MOR_PREFIXES_UN','D4_MOR_PREFIXES_DIS_MIS',
      'D4_MOR_PREFIXES_IN_IM_IL_IR','D4_MOR_PREFIXES_RE_PRE',
      'D4_MOR_PREFIXES_SUB_INTER_SUPER')$old$;
 new_sql := $new$or v_micro is null or (v_micro not in (
      'D4_MOR_PREFIXES_UN','D4_MOR_PREFIXES_DIS_MIS',
      'D4_MOR_PREFIXES_IN_IM_IL_IR','D4_MOR_PREFIXES_RE_PRE',
      'D4_MOR_PREFIXES_SUB_INTER_SUPER')
      and not (p_environment_key='staging' and v_micro='D4_MOR_PREFIXES_DIA'))$new$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_PAIR_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,new_sql);
end $repair$;
commit;
