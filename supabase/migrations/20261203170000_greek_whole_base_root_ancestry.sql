-- A reviewed English free base can share its entire spelling with a Greek root.
-- Keep its ordinary meaning and primary parts; the root remains reference-only.
begin;
do $$
declare definition text;
begin
 select pg_get_functiondef('public.adle_greek_root_ancestry_valid_v1(jsonb,jsonb,jsonb)'::regprocedure) into strict definition;
 if position($needle$jsonb_array_length(a->'parts') not between 2 and 8$needle$ in definition)=0 then
  raise exception 'GREEK_ANCESTRY_VALIDATOR_VERSION_MISMATCH';
 end if;
 definition:=replace(definition,$needle$jsonb_array_length(a->'parts') not between 2 and 8$needle$,$needle$jsonb_array_length(a->'parts') not between 1 and 8$needle$);
 execute definition;
end $$;
notify pgrst,'reload schema';
commit;
