begin;
set local lock_timeout='5s';
-- An already reviewed independent homonym remains resolvable. An unknown or
-- changed meaning still needs review; it must not silently spawn another core.
do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.resolve_reviewed_family_identity_v1(uuid,text,text)'::regprocedure) into body;
 needle:=$old$   raise exception 'CORE_FAMILY_MEANING_REVIEW_REQUIRED';
  end if;
  with latest as ($old$;
 replacement:=$new$   if not exists(select 1 from teaching_dictionary_families_with_current_meaning independent
    where independent.canonical_base_word_id=p_word and independent.canonical_base_sense_id=p_sense
     and independent.is_current_family and independent.review_status='approved' and independent.base_kind=p_kind
     and not exists(select 1 from teaching_dictionary_current_core_families core where core.family_key=independent.family_key)) then
    raise exception 'CORE_FAMILY_MEANING_REVIEW_REQUIRED';
   end if;
  end if;
  with latest as ($new$;
 if position(needle in body)=0 then raise exception 'CORE_FAMILY_INDEPENDENT_IDENTITY_PREIMAGE_CHANGED';end if;
 execute replace(body,needle,replacement);
end $patch$;
notify pgrst,'reload schema';
commit;
