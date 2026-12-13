-- Both HTTP callers must allow the route's 60-second lifetime. Worker-side
-- budgeting keeps the unstarted work pending and limits useful work per run.
do $$
declare signature text; definition text;
begin
 foreach signature in array array['public.adle_dispatch_canonical_intake_safety_sweep()',
   'public.adle_dispatch_canonical_intake_production_safety_sweep()'] loop
  if to_regprocedure(signature) is null then continue; end if;
  select pg_get_functiondef(to_regprocedure(signature)) into definition;
  if position('timeout_milliseconds := 65000' in definition)>0 then continue; end if;
  if position('timeout_milliseconds := 15000' in definition)=0 then
   raise exception 'INTAKE_SCHEDULER_REQUEST_DEADLINE_NOT_FOUND: %',signature;
  end if;
  execute replace(definition,'timeout_milliseconds := 15000','timeout_milliseconds := 65000');
 end loop;
end $$;
