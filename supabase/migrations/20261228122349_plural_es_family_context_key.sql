begin;
do $repair$
declare definition text;
begin
 select pg_get_functiondef('public.record_plural_es_workbook_family_dependencies_v2(uuid,timestamptz,jsonb,text,uuid,text)'::regprocedure) into definition;
 if position('plural_esingular_sort' in definition)>0 then
  execute replace(definition,'plural_esingular_sort','plural_singular_sort');
 elsif position('plural_singular_sort' in definition)=0 then raise exception 'Unexpected plural family context definition';
 end if;
end $repair$;
notify pgrst,'reload schema';
commit;
