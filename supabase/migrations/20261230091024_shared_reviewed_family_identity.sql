begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- One transaction lock and identity policy for exact-sense authoring. This
-- changes no existing family, membership, publication or evidence group.
create function public.resolve_reviewed_family_identity_v1(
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
  return null;
end $$;
revoke all on function public.resolve_reviewed_family_identity_v1(uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.resolve_reviewed_family_identity_v1(uuid,text,text) to service_role;

-- Keep established signatures and their complete validation. All callers use
-- the shared resolver while their original morphology rules stay in force.
do $patch$
declare body text; needle text; replacement text;
begin
  select pg_get_functiondef('public.create_reviewed_free_base_family_from_sense(uuid,uuid,text,uuid,text,text,text,uuid,text)'::regprocedure) into body;
  needle:=$old$  v_key:=regexp_replace(lower(v_base.normalised_word)$old$;
  replacement:=$new$  v_key:=public.resolve_reviewed_family_identity_v1(p_base_word_id,p_base_sense_id,'free_base');
  if v_key is not null then
    if not exists(select 1 from teaching_dictionary_current_sense_family_memberships
      where canonical_word_id=p_base_word_id and sense_id=p_base_sense_id
        and sense_morphology_id=v_base_analysis.id and family_key=v_key
        and component_part_id=v_base_part->>'id' and relationship_kind='free_base') then
      perform public.review_teaching_dictionary_sense_family_membership(
        p_request_id,p_base_word_id,p_base_sense_id,v_base_analysis.id,v_key,
        v_base_part->>'id','free_base','approve',p_reviewer,p_source_reference);
    end if;
    if p_word_id<>p_base_word_id and not exists(
      select 1 from teaching_dictionary_current_sense_family_memberships
      where canonical_word_id=p_word_id and sense_id=p_word_sense_id
        and sense_morphology_id=v_word_analysis.id and family_key=v_key
        and component_part_id=p_component_part_id and relationship_kind=p_relationship_kind
    ) then
      perform public.review_teaching_dictionary_sense_family_membership(
        gen_random_uuid(),p_word_id,p_word_sense_id,v_word_analysis.id,v_key,
        p_component_part_id,p_relationship_kind,'approve',p_reviewer,p_source_reference);
    end if;
    return v_key;
  end if;
  v_key:=regexp_replace(lower(v_base.normalised_word)$new$;
  if position(needle in body)=0 then raise exception 'FAMILY_IDENTITY_CREATOR_PREIMAGE_CHANGED'; end if;
  execute replace(body,needle,replacement);

end;
$patch$;

-- The older suggestion form pins global morphology IDs. Accept those only
-- when their full reviewed structure matches the exact current sense facts.
-- New callers may pin the sense-analysis ID directly.
create or replace function public.create_reviewed_lexical_free_base_family_for_sense(
 p_request_id uuid,p_base_word_id uuid,p_word_id uuid,
 p_base_morphology_id uuid,p_word_morphology_id uuid,
 p_base_sense_id text,p_word_sense_id text,p_component_part_id text,
 p_relationship_kind text,p_source_reference text,p_reviewer uuid,p_approval_reference text
) returns text language plpgsql security definer
set search_path=public,pg_temp as $$
begin
 if p_base_morphology_id is null or p_word_morphology_id is null
   or nullif(btrim(p_approval_reference),'') is null then
   raise exception 'FAMILY_IDENTITY_FACTS_CHANGED';
 end if;
 if exists(
   select 1 from (values(p_base_word_id,p_base_sense_id,p_base_morphology_id),
     (p_word_id,p_word_sense_id,p_word_morphology_id)) expected(word_id,sense_id,morphology_id)
   left join teaching_dictionary_current_sense_morphology current
     on current.canonical_word_id=expected.word_id and current.sense_id=expected.sense_id
   where current.id is null or (current.id<>expected.morphology_id and not exists(
     select 1 from canonical_teaching_dictionary_word_morphology old
     where old.id=expected.morphology_id and old.canonical_word_id=expected.word_id
       and old.row_status='active' and old.analysis_status='approved'
       and old.review_status='approved_for_first_exposure'
       and old.morphology_parts=current.morphology_parts
       and old.morphology_joins=current.morphology_joins
       and old.morphology_transformations=current.morphology_transformations
       and old.word_sum=current.word_sum
   ))
 ) then raise exception 'FAMILY_IDENTITY_FACTS_CHANGED'; end if;
 return public.create_reviewed_free_base_family_from_sense(
   p_request_id,p_base_word_id,p_base_sense_id,p_word_id,p_word_sense_id,
   p_component_part_id,p_relationship_kind,p_reviewer,p_source_reference);
end $$;


-- Complete bases retain their deeper canonical parts. Their existing reviewed
-- adapters now resolve the same identity instead of guessing a new key.
do $patch$
declare signature text; body text; needle text; replacement text;
begin
  foreach signature in array array[
    'public.review_complete_verb_base_family(uuid,text,text,uuid,text)',
    'public.review_plural_complete_noun_base_family(uuid,text,text,uuid,text,text)'
  ] loop
    select pg_get_functiondef(signature::regprocedure) into body;
    needle:=$old$ k:=coalesce(nullif(p_existing_family,''),$old$;
    replacement:=$new$ k:=public.resolve_reviewed_family_identity_v1(p_word,p_sense,'free_base');
 if nullif(p_existing_family,'') is not null and not exists(
   select 1 from teaching_dictionary_families_with_current_meaning
   where family_key=p_existing_family and canonical_family_key=k
 ) then raise exception 'FAMILY_IDENTITY_CONFLICT'; end if;
 k:=coalesce(k,$new$;
    if position(needle in body)=0 then raise exception 'FAMILY_IDENTITY_COMPLETE_BASE_PREIMAGE_CHANGED: %',signature; end if;
    execute replace(body,needle,replacement);
  end loop;

  select pg_get_functiondef('public.create_reviewed_root_family_from_entry(uuid,text,text,text,text,uuid)'::regprocedure) into body;
  needle:=$old$  k:=regexp_replace(w.normalised_word,$old$;
  replacement:=$new$  k:=public.resolve_reviewed_family_identity_v1(p_word,p_sense,'bound_root');
  if k is not null then return k; end if;
  k:=regexp_replace(w.normalised_word,$new$;
  if position(needle in body)=0 then raise exception 'FAMILY_IDENTITY_ROOT_PREIMAGE_CHANGED'; end if;
  execute replace(body,needle,replacement);

  -- The old CSV compatibility publisher still needs the older signature. Keep
  -- it, but serialize against exact-sense authoring and refuse parallel keys.
  select pg_get_functiondef('public.create_reviewed_lexical_free_base_family(uuid,uuid,uuid,uuid,text,text,text,text,text,text,text,text)'::regprocedure) into body;
  needle:=$old$  v_key:=regexp_replace(lower(v_base.normalised_word)$old$;
  replacement:=$new$  perform pg_advisory_xact_lock(hashtextextended('reviewed-family-word:'||p_base_word_id::text,0));
  if exists(
    select 1 from (select distinct on(family_key) *
      from teaching_dictionary_families_with_current_meaning
      where canonical_base_word_id=p_base_word_id order by family_key,revision desc) f
    where f.is_current_family and f.review_status='approved' and f.base_kind='free_base'
      and f.base_part_of_speech=p_base_part_of_speech and btrim(f.base_meaning)=btrim(p_base_meaning)
  ) then raise exception 'FAMILY_IDENTITY_EXISTING_FAMILY_REQUIRED'; end if;
  v_key:=regexp_replace(lower(v_base.normalised_word)$new$;
  if position(needle in body)=0 then raise exception 'FAMILY_IDENTITY_COMPATIBILITY_PREIMAGE_CHANGED'; end if;
  execute replace(body,needle,replacement);
end;
$patch$;
notify pgrst,'reload schema';
commit;
