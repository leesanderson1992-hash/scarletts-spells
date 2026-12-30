begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create or replace function public.resolve_reviewed_family_identity_v1(
  p_word uuid, p_sense text, p_kind text
) returns text language plpgsql security definer
set search_path=public,pg_temp as $$
declare s jsonb; candidates text[]; other_kind boolean;
begin
  if p_word is null or nullif(btrim(p_sense),'') is null
    or p_kind is null or p_kind not in ('free_base','bound_root') then
    raise exception 'FAMILY_IDENTITY_REVIEW_REQUIRED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('reviewed-family-word:'||p_word::text,0));
  select sense into s from teaching_dictionary_reviewed_sense_sets r
    cross join lateral jsonb_array_elements(r.sense_set->'senses') sense
    join canonical_teaching_dictionary_words w on w.id=r.canonical_word_id
    where r.canonical_word_id=p_word and sense->>'id'=p_sense
      and w.row_status='active' and w.dialect_code='en-GB'
      and w.review_status='approved_for_first_exposure';
  if s is null or nullif(btrim(s->>'definition'),'') is null or nullif(btrim(s->>'partOfSpeech'),'') is null
    or (p_kind='bound_root') is distinct from (s->>'partOfSpeech'='root') then
    raise exception 'FAMILY_IDENTITY_KIND_CONFLICT';
  end if;
  with latest as (
    select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning
    where canonical_base_word_id=p_word order by family_key,revision desc
  ) select array_agg(family_key order by family_key),bool_or(base_kind<>p_kind)
    into candidates,other_kind from latest
    where is_current_family and review_status='approved' and (
      canonical_base_sense_id=p_sense or exists(
        select 1 from teaching_dictionary_lexical_family_successions succession
        where succession.canonical_family_key=latest.family_key
          and succession.canonical_base_word_id=p_word
          and public.teaching_dictionary_family_base_senses_equivalent(
            p_word,p_sense,latest.canonical_base_sense_id,succession.equivalence_review)
      )
    );
  if cardinality(candidates)>1 or coalesce(other_kind,false) then
    raise exception 'FAMILY_IDENTITY_CONFLICT';
  end if;
  if cardinality(candidates)=1 then return candidates[1]; end if;
  if exists(select 1 from (
      select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning
      where canonical_base_word_id=p_word order by family_key,revision desc
    ) draft where is_current_family and review_status<>'approved' and canonical_base_sense_id=p_sense
  ) then raise exception 'FAMILY_IDENTITY_REVIEW_REQUIRED'; end if;

  -- Selecting an exact existing definition is an explicit author review. A
  -- different sense ID or merely similar wording is never silently equated.
  with latest as (
    select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning
    where canonical_base_word_id=p_word order by family_key,revision desc
  ) select array_agg(family_key order by family_key) into candidates from latest
    where is_current_family and review_status='approved' and base_kind=p_kind
      and base_part_of_speech=s->>'partOfSpeech'
      and btrim(base_meaning)=btrim(s->>'definition');
  if cardinality(candidates)>1 then raise exception 'FAMILY_IDENTITY_CONFLICT'; end if;
  if cardinality(candidates)=1 then
    if exists(select 1 from teaching_dictionary_families_with_current_meaning
      where family_key=candidates[1] and canonical_base_sense_id is not null) then
      raise exception 'FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED';
    end if;
    return candidates[1];
  end if;
  -- An older, unanchored meaning may be a restatement of this selection.
  -- Resolve that uncertainty before allowing another family edition. An
  -- anchored, still-present different meaning may legitimately have its own.
  if exists(select 1 from (
      select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning
      where canonical_base_word_id=p_word order by family_key,revision desc
    ) legacy where is_current_family and review_status='approved'
      and base_kind=p_kind and base_part_of_speech=s->>'partOfSpeech'
      and (canonical_base_sense_id is null or not exists(
        select 1 from teaching_dictionary_reviewed_sense_sets reviewed,
          lateral jsonb_array_elements(reviewed.sense_set->'senses') meaning
        where reviewed.canonical_word_id=p_word and meaning->>'id'=legacy.canonical_base_sense_id
      ))
  ) then raise exception 'FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED'; end if;
  return null;
end $$;
revoke all on function public.resolve_reviewed_family_identity_v1(uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.resolve_reviewed_family_identity_v1(uuid,text,text) to service_role;

notify pgrst,'reload schema';
commit;
