begin;
-- Canonical base-family words have approved sense sentences, without requiring a
-- duplicate legacy dictation row or reapproval of every inherited lesson word.
alter table public.adle_teaching_dictionary_closure_words
  alter column dictation_sentence_id drop not null,
  add column reviewed_sense_sentence_id uuid references public.teaching_dictionary_reviewed_sense_sentences(id);

-- Identity-only closures retain their existing nullable sentence contract.
-- A full dictation may instead name the exact approved sense-sentence row.
do $$
declare body text;
begin
  select pg_get_constraintdef(oid) into body from pg_constraint
    where conrelid='public.adle_teaching_dictionary_closure_words'::regclass
      and conname='adle_teaching_dictionary_closure_words_values_check';
  if position('(dictation_sentence_id IS NOT NULL)' in body)=0 then
    raise exception 'BASE_SUPPORT_CLOSURE_CONSTRAINT_CHANGED'; end if;
  body:=replace(body,'(dictation_sentence_id IS NULL)',
    '(dictation_sentence_id IS NULL AND reviewed_sense_sentence_id IS NULL)');
  body:=replace(body,'(dictation_sentence_id IS NOT NULL)',
    '((dictation_sentence_id IS NOT NULL AND reviewed_sense_sentence_id IS NULL) OR (dictation_sentence_id IS NULL AND reviewed_sense_sentence_id IS NOT NULL))');
  alter table adle_teaching_dictionary_closure_words drop constraint adle_teaching_dictionary_closure_words_values_check;
  execute 'alter table adle_teaching_dictionary_closure_words add constraint adle_teaching_dictionary_closure_words_values_check '||body;
end $$;

