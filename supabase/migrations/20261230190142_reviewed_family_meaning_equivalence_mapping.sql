begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
CREATE OR REPLACE FUNCTION public.teaching_dictionary_family_base_senses_equivalent(p_word uuid, p_old_sense text, p_canonical_sense text, p_review jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare senses jsonb; old_sense jsonb; canonical_sense jsonb; pronunciation jsonb; spelling text; old_pronunciation jsonb; old_morph record; canonical_morph record;
begin
 if p_review->>'kind'='reviewed_equivalent_base_meaning' then
  -- Semantics are explicitly reviewed, never inferred from wording similarity.
  -- Each mapping remains valid only while its exact reviewed facts are current.
  if p_old_sense is null or p_canonical_sense is null or p_old_sense=p_canonical_sense
   or p_review->>'decision' is distinct from 'same_lexical_meaning'
   or p_review->>'canonicalWordId' is distinct from p_word::text
   or nullif(btrim(p_review->>'reviewedBy'),'') is null
   or nullif(btrim(p_review->>'sourceReference'),'') is null
   or nullif(btrim(p_review->>'reason'),'') is null then return false; end if;
  select r.sense_set,w.display_word into senses,spelling
   from public.teaching_dictionary_reviewed_sense_sets r
   join public.canonical_teaching_dictionary_words w on w.id=r.canonical_word_id
   where r.canonical_word_id=p_word and w.row_status='active'
    and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB';
  select value into old_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_old_sense;
  select value into canonical_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_canonical_sense;
  select value into old_pronunciation from jsonb_array_elements(senses->'pronunciations') where value->>'id'=old_sense->>'pronunciationId';
  select value into pronunciation from jsonb_array_elements(senses->'pronunciations') where value->>'id'=canonical_sense->>'pronunciationId';
  if old_sense is null or canonical_sense is null or pronunciation is null or old_pronunciation is null
   or old_sense->>'partOfSpeech' is distinct from canonical_sense->>'partOfSpeech'
   or old_sense->>'partOfSpeech'='root'
   or nullif(btrim(old_sense->>'partOfSpeech'),'') is null
   or old_sense->>'dictationSentence' is distinct from canonical_sense->>'dictationSentence'
   or nullif(btrim(old_sense->>'dictationSentence'),'') is null
   or old_sense->'dictationTargetTokenIndex' is distinct from canonical_sense->'dictationTargetTokenIndex'
   or jsonb_typeof(old_sense->'dictationTargetTokenIndex') is distinct from 'number'
   or coalesce(old_sense->>'dictationTargetTokenIndex','')!~'^(0|[1-9][0-9]*)$'
   or p_review->'oldSense' is distinct from old_sense
   or p_review->'canonicalSense' is distinct from canonical_sense
   or p_review->'oldPronunciation' is distinct from old_pronunciation
   or p_review->'canonicalPronunciation' is distinct from pronunciation
   or nullif(translate(old_pronunciation->>'ipa','/ˈˌ ',''),'') is null
   or translate(old_pronunciation->>'ipa','/ˈˌ ','') is distinct from translate(pronunciation->>'ipa','/ˈˌ ','')
   or jsonb_typeof(old_pronunciation->'spokenSyllableCount') is distinct from 'number'
   or coalesce(old_pronunciation->>'spokenSyllableCount','')!~'^[1-9][0-9]*$'
   or nullif(btrim(old_pronunciation->>'stressPattern'),'') is null
   or old_pronunciation->'spokenSyllableCount' is distinct from pronunciation->'spokenSyllableCount'
   or old_pronunciation->'stressPattern' is distinct from pronunciation->'stressPattern'
   then return false; end if;
  select * into old_morph from public.teaching_dictionary_current_sense_morphology
   where canonical_word_id=p_word and sense_id=p_old_sense;
  select * into canonical_morph from public.teaching_dictionary_current_sense_morphology
   where canonical_word_id=p_word and sense_id=p_canonical_sense;
  if old_morph.id is null or canonical_morph.id is null
   or (p_review->'oldMorphology')-'id' is distinct from jsonb_build_object('parts',old_morph.morphology_parts,'joins',old_morph.morphology_joins,'transformations',old_morph.morphology_transformations,'wordSum',old_morph.word_sum)
   or (p_review->'canonicalMorphology')-'id' is distinct from jsonb_build_object('parts',canonical_morph.morphology_parts,'joins',canonical_morph.morphology_joins,'transformations',canonical_morph.morphology_transformations,'wordSum',canonical_morph.word_sum)
   or jsonb_array_length(old_morph.morphology_parts)<>1
   or jsonb_array_length(canonical_morph.morphology_parts)<>1
   or old_morph.morphology_parts#>>'{0,kind}'<>'base'
   or canonical_morph.morphology_parts#>>'{0,kind}'<>'base'
   or old_morph.morphology_parts#>>'{0,sourceText}' is distinct from spelling
   or canonical_morph.morphology_parts#>>'{0,sourceText}' is distinct from spelling
   or old_morph.morphology_parts#>>'{0,surfaceText}' is distinct from spelling
   or canonical_morph.morphology_parts#>>'{0,surfaceText}' is distinct from spelling
   or old_morph.morphology_parts#>>'{0,gloss}' is distinct from old_sense->>'definition'
   or canonical_morph.morphology_parts#>>'{0,gloss}' is distinct from canonical_sense->>'definition'
   then return false; end if;
  return true;
 end if;
 if p_review is null or jsonb_typeof(p_review)<>'object'
   or p_review->>'kind' is distinct from 'identical_reviewed_base_meaning'
   or p_old_sense is null or p_canonical_sense is null
   or p_old_sense=p_canonical_sense then return false; end if;
 select s.sense_set,w.display_word into senses,spelling
 from public.teaching_dictionary_reviewed_sense_sets s
 join public.canonical_teaching_dictionary_words w on w.id=s.canonical_word_id
 where s.canonical_word_id=p_word and w.row_status='active'
   and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB';
 select value into old_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_old_sense;
 select value into canonical_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_canonical_sense;
 select value into pronunciation from jsonb_array_elements(senses->'pronunciations')
   where value->>'id'=canonical_sense->>'pronunciationId';
 if old_sense is null or canonical_sense is null or pronunciation is null
   or old_sense-'id' is distinct from canonical_sense-'id'
   or p_review->'oldSense' is distinct from old_sense
   or p_review->'canonicalSense' is distinct from canonical_sense
   or p_review->'pronunciation' is distinct from pronunciation then return false; end if;
 -- Both IDs must still describe the same approved complete base.
 return (select count(*)=2 from public.teaching_dictionary_current_sense_morphology m
   where m.canonical_word_id=p_word and m.sense_id in(p_old_sense,p_canonical_sense)
     and jsonb_array_length(m.morphology_parts)=1
     and m.morphology_parts#>>'{0,kind}'='base'
     and m.morphology_parts#>>'{0,sourceText}'=spelling
     and m.morphology_parts#>>'{0,surfaceText}'=spelling);
end $function$
;


-- Bind the reviewed decision to this immutable succession and its reviewer.
do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) into body;
 needle:=' if old_family.review_status<>''approved'' or target.review_status<>''approved''';
 replacement:=$new$ if new.equivalence_review->>'kind'='reviewed_equivalent_base_meaning' then
  if new.equivalence_review->>'oldFamilyKey' is distinct from new.old_family_key
   or new.equivalence_review->>'canonicalFamilyKey' is distinct from new.canonical_family_key
   or new.equivalence_review->>'reviewedBy' is distinct from new.reviewed_by::text
   or new.equivalence_review->>'sourceReference' is distinct from new.source_reference
   or old_effective.base_kind<>'free_base' or target_effective.base_kind<>'free_base'
   or old_effective.base_part_of_speech is distinct from target_effective.base_part_of_speech
   or (old_effective.canonical_base_sense_id is not null and old_effective.canonical_base_sense_id is distinct from new.equivalence_review#>>'{oldSense,id}')
   or btrim(old_effective.base_meaning) is distinct from btrim(new.equivalence_review#>>'{oldSense,definition}')
   or not public.teaching_dictionary_family_base_senses_equivalent(new.canonical_base_word_id,
    new.equivalence_review#>>'{oldSense,id}',new.canonical_base_sense_id,new.equivalence_review)
   then raise exception 'FAMILY_EQUIVALENCE_REVIEW_REQUIRED'; end if;
 end if;
 if old_family.review_status<>'approved' or target.review_status<>'approved'$new$;
 if position(needle in body)=0 then raise exception 'FAMILY_SUCCESSION_GUARD_CHANGED';end if;
 execute replace(body,needle,replacement);
 select pg_get_functiondef('public.resolve_reviewed_family_identity_v1(uuid,text,text)'::regprocedure) into body;
 needle:=$old$  if cardinality(candidates)=1 then return candidates[1]; end if;$old$;
 replacement:=$new$  if cardinality(candidates)=1 then return candidates[1]; end if;
  -- A changed, formerly mapped meaning needs a fresh review, not a new edition.
  if exists(select 1 from teaching_dictionary_lexical_family_successions succession
   where succession.canonical_base_word_id=p_word
    and succession.equivalence_review#>>'{oldSense,id}'=p_sense
    and succession.equivalence_review->>'kind' in('identical_reviewed_base_meaning','reviewed_equivalent_base_meaning')
    and not public.teaching_dictionary_family_base_senses_equivalent(p_word,p_sense,
      succession.canonical_base_sense_id,succession.equivalence_review)
  ) then raise exception 'FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED'; end if;$new$;
 if position(needle in body)=0 then raise exception 'FAMILY_IDENTITY_GUARD_CHANGED';end if;
 execute replace(body,needle,replacement);
end $patch$;
revoke all on function public.teaching_dictionary_family_base_senses_equivalent(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_family_base_senses_equivalent(uuid,text,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
