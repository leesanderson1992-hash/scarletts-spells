-- Recheck on every governed publication, including updates to already published
-- members, and on support-base/root changes. Publication remains explicit.
create or replace function public.enqueue_adle_intake_word_readiness_change()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_word uuid; v_target text; payload jsonb;
begin
  if tg_op='UPDATE' and to_jsonb(new)=to_jsonb(old) then return new; end if;
  if tg_op='DELETE' then payload:=to_jsonb(old); else payload:=to_jsonb(new); end if;
  v_word := coalesce((payload->>'canonical_word_id')::uuid,(payload->>'canonical_base_word_id')::uuid,case when tg_table_name='canonical_teaching_dictionary_words' then (payload->>'id')::uuid end);
  select normalised_word into v_target from public.canonical_teaching_dictionary_words where id=v_word;
  if v_target is not null then
    perform public.adle_enqueue_canonical_intake_by_target(v_target,'dictionary_readiness_changed',concat(tg_table_name,':',v_word));
  end if;
  -- A reviewed support base/root can unblock words in any lesson. Restrict
  -- fan-out to already waiting candidates; do not scan or admit every member.
  for v_target in
    select distinct candidate.normalized_target_token
    from public.adle_canonical_intake_candidates candidate
    join public.canonical_teaching_dictionary_words dependent on dependent.normalised_word=candidate.normalized_target_token
    where candidate.candidate_state in ('pending_mapping','pending_content','error_retryable')
      and dependent.id is distinct from v_word
      and exists(select 1 from public.teaching_dictionary_sense_family_membership_events membership
        join public.canonical_teaching_dictionary_lexical_base_families family on family.family_key=membership.family_key
        where membership.canonical_word_id=dependent.id
          and (family.canonical_base_word_id=v_word or family.family_key=payload->>'family_key'))
  loop
    perform public.adle_enqueue_canonical_intake_by_target(v_target,'dictionary_dependency_changed',concat(tg_table_name,':',coalesce(v_word::text,payload->>'family_key')));
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_route_content_versions
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_dictation_sentences
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_word_metadata
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_prefix_members
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_suffix_members
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.canonical_teaching_dictionary_lexical_base_families
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_word_readiness_change after insert or update on public.teaching_dictionary_family_meaning_changes
for each row execute function public.enqueue_adle_intake_word_readiness_change();

create trigger enqueue_adle_intake_exclusion_removed after delete on public.teaching_dictionary_bulk_review_exclusions
for each row execute function public.enqueue_adle_intake_word_readiness_change();
