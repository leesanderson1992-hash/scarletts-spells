-- Owner-authorised 40-window scan ceiling. Preserve the existing reservation
-- authority, locks, source/learner checks, daily budget and per-request limits.
do $migration$
declare definition text; matched integer := 0; entry record;
begin
  for entry in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='reserve_writing_context_shadow'
  loop
    definition := pg_get_functiondef(entry.oid);
    if position('where job_id=j.id)>=32' in definition)>0 then
      matched := matched+1;
      execute replace(definition,'where job_id=j.id)>=32','where job_id=j.id)>=40');
    elsif position('where job_id=j.id)>=40' in definition)>0 then
      matched := matched+1;
    end if;
  end loop;
  if matched<>1 then raise exception 'CONTEXT_RESERVATION_DEFINITION_CHANGED'; end if;
end $migration$;
