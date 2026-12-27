begin;
-- Regular plural metadata uses the same reviewed, fingerprint-bound publisher.
-- Retain actor, exact content, stale-review, band-value and retry checks.
do $migration$
declare definition text; witness text := '(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'')';
begin
 select pg_get_functiondef('public.publish_reviewed_dictionary_workbook_bands(uuid,uuid)'::regprocedure) into definition;
 if position('Reviewed -s workbook metadata:%' in definition)=0 then
  if position(witness in definition)=0 then raise exception 'PLURAL_WORKBOOK_METADATA_SOURCE_WITNESS_CHANGED';end if;
  execute replace(definition,witness,'(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'' and d.source_reference not like ''Reviewed -s workbook metadata:%'')');
 end if;
end;
$migration$;
commit;
