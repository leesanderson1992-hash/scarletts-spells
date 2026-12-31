begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- A reviewed retirement can preserve an older workbook key without claiming
-- that different meanings, examples or grammatical roles are equivalent.
-- Only immutable, explicitly pinned disposition records participate.
create function public.resolve_reviewed_retired_family_target_v1(p_family text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.teaching_dictionary_lexical_family_retirements%rowtype;
 review jsonb; source jsonb; target_sense jsonb; target record; member record; morphology record;
begin
 select * into r from teaching_dictionary_lexical_family_retirements where family_key=p_family;
 review:=r.source_family->'reviewedRetainedRelationship';
 if review is null then return null; end if;
 if review->>'kind' is distinct from 'owner_reviewed_retained_relationship'
  or coalesce(review->>'mode','') not in ('same_word_family','grammatical_parent')
  or review->>'reviewedBy' is distinct from r.retired_by::text
  or nullif(btrim(review->>'sourceReference'),'') is null
  or review->>'sourceFamilyKey' is distinct from p_family
  or review->>'sourceWordId' is distinct from r.source_family->>'canonical_base_word_id'
  or review->>'targetFamilyKey'=p_family
  or not exists(select 1 from canonical_teaching_dictionary_lexical_base_families f
    where f.family_key=r.family_key and f.revision=r.revision
     and to_jsonb(f)=r.source_family-'reviewedRetainedRelationship') then
  raise exception 'FAMILY_RETIREMENT_REVIEW_CHANGED';
 end if;
 select * into target from teaching_dictionary_families_with_current_meaning
  where family_key=review->>'targetFamilyKey' order by revision desc limit 1;
 select s into source from teaching_dictionary_reviewed_sense_sets rs,
  lateral jsonb_array_elements(rs.sense_set->'senses') s
  where rs.canonical_word_id=(review->>'sourceWordId')::uuid and s->>'id'=review->>'sourceSenseId';
 select s into target_sense from teaching_dictionary_reviewed_sense_sets rs,
  lateral jsonb_array_elements(rs.sense_set->'senses') s
  where rs.canonical_word_id=target.canonical_base_word_id and s->>'id'=target.canonical_base_sense_id;
 select * into member from teaching_dictionary_current_sense_family_memberships
  where id=(review->>'retainedMembershipId')::uuid
   and canonical_word_id=(review->>'sourceWordId')::uuid and sense_id=review->>'sourceSenseId'
   and family_key=review->>'targetFamilyKey'
   and sense_morphology_id=(review->>'sourceMorphologyId')::uuid
   and component_part_id=review->>'componentPartId' and relationship_kind=review->>'relationshipKind';
 select * into morphology from teaching_dictionary_current_sense_morphology
  where canonical_word_id=(review->>'sourceWordId')::uuid and sense_id=review->>'sourceSenseId';
 if target.family_key is null or not target.is_current_family or target.review_status<>'approved'
  or target.base_kind<>'free_base' or target.canonical_base_sense_id is null
  or source is distinct from review->'sourceSense'
  or target_sense is distinct from review->'targetSense'
  or member.id is null or morphology.id is distinct from (review->>'sourceMorphologyId')::uuid
  or jsonb_build_object('parts',morphology.morphology_parts,'joins',morphology.morphology_joins,
     'transformations',morphology.morphology_transformations,'wordSum',morphology.word_sum)
    is distinct from review->'sourceMorphology'
  or exists(select 1 from teaching_dictionary_current_sense_family_memberships where family_key=p_family)
 then raise exception 'FAMILY_RETIREMENT_REVIEW_CHANGED'; end if;
 if review->>'mode'='same_word_family' then
  if target.canonical_base_word_id is distinct from (review->>'sourceWordId')::uuid
   or source->>'partOfSpeech' is distinct from target.base_part_of_speech
   or member.relationship_kind<>'free_base' then raise exception 'FAMILY_RETIREMENT_REVIEW_CHANGED'; end if;
 else
  if member.relationship_kind not in('regular_inflection','irregular_inflection')
   or target.canonical_base_word_id=(review->>'sourceWordId')::uuid then
   raise exception 'FAMILY_RETIREMENT_REVIEW_CHANGED'; end if;
 end if;
 return target.family_key;
end $$;
revoke all on function public.resolve_reviewed_retired_family_target_v1(text) from public,anon,authenticated;
grant execute on function public.resolve_reviewed_retired_family_target_v1(text) to service_role;

create function public.reviewed_retired_family_history_v1(p_targets text[])
returns table(family_key text,revision integer,base_lemma text,base_meaning text,target_family_key text,mode text)
language sql security definer set search_path=public,pg_temp as $$
 select r.family_key,r.revision,r.source_family->>'base_lemma',r.source_family->>'base_meaning',
  public.resolve_reviewed_retired_family_target_v1(r.family_key),
  r.source_family#>>'{reviewedRetainedRelationship,mode}'
 from teaching_dictionary_lexical_family_retirements r
 where r.source_family#>>'{reviewedRetainedRelationship,targetFamilyKey}'=any(p_targets)
 order by r.family_key
$$;
revoke all on function public.reviewed_retired_family_history_v1(text[]) from public,anon,authenticated;
grant execute on function public.reviewed_retired_family_history_v1(text[]) to service_role;

-- Repeated authoring of an explicitly consolidated context reuses its reviewed
-- family. A retired inflection cannot be recreated as its own free base.
do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.resolve_reviewed_family_identity_v1(uuid,text,text)'::regprocedure) into body;
 needle:=$old$  with latest as ($old$;
 replacement:=$new$  if exists(select 1 from teaching_dictionary_lexical_family_retirements r
    where r.source_family#>>'{reviewedRetainedRelationship,sourceWordId}'=p_word::text
     and r.source_family#>>'{reviewedRetainedRelationship,sourceSenseId}'=p_sense) then
   select array_agg(distinct public.resolve_reviewed_retired_family_target_v1(r.family_key))
    into candidates from teaching_dictionary_lexical_family_retirements r
    where r.source_family#>>'{reviewedRetainedRelationship,sourceWordId}'=p_word::text
     and r.source_family#>>'{reviewedRetainedRelationship,sourceSenseId}'=p_sense;
   if cardinality(candidates)<>1 or candidates[1] is null or p_kind<>'free_base' then
    raise exception 'FAMILY_RETIREMENT_REVIEW_CHANGED'; end if;
   if exists(select 1 from teaching_dictionary_lexical_family_retirements r
    where r.source_family#>>'{reviewedRetainedRelationship,sourceWordId}'=p_word::text
     and r.source_family#>>'{reviewedRetainedRelationship,sourceSenseId}'=p_sense
     and r.source_family#>>'{reviewedRetainedRelationship,mode}'='grammatical_parent') then
    raise exception 'FAMILY_IDENTITY_RETIRED_USE_PARENT'; end if;
   if exists(select 1 from teaching_dictionary_families_with_current_meaning f
    where f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=p_word
     and f.canonical_base_sense_id=p_sense and f.family_key<>candidates[1]) then
    raise exception 'FAMILY_IDENTITY_CONFLICT'; end if;
   return candidates[1];
  end if;
  with latest as ($new$;
 if position(needle in body)=0 then raise exception 'RETIRED_FAMILY_IDENTITY_PREIMAGE_CHANGED'; end if;
 -- Insert before the first candidate lookup only; preserve all original guards.
 body:=overlay(body placing replacement from position(needle in body) for length(needle));
 execute body;
end $patch$;
notify pgrst,'reload schema';
commit;
