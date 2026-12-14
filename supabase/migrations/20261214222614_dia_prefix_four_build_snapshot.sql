begin;
-- Nineteen bindings belong only to the reviewed four-BUILD dia recipe.
do $repair$
declare body text; old_sql text; new_sql text;
begin
 select pg_get_functiondef('public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(jsonb)'::regprocedure) into body;
 old_sql := 'or v_count not in (16,18,20)';
 new_sql := $new$or (v_count not in (16,18,20) and not (v_count=19
        and coalesce(p_snapshot#>>'{taxonomy,microSkillKey}','')='D4_MOR_PREFIXES_DIA'))$new$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_SNAPSHOT_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,new_sql);
end $repair$;
commit;
