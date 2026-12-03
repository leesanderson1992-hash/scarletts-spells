begin;

-- A reviewed wording edit does not choose a different meaning for a lesson.
-- Reuse only the explicit wording lineage recorded by the existing review
-- transaction. Never infer semantic equivalence from similar definition text.
create function public.revalidate_teaching_dictionary_lesson_wording()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.teaching_dictionary_lesson_sense_bindings b
  set sense_snapshot=s.value
  from jsonb_array_elements(new.sense_set->'senses') s(value)
  where b.canonical_word_id=new.canonical_word_id
    and b.sense_id=s.value->>'id' and b.withdrawn_at is null
    and b.sense_snapshot is distinct from s.value
    and b.sense_snapshot-'definition'=s.value-'definition'
    and b.pronunciation_snapshot is not distinct from (
      select p.value from jsonb_array_elements(new.sense_set->'pronunciations') p(value)
      where p.value->>'id'=s.value->>'pronunciationId'
    )
    and exists (
      select 1 from public.teaching_dictionary_sense_wording_fingerprints w
      where w.canonical_word_id=new.canonical_word_id and w.sense_id=b.sense_id
        and w.current_fingerprint=public.adle_generic_snapshot_json_sha256_v1(s.value)
        and w.prior_fingerprint=public.adle_generic_snapshot_json_sha256_v1(b.sense_snapshot)
    );
  -- Keep the original reviewer/time and all immutable publication snapshots.
  -- Revalidation is continuity of an existing choice, not another approval.
  return new;
end $$;
revoke all on function public.revalidate_teaching_dictionary_lesson_wording() from public,anon,authenticated;

-- PostgreSQL orders same-event triggers by name. Record wording lineage first.
create trigger teaching_dictionary_zz_revalidate_lesson_wording
after update of sense_set on public.teaching_dictionary_reviewed_sense_sets
for each row when (old.sense_set is distinct from new.sense_set)
execute function public.revalidate_teaching_dictionary_lesson_wording();

notify pgrst,'reload schema';
commit;
