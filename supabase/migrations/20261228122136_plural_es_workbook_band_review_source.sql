begin;
-- Extend the existing reviewed workbook source allowlist; retain fingerprint,
-- overview-review, idempotence and narrow metadata-only publication guards.
do $migration$
declare definition text; witness text := '(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'' and d.source_reference not like ''Reviewed -s workbook metadata:%'')';
begin
 select pg_get_functiondef('public.publish_reviewed_dictionary_workbook_bands(uuid,uuid)'::regprocedure) into definition;
 if position('Reviewed -es workbook metadata:%' in definition)=0 then
  if position(witness in definition)=0 then raise exception 'Unexpected workbook band publisher definition';end if;
  execute replace(definition,witness,'(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'' and d.source_reference not like ''Reviewed -s workbook metadata:%'' and d.source_reference not like ''Reviewed -es workbook metadata:%'')');
 end if;
end $migration$;
notify pgrst,'reload schema';
commit;
