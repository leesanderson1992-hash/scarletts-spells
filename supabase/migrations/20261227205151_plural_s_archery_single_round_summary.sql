begin;
-- Owner-approved regular -s change: finish the first round, then review all
-- answers with corrections. Keep every answer/current-release/child guard and
-- retain old correction-round checkpoints without rewriting their evidence.
do $migration$
declare definition text;old_guard text:=$old$archery:=prior->>'phase'='complete' and not exists(select 1 from jsonb_array_elements_text(ids) k where not exists(select 1 from jsonb_array_elements(s->'archery') round where round->'answers'->k->>'correct'='true'));$old$;
new_guard text:=$new$archery:=s#>>'{archery,0,phase}'='complete' and not exists(select 1 from jsonb_array_elements_text(ids) k where not(s#>'{archery,0,answers}') ? k);$new$;
begin
 select pg_get_functiondef('public.adle_plural_s_progress_valid_v1(jsonb,jsonb)'::regprocedure) into strict definition;
 if position(old_guard in definition)=0 then
  if position(new_guard in definition)>0 then return;end if;
  raise exception 'PLURAL_SINGLE_ROUND_GUARD_PREIMAGE_MISMATCH';
 end if;
 execute replace(definition,old_guard,new_guard);
end $migration$;
commit;
