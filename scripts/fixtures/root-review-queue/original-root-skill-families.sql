 WITH latest AS (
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
     JOIN teaching_dictionary_current_sense_morphology m ON m.canonical_word_id = f.canonical_base_word_id AND m.sense_id = f.canonical_base_sense_id AND jsonb_array_length(m.morphology_parts) = 1 AND (m.morphology_parts #>> '{0,kind}'::text[]) = 'root'::text
     JOIN micro_skill_catalog c ON c.micro_skill_key = root_micro_skill_for_historical_language(r.origin_language)
  WHERE c.is_active AND c.is_assignable;