begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
-- Shared exact-meaning grammatical facts; present forms never create past choices.
alter table public.teaching_dictionary_verb_form_versions
 drop constraint teaching_dictionary_verb_form_versions_grammatical_form_check;
alter table public.teaching_dictionary_verb_form_versions
 add constraint teaching_dictionary_verb_form_versions_grammatical_form_check
 check(grammatical_form in ('simple_past','present_am','present_is'));
alter table public.teaching_dictionary_verb_form_versions
 add constraint present_form_exact_whole_word_check check (
 grammatical_form='simple_past' or coalesce((
 word_facts#>>'{sense,partOfSpeech}'='verb' and base_facts#>>'{sense,partOfSpeech}'='verb'
 and jsonb_array_length(word_facts->'parts')=1
 and word_facts#>>'{parts,0,kind}'='base'
 and lower(word_facts#>>'{parts,0,sourceText}')=case grammatical_form when 'present_am' then 'am' when 'present_is' then 'is' end
 and lower(word_facts#>>'{parts,0,surfaceText}')=case grammatical_form when 'present_am' then 'am' when 'present_is' then 'is' end
 and jsonb_array_length(word_facts->'transformations')=0
 and lower(base_facts#>>'{parts,0,sourceText}')='be'
 and jsonb_typeof(word_facts->'pronunciation')='object'
 and jsonb_typeof(base_facts->'pronunciation')='object'
 and canonical_word_id<>base_word_id),false));
create function public.enforce_simple_past_choice_relation() returns trigger
 language plpgsql security definer set search_path=public,pg_temp as $f$
begin
 if not exists(select 1 from public.teaching_dictionary_verb_form_versions
  where id=new.relationship_id and grammatical_form='simple_past') then
  raise exception 'IRREGULAR_PAST_REQUIRES_SIMPLE_PAST_RELATIONSHIP' using errcode='23514';
 end if;
 return new;
end $f$;
revoke all on function public.enforce_simple_past_choice_relation() from public,anon,authenticated;
create trigger require_simple_past_choice_relation before insert or update of relationship_id
 on public.teaching_dictionary_irregular_past_choices for each row
 execute function public.enforce_simple_past_choice_relation();
CREATE OR REPLACE FUNCTION public.family_disposition_facts_v2(p_word uuid, p_sense text, p_component text, p_target text, p_verb uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare source jsonb; target_sense jsonb; source_pronunciation jsonb; target_pronunciation jsonb;
 target record; morphology record; member record; verb record; base_morph record; result jsonb; root_metadata record; root_component jsonb;
begin
 select * into target from teaching_dictionary_families_with_current_meaning
  where family_key=p_target and is_current_family and review_status='approved' order by revision desc limit 1;
 select s into source from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'senses') s
  where r.canonical_word_id=p_word and s->>'id'=p_sense;
 select p into source_pronunciation from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'pronunciations') p
  where r.canonical_word_id=p_word and p->>'id'=source->>'pronunciationId';
 select s into target_sense from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'senses') s
  where r.canonical_word_id=target.canonical_base_word_id and s->>'id'=target.canonical_base_sense_id;
 select p into target_pronunciation from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'pronunciations') p
  where r.canonical_word_id=target.canonical_base_word_id and p->>'id'=target_sense->>'pronunciationId';
 select * into base_morph from teaching_dictionary_current_sense_morphology where canonical_word_id=target.canonical_base_word_id and sense_id=target.canonical_base_sense_id;
 select * into morphology from teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense;
 if source is null or target_sense is null or base_morph.id is null or morphology.id is null or target.family_key is null
  or target.base_kind not in ('free_base','bound_root') or not exists(select 1 from canonical_teaching_dictionary_words where id=p_word and row_status='active' and review_status='approved_for_first_exposure') then
  raise exception 'FAMILY_DISPOSITION_APPROVED_FACTS_REQUIRED'; end if;
 result:=jsonb_build_object('sourceSense',source,'sourcePronunciation',source_pronunciation,
  'targetSense',target_sense,'targetPronunciation',target_pronunciation,
  'targetMorphology',jsonb_build_object('id',base_morph.id,'parts',base_morph.morphology_parts,'joins',base_morph.morphology_joins,'transformations',base_morph.morphology_transformations,'wordSum',base_morph.word_sum),'targetWordId',target.canonical_base_word_id,'targetSenseId',target.canonical_base_sense_id,
  'morphology',jsonb_build_object('id',morphology.id,'parts',morphology.morphology_parts,'joins',morphology.morphology_joins,'transformations',morphology.morphology_transformations,'wordSum',morphology.word_sum));
 -- A root destination is an exact component relationship, never permission
 -- to use the support entry as a standalone spelling target. The free-base
 -- branch retains its existing JSON witness byte-for-byte.
 if target.base_kind='bound_root' then
  if p_verb is not null then raise exception 'FAMILY_DISPOSITION_ROOT_NOT_VERB_FORM'; end if;
  select * into root_metadata from canonical_teaching_dictionary_lexical_root_metadata
   where family_key=target.family_key and revision=target.revision;
  select part into root_component from jsonb_array_elements(morphology.morphology_parts) part where part->>'id'=p_component;
  if target_sense->>'partOfSpeech' is distinct from 'root' or target_sense->>'pronunciationId' is not null
   or target_pronunciation is not null or root_metadata.family_key is null
   or lower(root_metadata.root_text)<>lower(target.base_lemma)
   or root_metadata.root_meaning is distinct from target.base_meaning
   or root_metadata.root_definition is distinct from target_sense->>'definition'
   or nullif(btrim(root_metadata.origin_language),'') is null
   or nullif(btrim(root_metadata.approval_reference),'') is null
   or nullif(btrim(root_metadata.reviewed_by),'') is null
   or jsonb_array_length(base_morph.morphology_parts)<>1
   or base_morph.morphology_parts#>>'{0,kind}'<>'root'
   or lower(base_morph.morphology_parts#>>'{0,sourceText}')<>lower(target.base_lemma)
   or root_component is null or root_component->>'kind'<>'root'
   or lower(root_component->>'sourceText')<>lower(target.base_lemma)
   then raise exception 'FAMILY_DISPOSITION_APPROVED_ROOT_COMPONENT_REQUIRED'; end if;
  result:=result||jsonb_build_object('targetRoot',jsonb_build_object(
   'kind','bound_root','rootText',root_metadata.root_text,'meaning',root_metadata.root_meaning,
   'definition',root_metadata.root_definition,'origin',root_metadata.origin_language,
   'pronunciationApplicability',root_metadata.pronunciation_applicability,
   'pronunciationIpa',root_metadata.pronunciation_ipa));
 end if;
 if p_verb is null then
  select * into member from teaching_dictionary_current_sense_family_memberships where canonical_word_id=p_word and sense_id=p_sense
   and component_part_id=p_component and family_key=p_target;
  if member.id is null then raise exception 'FAMILY_DISPOSITION_APPROVED_LINK_REQUIRED'; end if;
  result:=result||jsonb_build_object('authority','membership','componentPartId',p_component,'relationshipKind',member.relationship_kind);
 else
  select * into verb from teaching_dictionary_verb_form_versions where id=p_verb and canonical_word_id=p_word and sense_id=p_sense
   and family_key=p_target and base_word_id=target.canonical_base_word_id and base_sense_id=target.canonical_base_sense_id;
  select * into base_morph from teaching_dictionary_current_sense_morphology where canonical_word_id=target.canonical_base_word_id and sense_id=target.canonical_base_sense_id;
  if verb.id is null or p_component<>'' or base_morph.id is null
   or verb.word_facts is distinct from jsonb_build_object('sense',source,'pronunciation',source_pronunciation,'parts',morphology.morphology_parts,'joins',morphology.morphology_joins,'transformations',morphology.morphology_transformations,'wordSum',morphology.word_sum)
   or verb.base_facts is distinct from jsonb_build_object('sense',target_sense,'pronunciation',target_pronunciation,'parts',base_morph.morphology_parts,'joins',base_morph.morphology_joins,'transformations',base_morph.morphology_transformations,'wordSum',base_morph.word_sum)
   then raise exception 'FAMILY_DISPOSITION_CURRENT_VERB_FORM_REQUIRED'; end if;
  result:=result||jsonb_build_object('authority','verb_form','verbFormId',verb.id,'relationshipKind','irregular_inflection','componentPartId','');
  if verb.grammatical_form in ('present_am','present_is') then
   result:=result||jsonb_build_object('grammaticalForm',verb.grammatical_form);
  end if;
 end if;
 return result;
end $function$;

revoke all on function public.family_disposition_facts_v2(uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.family_disposition_facts_v2(uuid,text,text,text,uuid) to service_role;
notify pgrst,'reload schema';
commit;