create function public.extend_adle_base_support_closure_v1(
  p_parent uuid,p_support jsonb,p_actor uuid,p_reference text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
  parent public.adle_curriculum_dependency_authorities%rowtype;
  w public.canonical_teaching_dictionary_words%rowtype;
  sentence public.teaching_dictionary_reviewed_sense_sentences%rowtype;
  set_value jsonb; sense jsonb;
  entry jsonb; additions jsonb:='[]'::jsonb; facts jsonb:='[]'::jsonb;
  projection jsonb; manifest jsonb; result uuid; key text; content_hash text;
begin
  if p_actor is null or not exists(select 1 from auth.users where id=p_actor)
    or nullif(btrim(p_reference),'') is null or jsonb_typeof(p_support) is distinct from 'array'
    or jsonb_array_length(p_support) not between 1 and 20
    or (select count(distinct value->>'wordId') from jsonb_array_elements(p_support))<>jsonb_array_length(p_support)
    then raise exception 'BASE_SUPPORT_REVIEW_REQUIRED'; end if;
  select * into parent from adle_curriculum_dependency_authorities
    where id=p_parent and authority_type='teaching_dictionary_closure' and schema_version=1 for share;
  if parent.id is null or parent.semantic_projection->>'schemaVersion'<>'1'
    or not(parent.semantic_projection->'capabilities' @> '["canonical_word_identity_display","canonical_dictation"]'::jsonb)
    then raise exception 'BASE_SUPPORT_PARENT_REQUIRED'; end if;
  for entry in select value from jsonb_array_elements(p_support) loop
    select * into w from canonical_teaching_dictionary_words where id=(entry->>'wordId')::uuid
      and row_status='active' and review_status='approved_for_first_exposure' for share;
    select sense_set into set_value from teaching_dictionary_reviewed_sense_sets where canonical_word_id=w.id;
    select value into sense from jsonb_array_elements(set_value->'senses') where value->>'id'=entry->>'senseId';
    if w.id is null or sense is null or sense->>'partOfSpeech'='root'
      or nullif(btrim(sense->>'definition'),'') is null
      or not exists(select 1 from jsonb_array_elements(set_value->'pronunciations') p
        where p->>'id'=sense->>'pronunciationId' and nullif(btrim(p->>'ipa'),'') is not null)
      then raise exception 'BASE_SUPPORT_APPROVED_SENSE_REQUIRED'; end if;
    if exists(select 1 from adle_teaching_dictionary_closure_words where authority_id=p_parent and canonical_word_id=w.id)
      then raise exception 'BASE_SUPPORT_ALREADY_IN_PARENT'; end if;
    if not exists(select 1 from teaching_dictionary_current_sense_morphology m
      join teaching_dictionary_current_sense_family_memberships l on l.sense_morphology_id=m.id
        and l.canonical_word_id=m.canonical_word_id and l.sense_id=m.sense_id
      join teaching_dictionary_families_with_current_meaning f on f.family_key=l.family_key and f.is_current_family
      where m.canonical_word_id=w.id and m.sense_id=sense->>'id'
        and exists(select 1 from jsonb_array_elements(m.morphology_parts) part
          where part->>'id'=l.component_part_id and part->>'kind'='base'
            and lower(part->>'sourceText')=lower(f.base_lemma))
        and l.relationship_kind in ('free_base','derived','regular_inflection','irregular_inflection')
        and (l.relationship_kind<>'free_base' or (
          jsonb_array_length(m.morphology_parts)=1
          and m.morphology_parts->0->>'sourceText'=w.display_word
          and m.morphology_parts->0->>'surfaceText'=w.display_word))
        and (l.relationship_kind<>'free_base' or f.canonical_base_sense_id is null or f.canonical_base_sense_id=sense->>'id')
        and f.base_kind='free_base' and f.review_status='approved' and f.canonical_base_word_id is not null)
      then raise exception 'BASE_SUPPORT_APPROVED_WHOLE_BASE_REQUIRED'; end if;
    select * into sentence from teaching_dictionary_reviewed_sense_sentences s
      where s.canonical_word_id=w.id and s.sense_id=sense->>'id'
        and s.sentence=sense->>'dictationSentence' and s.target_token_index=(sense->>'dictationTargetTokenIndex')::int;
    if sentence.id is null then raise exception 'BASE_SUPPORT_APPROVED_SENTENCE_REQUIRED'; end if;
    additions:=additions||jsonb_build_array(jsonb_build_object('wordKey',w.word_key,
      'normalisedWord',w.normalised_word,'displayWord',w.display_word,'dialectCode',w.dialect_code,
      'dictationSentence',sentence.sentence,'dictationTargetTokenIndex',sentence.target_token_index,'audioText',sentence.sentence));
    facts:=facts||jsonb_build_array(jsonb_build_object('wordId',w.id,'senseId',sense->>'id','sentenceId',sentence.id));
  end loop;
  select jsonb_build_object('schemaVersion',1,'capabilities',parent.semantic_projection->'capabilities',
    'words',jsonb_agg(value order by value->>'wordKey')) into projection
    from jsonb_array_elements((parent.semantic_projection->'words')||additions);
  content_hash:=adle_canonical_json_sha256_v1(projection);
  key:='base_support_closure:'||p_parent||':'||content_hash;
  manifest:=projection||jsonb_build_object('authorityKey',key,'approvalRefs',jsonb_build_array(p_reference));
  insert into adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,
    manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,
    source_provenance,approval_refs,published_by)
    values(key,'teaching_dictionary_closure',1,'composite_release_and_legacy_projection',
      adle_canonical_json_sha256_v1(manifest),manifest,adle_canonical_json_sha256_v1(manifest),projection,content_hash,
      jsonb_build_object('parentAuthorityId',p_parent,'reviewedBaseSupport',facts),jsonb_build_array(p_reference),p_actor::text)
    on conflict(authority_type,authority_key) do nothing returning id into result;
  if result is null then
    select id into result from adle_curriculum_dependency_authorities where authority_type='teaching_dictionary_closure'
      and authority_key=key and semantic_projection=projection and authority_manifest=manifest;
    if result is null then raise exception 'BASE_SUPPORT_IMMUTABLE_CONFLICT'; end if;
    return result;
  end if;
  -- Copy frozen source evidence verbatim. Unrelated words need no new review.
  insert into adle_teaching_dictionary_closure_words
    select (jsonb_populate_record(null::adle_teaching_dictionary_closure_words,to_jsonb(c)||jsonb_build_object('authority_id',result))).*
    from adle_teaching_dictionary_closure_words c where authority_id=p_parent;
  for entry in select value from jsonb_array_elements(facts) loop
    select * into w from canonical_teaching_dictionary_words where id=(entry->>'wordId')::uuid;
    select * into sentence from teaching_dictionary_reviewed_sense_sentences where id=(entry->>'sentenceId')::uuid;
    insert into adle_teaching_dictionary_closure_words(authority_id,word_key,canonical_word_id,canonical_word_import_batch_id,
      canonical_word_source_row_hash,dictation_import_batch_id,dictation_source_row_hash,normalised_word,display_word,dialect_code,
      dictation_sentence,dictation_target_token_index,audio_text,semantic_fingerprint,reviewed_sense_sentence_id)
      values(result,w.word_key,w.id,w.import_batch_id,w.source_row_hash,w.import_batch_id,sentence.source_row_hash,
        w.normalised_word,w.display_word,w.dialect_code,sentence.sentence,sentence.target_token_index,sentence.sentence,
        adle_canonical_json_sha256_v1((select value from jsonb_array_elements(additions) where value->>'wordKey'=w.word_key)),sentence.id);
  end loop;
  return result;
end $$;
revoke all on function public.extend_adle_base_support_closure_v1(uuid,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.extend_adle_base_support_closure_v1(uuid,jsonb,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
