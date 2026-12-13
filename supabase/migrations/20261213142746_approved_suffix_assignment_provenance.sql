begin;

-- Reassignment reuses approved Dictionary facts through stageQueuedAffixReview.
-- Its provenance differs from the workbook path; both must still match every
-- approved canonical sense/morphology field before a separate lesson may publish.
do $migration$
declare
  body text;
  previous text := $old$d.source_reference not like 'Reviewed % Bulk review'$old$;
  replacement text := $new$(coalesce(d.source_reference,'') not like 'Reviewed % Bulk review'
          and d.source_reference is distinct from 'Approved suffix dictionary review')$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure) into body;
  if position(replacement in body)>0 then return; end if;
  if (length(body)-length(replace(body,previous,'')))/length(previous)<>1
    or position('teaching_dictionary_affix_draft_matches_canonical' in body)=0 then
    raise exception 'APPROVED_SUFFIX_ASSIGNMENT_LAUNCH_FUNCTION_CHANGED';
  end if;
  execute replace(body,previous,replacement);
end $migration$;

notify pgrst,'reload schema';
commit;
