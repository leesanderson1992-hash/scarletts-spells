begin;
-- Session convergence repeats a metadata-only checkpoint update after Finish.
-- The completed learner payload remains immutable, as in the existing -ing guard.
do $migration$
declare body text; witness text := E'if new.checkpoint_payload#>''{state,finished}''=''true''::jsonb\n      and (old.checkpoint_payload#>''{state,finished}'' is distinct from ''false''::jsonb';
begin
 select pg_get_functiondef('public.guard_ed_sounds_checkpoint_v1()'::regprocedure) into body;
 if position(witness in body)=0 then raise exception 'ed Finish guard witness changed';end if;
 body:=replace(body,witness,E'if new.checkpoint_payload#>''{state,finished}''=''true''::jsonb\n      and old.checkpoint_payload#>''{state,finished}'' is distinct from ''true''::jsonb\n      and (old.checkpoint_payload#>''{state,finished}'' is distinct from ''false''::jsonb');
 execute body;
end;
$migration$;
commit;
