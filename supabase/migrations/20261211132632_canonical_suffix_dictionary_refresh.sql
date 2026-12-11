-- Canonical Dictionary refreshes reuse existing approvals. They may enter a
-- canonical suffix launch without pretending to be a newly reviewed workbook.
-- Keep the exact canonical-fact comparison and every dependent-route guard.
do $migration$
declare
  definition text;
  old_guard text := $old$if d.source_reference not like 'Reviewed % Bulk review'
          or not public.teaching_dictionary_affix_draft_matches_canonical$old$;
  new_guard text := $new$if (d.source_reference not like 'Reviewed % Bulk review'
          and not (p_route_id='dynamic_affix_word_lab'
            and d.source_reference='Approved suffix dictionary review'
            and coalesce(current_setting('app.teaching_dictionary_canonical_suffix_scope',true),'')
              =p_micro_skill_key||':'||p_expected_profile::text))
          or not public.teaching_dictionary_affix_draft_matches_canonical$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure)
    into definition;
  if strpos(definition,new_guard)>0 then return; end if;
  if strpos(definition,old_guard)=0 then
    raise exception 'Canonical suffix refresh migration: unexpected publication guard';
  end if;
  execute replace(definition,old_guard,new_guard);
end
$migration$;
