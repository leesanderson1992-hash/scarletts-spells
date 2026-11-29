-- Preserve the exact reviewed-subset contract while checking each governed
-- view once for the released word set, rather than once per word.
create or replace function public.adle_latin_root_reviewed_subset_current_v1(p jsonb) returns boolean
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare source jsonb; dictionary jsonb:=p->'dictionary'; keys text[]; ids uuid[]; n integer; blocked boolean;
begin
 if p->>'selectionMode' is distinct from 'reviewed_subset' or p->>'reviewEnvironment' not in('staging','production')
  or jsonb_typeof(dictionary->'families') is distinct from 'array' or jsonb_typeof(dictionary->'words') is distinct from 'array'
  or jsonb_typeof(p->'teachingSenseBindings') is distinct from 'object' then return false; end if;
 select array_agg(value->>'familyKey') into keys from jsonb_array_elements(dictionary->'families');
 source:=public.adle_latin_root_dictionary_v1(keys);n:=jsonb_array_length(dictionary->'words');
 if source->'families' is distinct from dictionary->'families' or n<5
  or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(dictionary->'words'))<>n
  or (select count(*) from jsonb_object_keys(p->'teachingSenseBindings'))<>n
  or exists(select 1 from jsonb_array_elements(dictionary->'families') f where
    (select count(*) from jsonb_array_elements(dictionary->'words') w where w.value->>'familyKey'=f.value->>'familyKey')<2)
  then return false; end if;
 select array_agg((value->>'canonicalWordId')::uuid) into ids from jsonb_array_elements(dictionary->'words');
 with selected as materialized (
   select value,(value->>'canonicalWordId')::uuid word_id,value->>'senseId' sense_id
   from jsonb_array_elements(dictionary->'words')
 ), source_words as materialized (
   select value from jsonb_array_elements(source->'words')
 ), decisions as materialized (
   select canonical_word_id,action from public.teaching_dictionary_pair_latest_decisions
   where environment_key=p->>'reviewEnvironment' and micro_skill_key='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'
     and canonical_word_id=any(ids)
 ), exclusions as materialized (
   select canonical_word_id from public.teaching_dictionary_bulk_review_exclusions
   where environment_key=p->>'reviewEnvironment' and micro_skill_key='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'
     and canonical_word_id=any(ids)
 ), bindings as materialized (
   select canonical_word_id,sense_id from public.teaching_dictionary_effective_lesson_sense_bindings
   where environment_key=p->>'reviewEnvironment' and micro_skill_key='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'
     and canonical_word_id=any(ids)
 ) select exists (
   select 1 from selected w
   where not exists(select 1 from source_words full_word where full_word.value=w.value)
     or p->'teachingSenseBindings'->>(w.value->>'canonicalWordId') is distinct from w.sense_id
     or exists(select 1 from decisions d where d.canonical_word_id=w.word_id and d.action='deassign')
     or exists(select 1 from exclusions x where x.canonical_word_id=w.word_id)
     or exists(select 1 from bindings b where b.canonical_word_id=w.word_id and b.sense_id<>w.sense_id)
 ) into blocked;
 return not blocked;
exception when others then return false;
end $$;

