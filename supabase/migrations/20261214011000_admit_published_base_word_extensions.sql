-- New Base Word members are published Dictionary connections, not edits to an
-- immutable curriculum manifest. Keep the current release/revision checks and
-- verify the independent published connection before admitting an extension.
create function public.adle_published_base_word_intake_member_ready(
 p_word uuid,p_skill text,p_activation uuid
) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select p_skill='D4_MOR_BASE_WORDS_IDENTIFY_BASE' and exists(
  select 1 from public.adle_route_activation_heads head
  join public.teaching_dictionary_effective_lesson_sense_bindings binding
   on binding.environment_key=head.environment_key and binding.canonical_word_id=p_word
   and binding.micro_skill_key=p_skill
  join public.canonical_teaching_dictionary_words word on word.id=p_word
   and word.row_status='active' and word.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets reviewed on reviewed.canonical_word_id=p_word
  cross join lateral jsonb_array_elements(reviewed.sense_set->'senses') sense
  cross join lateral jsonb_array_elements(reviewed.sense_set->'pronunciations') pronunciation
  join public.teaching_dictionary_reviewed_sense_sentences sentence on sentence.canonical_word_id=p_word
   and sentence.sense_id=binding.sense_id and sentence.sentence=sense->>'dictationSentence'
   and sentence.target_token_index=(sense->>'dictationTargetTokenIndex')::integer
  join public.teaching_dictionary_current_sense_morphology analysis on analysis.canonical_word_id=p_word
   and analysis.sense_id=binding.sense_id
  join public.teaching_dictionary_current_sense_family_memberships link on link.canonical_word_id=p_word
   and link.sense_id=binding.sense_id and link.sense_morphology_id=analysis.id
   and link.relationship_kind in ('derived','regular_inflection','irregular_inflection')
  join public.teaching_dictionary_families_with_current_meaning family on family.family_key=link.family_key
   and family.is_current_family and family.review_status='approved' and family.base_kind='free_base'
  join public.canonical_teaching_dictionary_words base on base.id=family.canonical_base_word_id
   and base.row_status='active' and base.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets base_reviewed on base_reviewed.canonical_word_id=base.id
  cross join lateral jsonb_array_elements(base_reviewed.sense_set->'senses') base_sense
  cross join lateral jsonb_array_elements(base_reviewed.sense_set->'pronunciations') base_pronunciation
  join public.teaching_dictionary_reviewed_sense_sentences base_sentence on base_sentence.canonical_word_id=base.id
   and base_sentence.sense_id=base_sense->>'id' and base_sentence.sentence=base_sense->>'dictationSentence'
   and base_sentence.target_token_index=(base_sense->>'dictationTargetTokenIndex')::integer
  where head.current_revision_id=p_activation and head.micro_skill_key=p_skill and head.route_id='base_word_lab'
   and sense->>'id'=binding.sense_id and sense=binding.sense_snapshot
   and pronunciation->>'id'=sense->>'pronunciationId' and pronunciation=binding.pronunciation_snapshot
   and base_sense->>'id'=family.canonical_base_sense_id and base_sense->>'partOfSpeech'<>'root'
   and base_pronunciation->>'id'=base_sense->>'pronunciationId'
   and base_sense->>'definition'=family.base_meaning
   and exists(select 1 from jsonb_array_elements(analysis.morphology_parts) part
     where part->>'id'=link.component_part_id and lower(part->>'sourceText')=lower(base.display_word))
   and (select count(distinct b.sense_id) from public.teaching_dictionary_effective_lesson_sense_bindings b
    where b.environment_key=head.environment_key and b.canonical_word_id=p_word and b.micro_skill_key=p_skill)=1
   and exists(select 1 from public.adle_reviewed_word_skill_pairs pair
    join public.adle_reviewed_word_skill_releases release on release.id=pair.release_id
    where pair.canonical_word_id=p_word and pair.micro_skill_key=p_skill and pair.relationship_role='demonstrates'
     and release.environment_key=head.environment_key
     and not exists(select 1 from public.adle_reviewed_word_skill_withdrawals withdrawn where withdrawn.release_id=release.id))
   and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions decision
    where decision.environment_key=head.environment_key and decision.canonical_word_id=p_word
     and decision.micro_skill_key=p_skill and decision.action='deassign')
   and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions excluded
    where excluded.environment_key=head.environment_key and excluded.canonical_word_id=p_word and excluded.micro_skill_key=p_skill)
 );
$$;
revoke all on function public.adle_published_base_word_intake_member_ready(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.adle_published_base_word_intake_member_ready(uuid,text,uuid) to service_role;

do $$
declare signature text:='public.adle_persist_canonical_intake_r8b_delegate(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text)'; definition text; old_guard text; new_guard text;
begin
 select pg_get_functiondef(signature::regprocedure) into definition;
 old_guard := ') then raise exception ''Base Word candidate lacks an exact release-bound reviewed family relationship''; end if;';
 new_guard := ') and not public.adle_published_base_word_intake_member_ready(p_canonical_word_id,p_micro_skill_key,p_route_activation_id) then raise exception ''Base Word candidate lacks an exact release-bound reviewed family relationship''; end if;';
 if position(old_guard in definition)=0 then raise exception 'BASE_INTAKE_EXTENSION_GUARD_NOT_FOUND'; end if;
 execute replace(definition,old_guard,new_guard);
end $$;
