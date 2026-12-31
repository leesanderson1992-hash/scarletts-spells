begin;
do $$
declare body text; marker text;
begin
 select pg_get_functiondef('public.resolve_reviewed_family_identity_v1(uuid,text,text)'::regprocedure) into body;
 marker:='  if exists(select 1 from teaching_dictionary_lexical_family_retirements r';
 if position(marker in body)=0 then raise exception 'FAMILY_DISPOSITION_IDENTITY_PREIMAGE'; end if;
 body:=overlay(body placing $patch$  if exists(select 1 from (select distinct on(family_key) * from teaching_dictionary_family_disposition_versions order by family_key,version desc)v,
    lateral jsonb_array_elements(v.mappings)m where v.source_family->>'canonical_base_word_id'=p_word::text
     and m->>'wordId'=p_word::text and m->>'senseId'=p_sense) then
   select array_agg(distinct public.resolve_family_disposition_v2(v.family_key,p_word,p_sense)->>'target') into candidates
    from (select distinct on(family_key) * from teaching_dictionary_family_disposition_versions order by family_key,version desc)v,
    lateral jsonb_array_elements(v.mappings)m where v.source_family->>'canonical_base_word_id'=p_word::text
     and m->>'wordId'=p_word::text and m->>'senseId'=p_sense;
   if cardinality(candidates)<>1 or candidates[1] is null or p_kind<>'free_base' then raise exception 'FAMILY_DISPOSITION_REVIEW_CHANGED'; end if;
   if exists(select 1 from teaching_dictionary_families_with_current_meaning where family_key=candidates[1] and canonical_base_word_id<>p_word) then
    raise exception 'FAMILY_IDENTITY_RETIRED_USE_PARENT'; end if;
   if exists(select 1 from teaching_dictionary_families_with_current_meaning where is_current_family and review_status='approved'
    and canonical_base_word_id=p_word and canonical_base_sense_id=p_sense and family_key<>candidates[1]) then raise exception 'FAMILY_IDENTITY_CONFLICT'; end if;
   return candidates[1];
  end if;
$patch$||marker from position(marker in body) for length(marker));
 execute body;
end $$;
notify pgrst,'reload schema';
commit;
