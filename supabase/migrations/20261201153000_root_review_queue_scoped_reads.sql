begin;
-- Retain every reviewed root-support gate. Reuse current morphology once
-- instead of re-expanding its complete fingerprinted view per root family.
create or replace view public.teaching_dictionary_root_skill_families as
WITH root_analyses AS MATERIALIZED (
 SELECT * FROM public.teaching_dictionary_current_sense_morphology
 WHERE jsonb_array_length(morphology_parts)=1
  AND (morphology_parts #>> '{0,kind}'::text[])='root'::text
), latest AS (
         SELECT DISTINCT ON (teaching_dictionary_families_with_current_meaning.family_key) teaching_dictionary_families_with_current_meaning.family_key,
            teaching_dictionary_families_with_current_meaning.revision,
            teaching_dictionary_families_with_current_meaning.base_lemma,
            teaching_dictionary_families_with_current_meaning.base_part_of_speech,
            teaching_dictionary_families_with_current_meaning.base_kind,
            teaching_dictionary_families_with_current_meaning.canonical_base_word_id,
            teaching_dictionary_families_with_current_meaning.canonical_base_sense_id,
            teaching_dictionary_families_with_current_meaning.review_status,
            teaching_dictionary_families_with_current_meaning.base_meaning,
            teaching_dictionary_families_with_current_meaning.canonical_family_key,
            teaching_dictionary_families_with_current_meaning.is_current_family
           FROM teaching_dictionary_families_with_current_meaning
          WHERE teaching_dictionary_families_with_current_meaning.is_current_family AND teaching_dictionary_families_with_current_meaning.review_status = 'approved'::text AND teaching_dictionary_families_with_current_meaning.base_kind = 'bound_root'::text
          ORDER BY teaching_dictionary_families_with_current_meaning.family_key, teaching_dictionary_families_with_current_meaning.revision DESC
        )
 SELECT f.family_key,
    f.revision,
    f.canonical_base_word_id AS root_word_id,
    f.canonical_base_sense_id AS root_sense_id,
    r.root_text,
    r.origin_language,
    c.micro_skill_key,
    c.display_name,
    r.reviewed_at
   FROM latest f
     JOIN canonical_teaching_dictionary_lexical_root_metadata r USING (family_key, revision)
     JOIN teaching_dictionary_reviewed_sense_sets s ON s.canonical_word_id = f.canonical_base_word_id
     JOIN LATERAL jsonb_array_elements(s.sense_set -> 'senses'::text) sense(value) ON (sense.value ->> 'id'::text) = f.canonical_base_sense_id AND (sense.value ->> 'partOfSpeech'::text) = 'root'::text
     JOIN root_analyses m ON m.canonical_word_id = f.canonical_base_word_id AND m.sense_id = f.canonical_base_sense_id AND jsonb_array_length(m.morphology_parts) = 1 AND (m.morphology_parts #>> '{0,kind}'::text[]) = 'root'::text
     JOIN micro_skill_catalog c ON c.micro_skill_key = root_micro_skill_for_historical_language(r.origin_language)
  WHERE c.is_active AND c.is_assignable;

-- Explicit root skills cannot contribute from the legacy/non-root arm.
-- Null/broad and non-root skill behavior retain the existing path.
CREATE OR REPLACE FUNCTION public.teaching_dictionary_lesson_review_queue(p_environment text, p_skill text, p_word uuid DEFAULT NULL::uuid)
 RETURNS TABLE(word_id uuid, word text, sense_id text, micro_skill_key text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET jit TO 'off'
AS $function$
 with sources as (
 select q.* from public.teaching_dictionary_lesson_review_queue_before_root_language(p_environment,p_skill,p_word) q
 join public.micro_skill_catalog c on c.micro_skill_key=q.micro_skill_key and c.is_active and c.is_assignable
 where (p_skill is null or p_skill not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS'))
 and q.micro_skill_key not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS')
 union all
 select a.canonical_word_id,w.display_word,a.sense_id,a.micro_skill_key
 from public.teaching_dictionary_root_language_assignments a
 join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id
 where a.assignment_role='family_member' and p_environment in ('staging','production')
 and (p_skill is not null or p_word is not null)
 and (p_skill is null or a.micro_skill_key=p_skill) and (p_word is null or a.canonical_word_id=p_word)
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions x
 where x.environment_key=p_environment and x.micro_skill_key=a.micro_skill_key and x.canonical_word_id=a.canonical_word_id
 and x.reviewed_at>=a.source_reviewed_at)
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
 join public.teaching_dictionary_pair_decision_events e on e.id=d.id
 where d.environment_key=p_environment and d.micro_skill_key=a.micro_skill_key and d.canonical_word_id=a.canonical_word_id
 and d.action='deassign' and e.decided_at>=a.source_reviewed_at)
 )
 select word_id,word,case when count(distinct sense_id)=1 and bool_and(sense_id is not null)
 then min(sense_id) end,micro_skill_key from sources group by word_id,word,micro_skill_key order by word_id,micro_skill_key;
$function$;

notify pgrst,'reload schema';
commit;
