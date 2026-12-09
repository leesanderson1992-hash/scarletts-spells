begin;

-- A newer draft for another lesson does not supersede this lesson's review.
-- Canonical Overview and route Dictionary fingerprints remain mandatory below.
do $migration$
declare body text;
old_value text := $old$    if exists(select 1 from public.teaching_dictionary_manager_drafts newer where newer.canonical_word_id=c.canonical_word_id
      and newer.created_at>d.created_at) then raise exception 'TEACHING_LESSON_DRAFT_STALE'; end if;$old$;
new_value text := $new$    if exists(select 1 from public.teaching_dictionary_manager_drafts newer where newer.canonical_word_id=c.canonical_word_id
      and newer.created_at>d.created_at and exists(select 1 from jsonb_array_elements(coalesce(newer.payload->'routeContents','[]'::jsonb)) route
        where route->>'routeId'=c.route_id and route->>'microSkillKey'=c.micro_skill_key))
      then raise exception 'TEACHING_LESSON_DRAFT_STALE'; end if;$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure) into body;
  if position(new_value in body)>0 then return; end if;
  if (length(body)-length(replace(body,old_value,'')))/length(old_value)<>1 then
    raise exception 'TEACHING_LESSON_STALE_GUARD_CHANGED'; end if;
  execute replace(body,old_value,new_value);
end $migration$;
notify pgrst,'reload schema';
commit;
