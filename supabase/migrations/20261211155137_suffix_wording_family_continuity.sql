begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- A legacy family can inherit its approved meaning and sense from the canonical
-- anchor. Use that same authority when retaining an unchanged component.
do $guard$
declare body text; old_source text;
begin
 select pg_get_functiondef('public.approve_teaching_dictionary_word_parts(uuid,uuid,text,jsonb,jsonb,jsonb,text,uuid)'::regprocedure) into body;
 old_source := 'from public.canonical_teaching_dictionary_lexical_base_families f
      where f.family_key=e.family_key order by revision desc limit 1';
 if position(old_source in body)=0 then raise exception 'SUFFIX_FAMILY_WORDING_GUARD_CHANGED'; end if;
 execute replace(body,old_source,'from public.teaching_dictionary_families_with_current_meaning f
      where f.family_key=e.family_key and f.is_current_family order by revision desc limit 1');
end;
$guard$;
notify pgrst,'reload schema';
commit;
