-- Version 2 builds every target: validate the same dynamic count in both guards.
begin;
do $migration$
declare d text;
begin
 select pg_get_functiondef('public.adle_ing_snapshot_valid_v3(jsonb)'::regprocedure) into d;
 if strpos(d,'count(*)=19+practice_count')=0 then raise exception 'Expected existing snapshot binding count'; end if;
 d:=replace(d,'count(*)=19+practice_count','count(*)=16+build_count+practice_count');
 execute d;
end $migration$;
commit;
