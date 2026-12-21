begin;
-- The same reviewed metadata publisher serves both inflection workbooks.
-- Preserve actor, exact content review, stale-review and idempotency checks.
do $migration$
declare body text; witness text := 'd.source_reference not like ''Reviewed -ing workbook metadata:%''';
begin
 select pg_get_functiondef('public.publish_reviewed_dictionary_workbook_bands(uuid,uuid)'::regprocedure) into body;
 if position('Reviewed -ed workbook metadata:%' in body)=0 then
  if position(witness in body)=0 then raise exception 'workbook metadata source guard changed';end if;
  execute replace(body,witness,'(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'')');
 end if;
end;
$migration$;
commit;
