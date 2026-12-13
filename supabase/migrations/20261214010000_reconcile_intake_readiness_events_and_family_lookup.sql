-- Preserve membership semantics; correlate current morphology before joining families.
-- This prevents a repeated cross-word DISTINCT scan while retaining caller filters.
create or replace view public.teaching_dictionary_current_sense_family_memberships as
 WITH latest AS (
         SELECT DISTINCT ON (teaching_dictionary_sense_family_membership_events.canonical_word_id, teaching_dictionary_sense_family_membership_events.sense_id, teaching_dictionary_sense_family_membership_events.family_key, teaching_dictionary_sense_family_membership_events.component_part_id) teaching_dictionary_sense_family_membership_events.id,
            teaching_dictionary_sense_family_membership_events.event_sequence,
            teaching_dictionary_sense_family_membership_events.request_id,
            teaching_dictionary_sense_family_membership_events.canonical_word_id,
            teaching_dictionary_sense_family_membership_events.sense_id,
            teaching_dictionary_sense_family_membership_events.sense_morphology_id,
            teaching_dictionary_sense_family_membership_events.family_key,
            teaching_dictionary_sense_family_membership_events.family_revision,
            teaching_dictionary_sense_family_membership_events.component_part_id,
            teaching_dictionary_sense_family_membership_events.base_meaning,
            teaching_dictionary_sense_family_membership_events.relationship_kind,
            teaching_dictionary_sense_family_membership_events.action,
            teaching_dictionary_sense_family_membership_events.reviewed_by,
            teaching_dictionary_sense_family_membership_events.source_reference,
            teaching_dictionary_sense_family_membership_events.reviewed_at
           FROM teaching_dictionary_sense_family_membership_events
          ORDER BY teaching_dictionary_sense_family_membership_events.canonical_word_id, teaching_dictionary_sense_family_membership_events.sense_id, teaching_dictionary_sense_family_membership_events.family_key, teaching_dictionary_sense_family_membership_events.component_part_id, teaching_dictionary_sense_family_membership_events.event_sequence DESC
        ), current_analyses AS NOT MATERIALIZED (
         SELECT teaching_dictionary_current_sense_morphology.id,
            teaching_dictionary_current_sense_morphology.canonical_word_id,
            teaching_dictionary_current_sense_morphology.sense_id
           FROM teaching_dictionary_current_sense_morphology
        ), current_families AS NOT MATERIALIZED (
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
          ORDER BY teaching_dictionary_families_with_current_meaning.family_key, teaching_dictionary_families_with_current_meaning.revision DESC
        )
 SELECT e.id,
    e.canonical_word_id,
    e.sense_id,
    e.sense_morphology_id,
    e.family_key,
    f.revision AS current_family_revision,
    e.component_part_id,
    f.base_meaning,
    e.relationship_kind,
    e.reviewed_by,
    e.reviewed_at
   FROM latest e
     JOIN LATERAL (SELECT id FROM teaching_dictionary_current_sense_morphology m WHERE m.canonical_word_id = e.canonical_word_id AND m.sense_id = e.sense_id OFFSET 0) analysis ON analysis.id = e.sense_morphology_id
     JOIN current_families f ON f.family_key = e.family_key AND f.review_status = 'approved'::text
     LEFT JOIN teaching_dictionary_family_meaning_changes change ON change.canonical_word_id = f.canonical_base_word_id AND change.sense_id = f.canonical_base_sense_id
  WHERE e.action = 'approve'::text AND (change.changed_at IS NULL OR change.changed_at < e.reviewed_at) AND (f.canonical_base_sense_id IS NOT NULL OR f.base_meaning = e.base_meaning) AND NOT (EXISTS ( SELECT 1
           FROM teaching_dictionary_grammatical_family_links g
          WHERE g.family_key = e.family_key AND g.canonical_word_id = e.canonical_word_id)) AND NOT (EXISTS ( SELECT 1
           FROM teaching_dictionary_spelling_family_link_removals removed
          WHERE removed.canonical_word_id = e.canonical_word_id AND removed.family_key = e.family_key));

create or replace function public.enqueue_adle_intake_mapping_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='UPDATE' then
    if (old.misspelling_normalized,old.correct_spelling_normalized,old.micro_skill_key,old.mapping_status,old.resolver_visibility_status) is not distinct from
       (new.misspelling_normalized,new.correct_spelling_normalized,new.micro_skill_key,new.mapping_status,new.resolver_visibility_status) then return new; end if;
    perform public.adle_enqueue_canonical_intake_by_target(old.correct_spelling_normalized,'resolver_mapping_changed',concat('spelling_canonical_mappings:',new.id));
  end if;
  perform public.adle_enqueue_canonical_intake_by_target(new.correct_spelling_normalized,'resolver_mapping_changed',concat('spelling_canonical_mappings:',new.id));
  return new;
end $$;
revoke all on function public.enqueue_adle_intake_mapping_change() from public,anon,authenticated;
create trigger enqueue_adle_intake_mapping_change after insert or update of misspelling_normalized,correct_spelling_normalized,micro_skill_key,mapping_status,resolver_visibility_status on public.spelling_canonical_mappings
for each row execute function public.enqueue_adle_intake_mapping_change();

create or replace function public.enqueue_adle_intake_word_readiness_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_word uuid; v_target text;
begin
  if tg_op='UPDATE' and to_jsonb(new)=to_jsonb(old) then return new; end if;
  v_word := coalesce((to_jsonb(new)->>'canonical_word_id')::uuid,case when tg_table_name='canonical_teaching_dictionary_words' then (to_jsonb(new)->>'id')::uuid end);
  select normalised_word into v_target from public.canonical_teaching_dictionary_words where id=v_word;
  if v_target is not null then
    perform public.adle_enqueue_canonical_intake_by_target(v_target,'dictionary_readiness_changed',concat(tg_table_name,':',v_word));
  end if;
  return new;
end $$;
revoke all on function public.enqueue_adle_intake_word_readiness_change() from public,anon,authenticated;

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_words
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_reviewed_sense_sets
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_reviewed_sense_sentences
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_sense_morphology_events
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_sense_family_membership_events
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_lesson_sense_bindings
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.adle_reviewed_word_skill_pairs
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_bulk_review_exclusions
for each row execute function public.enqueue_adle_intake_word_readiness_change();