-- Scope current morphology validation to the requested Latin families. The
-- membership predicates match the governed current-membership view exactly.
create or replace function public.adle_latin_root_dictionary_v1(p_family_keys text[]) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 with families as materialized (
  select distinct on (f.family_key) f.family_key,f.revision,f.canonical_base_word_id,f.canonical_base_sense_id,
    f.base_lemma,f.base_meaning,f.review_status,r.origin_language
  from public.teaching_dictionary_families_with_current_meaning f
  join public.canonical_teaching_dictionary_lexical_root_metadata r using(family_key,revision)
  join public.teaching_dictionary_root_skill_families s using(family_key,revision)
  where f.is_current_family and f.family_key=any(p_family_keys)
    and s.micro_skill_key='D4_MOR_ROOTS_COMMON_LATIN_ROOTS'
  order by f.family_key,f.revision desc
 ), latest_memberships as materialized (
  select distinct on (canonical_word_id,sense_id,family_key,component_part_id) *
  from public.teaching_dictionary_sense_family_membership_events
  where family_key=any(p_family_keys)
  order by canonical_word_id,sense_id,family_key,component_part_id,event_sequence desc
 ), analyses as materialized (
  select * from public.teaching_dictionary_current_sense_morphology
  where canonical_word_id=any(array(select canonical_word_id from latest_memberships))
 ), memberships as materialized (
  select e.*,f.revision as current_family_revision
  from latest_memberships e
  join analyses a on a.id=e.sense_morphology_id and a.canonical_word_id=e.canonical_word_id and a.sense_id=e.sense_id
  join families f on f.family_key=e.family_key and f.review_status='approved'
  left join public.teaching_dictionary_family_meaning_changes change
    on change.canonical_word_id=f.canonical_base_word_id and change.sense_id=f.canonical_base_sense_id
  where e.action='approve' and (change.changed_at is null or change.changed_at<e.reviewed_at)
    and (f.canonical_base_sense_id is not null or f.base_meaning=e.base_meaning)
    and not exists(select 1 from public.teaching_dictionary_grammatical_family_links g
      where g.family_key=e.family_key and g.canonical_word_id=e.canonical_word_id)
    and not exists(select 1 from public.teaching_dictionary_spelling_family_link_removals removed
      where removed.canonical_word_id=e.canonical_word_id and removed.family_key=e.family_key)
 ), words as (
  select l.canonical_word_id,l.sense_id,
    jsonb_build_object('canonicalWordId',w.id,'spelling',w.display_word,'familyKey',l.family_key,
      'senseId',l.sense_id,'definition',coalesce(s.value->>'definition',''),
      'partOfSpeech',coalesce(s.value->>'partOfSpeech',''),'ipa',coalesce(p.value->>'ipa',''),
      'sentence',coalesce(s.value->>'dictationSentence',''),
      'targetTokenIndex',coalesce((s.value->>'dictationTargetTokenIndex')::integer,-1),
      'reviewStatus',w.review_status,'reviewedAt',to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'morphologyId',a.id,'componentPartId',l.component_part_id,'wordSum',coalesce(a.word_sum,''),
      'parts',coalesce(a.morphology_parts,'[]'::jsonb),'joins',coalesce(a.morphology_joins,'[]'::jsonb),
      'transformations',coalesce(a.morphology_transformations,'[]'::jsonb)) value
  from memberships l
  join families f on f.family_key=l.family_key and f.revision=l.current_family_revision
  join public.canonical_teaching_dictionary_words w on w.id=l.canonical_word_id
    and w.row_status='active' and w.dialect_code='en-GB'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id
  join lateral (select value from jsonb_array_elements(ss.sense_set->'senses') where value->>'id'=l.sense_id) s on true
  left join lateral (select value from jsonb_array_elements(ss.sense_set->'pronunciations') where value->>'id'=s.value->>'pronunciationId') p on true
  join analyses a on a.id=l.sense_morphology_id and a.sense_id=l.sense_id
  where s.value->>'partOfSpeech'<>'root'
    and not(w.id=f.canonical_base_word_id and l.sense_id=f.canonical_base_sense_id)
 ) select jsonb_build_object(
  'families',coalesce((select jsonb_agg(jsonb_build_object('familyKey',family_key,'revision',revision,
    'rootWordId',canonical_base_word_id,'rootSenseId',canonical_base_sense_id,'root',base_lemma,
    'meaning',base_meaning,'origin',origin_language,'reviewStatus',review_status) order by family_key collate "C") from families),'[]'::jsonb),
  'words',coalesce((select jsonb_agg(value order by canonical_word_id,sense_id collate "C") from words),'[]'::jsonb))
$$;
