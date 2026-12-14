begin;
-- The first four reviewed dia words bootstrap their own profile audit.
-- Individual choice verdict checks and the full compiler witness remain required.
do $repair$
declare body text; old_sql text; new_sql text;
begin
 select pg_get_functiondef('public.publish_teaching_dictionary_prefix_reviewed_content(uuid,uuid)'::regprocedure) into body;
 old_sql := $old$  if jsonb_typeof(p.intro_content->'validChoiceAudit')<>'array'
    or jsonb_array_length(p.intro_content->'validChoiceAudit') < 4 then$old$;
 new_sql := $new$  if not (p.micro_skill_key='D4_MOR_PREFIXES_DIA'
      and coalesce(current_setting('app.dia_prefix_staging_publish',true),'')=
        p.micro_skill_key||':'||coalesce(current_setting('app.adle_lesson_root_id',true),''))
    and (jsonb_typeof(p.intro_content->'validChoiceAudit')<>'array'
      or jsonb_array_length(p.intro_content->'validChoiceAudit') < 4) then$new$;
 if strpos(body,old_sql)=0 then raise exception 'DIA_PREFIX_BOOTSTRAP_SOURCE_CHANGED'; end if;
 execute replace(body,old_sql,new_sql);
end $repair$;
commit;
