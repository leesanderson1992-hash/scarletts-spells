begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- The small proof ledgers must reuse the already scoped morphology and current
-- family rows. Expanding each proof view separately let the planner rescan the
-- entire morphology history once per candidate proof/family join. All current
-- proof guards and the canonical closure projection remain identical.
CREATE OR REPLACE FUNCTION public.adle_greek_dictionary_v1(p_roster jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare binding jsonb; result jsonb;
begin
 if jsonb_typeof(p_roster) is distinct from 'array' or jsonb_array_length(p_roster) not between 1 and 200 then raise exception 'GREEK_ROSTER_INVALID';end if;
 for binding in select value from jsonb_array_elements(p_roster) loop
  if not public.adle_greek_exact_keys_v1(binding,array['canonicalWordId','senseId','familyKey','componentPartId']) or not public.adle_greek_uuid_v1(binding->>'canonicalWordId') or not public.adle_greek_strings_v1(binding,array['senseId','familyKey','componentPartId']) then raise exception 'GREEK_ROSTER_INVALID';end if;
 end loop;
 with requested as (
  select v->>'canonicalWordId' word_id,v->>'senseId' sense_id,v->>'familyKey' family_key,v->>'componentPartId' component_id,ord
  from jsonb_array_elements(p_roster) with ordinality x(v,ord)
 ), scoped_morphology as materialized (
  select a.* from public.teaching_dictionary_current_sense_morphology a
  join (select distinct word_id,sense_id from requested) q
   on a.canonical_word_id::text=q.word_id and a.sense_id=q.sense_id
 ), scoped_current_families as materialized (
  select * from public.teaching_dictionary_families_with_current_meaning
 ), scoped_ancestry as materialized (
  select a.* from public.teaching_dictionary_reviewed_root_ancestry a
  join (select distinct word_id,sense_id from requested) q on a.canonical_word_id::text=q.word_id and a.sense_id=q.sense_id
  join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id and ss.reviewed_at=a.source_sense_reviewed_at
  join scoped_morphology m on m.id=a.sense_morphology_id and m.canonical_word_id=w.id and m.sense_id=a.sense_id
  join scoped_current_families f on f.family_key=a.family_key and f.revision=a.family_revision and f.is_current_family and f.review_status='approved' and f.base_kind='bound_root'
  join public.teaching_dictionary_root_skill_families rf on rf.family_key=f.family_key and rf.revision=f.revision and rf.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and rf.origin_language='Greek' and rf.root_word_id=f.canonical_base_word_id and rf.root_sense_id=f.canonical_base_sense_id and rf.root_text=f.base_lemma
  where a.withdrawn_at is null and public.adle_greek_root_ancestry_valid_v1(a.proof,jsonb_build_object('canonicalWordId',w.id,'senseId',a.sense_id,'morphologyId',m.id,'parts',m.morphology_parts),jsonb_build_object('familyKey',f.family_key,'revision',f.revision,'root',f.base_lemma,'meaning',f.base_meaning))
 ), scoped_written_forms as materialized (
  select a.* from public.teaching_dictionary_reviewed_root_written_forms a
  join (select distinct word_id,sense_id from requested) q on a.canonical_word_id::text=q.word_id and a.sense_id=q.sense_id
  join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id and ss.reviewed_at=a.source_sense_reviewed_at
  join scoped_morphology m on m.id=a.sense_morphology_id and m.canonical_word_id=w.id and m.sense_id=a.sense_id
  join scoped_current_families f on f.family_key=a.family_key and f.revision=a.family_revision and f.is_current_family and f.review_status='approved' and f.base_kind='bound_root'
  join public.teaching_dictionary_root_skill_families rf on rf.family_key=f.family_key and rf.revision=f.revision and rf.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and rf.origin_language='Greek' and rf.root_word_id=f.canonical_base_word_id and rf.root_sense_id=f.canonical_base_sense_id and rf.root_text=f.base_lemma
  where a.withdrawn_at is null and public.adle_greek_root_written_form_valid_v1(a.proof,jsonb_build_object('canonicalWordId',w.id,'senseId',a.sense_id,'morphologyId',m.id,'parts',m.morphology_parts,'transformations',m.morphology_transformations),jsonb_build_object('familyKey',f.family_key,'revision',f.revision,'root',f.base_lemma,'meaning',f.base_meaning)) ), scoped_memberships as materialized (
  -- Each selected word/sense keeps ALL its current memberships, including
  -- components outside the requested focus families. Deduplicate requested
  -- pairs so overlapping focus families cannot duplicate membership facts.
  select m.* from public.teaching_dictionary_current_sense_family_memberships m
  join (select distinct word_id,sense_id from requested) q
   on m.canonical_word_id::text=q.word_id and m.sense_id=q.sense_id
 ), all_memberships as materialized (
  select canonical_word_id,sense_id,sense_morphology_id,family_key,current_family_revision,component_part_id from scoped_memberships
  union all select canonical_word_id,sense_id,sense_morphology_id,family_key,family_revision,component_part_id from scoped_ancestry
 ), family_rows as (
  select distinct f.family_key,f.revision,f.base_kind,f.canonical_base_word_id,f.canonical_base_sense_id,f.base_lemma,f.base_meaning,f.review_status,s.origin_language,s.micro_skill_key
  from scoped_current_families f
  join public.teaching_dictionary_root_skill_families s using(family_key,revision)
  where f.is_current_family and f.base_kind='bound_root' and f.review_status='approved'
   and s.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and f.family_key in(select family_key from requested)
 ), families as (
  select jsonb_build_object('familyKey',family_key,'revision',revision,'rootWordId',canonical_base_word_id,'rootSenseId',canonical_base_sense_id,'root',base_lemma,'meaning',base_meaning,'origin',origin_language,'baseKind',base_kind,'microSkillKey',micro_skill_key,'reviewStatus',review_status,'approvalRef','db:canonical_teaching_dictionary_lexical_base_families:'||family_key||':'||revision) fact from family_rows
 ), words as (
  select q.ord,jsonb_build_object('canonicalWordId',w.id,'spelling',w.display_word,'dialect',w.dialect_code,'rowStatus',w.row_status,'senseId',q.sense_id,'pronunciationId',s.value->'pronunciationId','definition',s.value->'definition','partOfSpeech',s.value->'partOfSpeech','ipa',p.value->'ipa','spokenSyllableCount',p.value->'spokenSyllableCount','stressPattern',p.value->'stressPattern','sentence',s.value->'dictationSentence','targetTokenIndex',s.value->'dictationTargetTokenIndex','morphologyId',a.id,'wordSum',a.word_sum,'parts',a.morphology_parts,'joins',a.morphology_joins,'transformations',a.morphology_transformations,
   'memberships',(select coalesce(jsonb_agg(jsonb_build_object('familyKey',m.family_key,'familyRevision',m.current_family_revision,'senseId',m.sense_id,'morphologyId',m.sense_morphology_id,'componentPartId',m.component_part_id,'reviewStatus','approved') order by m.family_key collate "C",m.component_part_id collate "C"),'[]') from all_memberships m where m.canonical_word_id=w.id and m.sense_id=q.sense_id and m.sense_morphology_id=a.id),
   'reviewStatus',w.review_status,'reviewedAt',to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'approvalRef','db:teaching_dictionary_reviewed_sense_sets:'||w.id||':'||to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   ||case when exists(select 1 from scoped_ancestry na where na.sense_morphology_id=a.id) then jsonb_build_object('rootAncestry',(select jsonb_agg(na.proof order by na.component_part_id collate "C") from scoped_ancestry na where na.sense_morphology_id=a.id)) else '{}'::jsonb end
   ||case when exists(select 1 from scoped_written_forms wf where wf.sense_morphology_id=a.id) then jsonb_build_object('rootWrittenForms',(select jsonb_agg(wf.proof order by wf.component_part_id collate "C") from scoped_written_forms wf where wf.sense_morphology_id=a.id)) else '{}'::jsonb end fact
  from requested q
  join family_rows f on f.family_key=q.family_key
  join all_memberships link on link.canonical_word_id::text=q.word_id and link.sense_id=q.sense_id and link.family_key=q.family_key and link.component_part_id=q.component_id and link.current_family_revision=f.revision
  join public.canonical_teaching_dictionary_words w on w.id=link.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id
  join lateral(select value from jsonb_array_elements(ss.sense_set->'senses') where value->>'id'=q.sense_id) s on true
  join lateral(select value from jsonb_array_elements(ss.sense_set->'pronunciations') where value->>'id'=s.value->>'pronunciationId') p on true
  join scoped_morphology a on a.id=link.sense_morphology_id and a.canonical_word_id=w.id and a.sense_id=q.sense_id
  where s.value->>'partOfSpeech'<>'root' and not(w.id=f.canonical_base_word_id and q.sense_id=f.canonical_base_sense_id)
 ) select jsonb_build_object('sourceClass','canonical_reviewed','families',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by fact->>'root' collate "C") from families),'[]'),'words',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by ord) from (select distinct on (fact->>'canonicalWordId') fact,ord from words order by fact->>'canonicalWordId',ord) unique_words),'[]'),'roster',p_roster) into result;
 return result||jsonb_build_object('dictionaryFingerprint',public.adle_weak_vowel_json_sha256_v1(result));
end $function$;

revoke all on function public.adle_greek_dictionary_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_greek_dictionary_v1(jsonb) to service_role;
commit;
