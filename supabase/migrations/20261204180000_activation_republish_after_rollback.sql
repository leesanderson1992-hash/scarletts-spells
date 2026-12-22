begin;
-- Rollback restores a prior head without deleting immutable descendants.
-- A later valid publication may therefore have the same historical parent.
-- The advisory lock, locked head and expected-head compare-and-swap already
-- serialize competing publications; predecessor uniqueness is not that guard.
do $$
declare body text;
begin
  select lower(pg_get_functiondef('public.set_adle_route_activation_revision_v2(text,text,text,text,text,jsonb,uuid,text,text)'::regprocedure)) into body;
  if position('pg_advisory_xact_lock' in body)=0 or position('for update' in body)=0
    or position('compare-and-swap failed' in body)=0 then
    raise exception 'ADLE_ACTIVATION_CONCURRENCY_GUARDS_CHANGED'; end if;
end $$;
alter table public.adle_route_activation_revisions drop constraint if exists adle_route_activation_revisions_previous_revision_id_key;
create index if not exists adle_route_activation_previous_revision_idx
  on public.adle_route_activation_revisions(previous_revision_id);
commit;
