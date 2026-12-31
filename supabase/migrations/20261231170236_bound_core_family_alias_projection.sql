-- Guard ordinary keys before planning reviewed core alias facts.
CREATE OR REPLACE FUNCTION public.reviewed_core_family_alias_valid_v1(p_old text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET jit TO 'off'
AS $function$
begin
 -- Avoid planning the complete Dictionary snapshot graph for ordinary keys.
 if not exists(select 1 from teaching_dictionary_lexical_family_successions s
   where s.old_family_key=p_old and s.equivalence_review->>'kind'='reviewed_related_core_meanings') then
   return false;
 end if;
 return exists(select 1 from teaching_dictionary_lexical_family_successions s
  join teaching_dictionary_core_family_reviews c on c.id::text=s.equivalence_review->>'coreReviewId' and c.family_key=s.canonical_family_key
  join teaching_dictionary_families_with_current_meaning old on old.family_key=s.old_family_key and old.revision=s.old_revision
  where s.old_family_key=p_old and s.equivalence_review->>'kind'='reviewed_related_core_meanings'
   and old.canonical_base_word_id=s.canonical_base_word_id
   and old.canonical_base_sense_id=s.equivalence_review->>'sourceSenseId'
   and old.base_kind='free_base' and old.review_status='approved'
   and reviewed_core_family_accepts_meaning_v1(s.canonical_family_key,s.canonical_base_word_id,s.canonical_base_sense_id)
   and reviewed_core_family_accepts_meaning_v1(s.canonical_family_key,s.canonical_base_word_id,s.equivalence_review->>'sourceSenseId')
   and not exists(select 1 from canonical_teaching_dictionary_lexical_base_families n where n.family_key=old.family_key and n.revision>old.revision));
end;
$function$;

CREATE OR REPLACE FUNCTION public.teaching_dictionary_reviewed_family_relationships_v1(p_words uuid[])
 RETURNS TABLE(id uuid, canonical_word_id uuid, sense_id text, sense_morphology_id uuid, family_key text, canonical_family_key text, current_family_revision integer, is_current_family boolean, base_id uuid, base_sense_id text, base text, base_kind text, base_part_of_speech text, component_part_id text, relationship_kind text, grammatical_classification text, spelling_projection_member boolean, component jsonb, morphology_parts jsonb, morphology_transformations jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET jit TO 'off'
AS $function$
begin
 if p_words is null or cardinality(p_words)>500 then raise exception 'FAMILY_RELATIONSHIP_WORD_SCOPE_REQUIRED';end if;
 return query
 with latest as materialized (
  select distinct on(e.canonical_word_id,e.sense_id,e.family_key,e.component_part_id) e.*
  from public.teaching_dictionary_sense_family_membership_events e
  where e.canonical_word_id=any(p_words)
  order by e.canonical_word_id,e.sense_id,e.family_key,e.component_part_id,e.event_sequence desc
 ), alias_candidates as materialized (
  select distinct s.old_family_key from teaching_dictionary_lexical_family_successions s
  join latest e on e.family_key=s.old_family_key
  where s.equivalence_review->>'kind'='reviewed_related_core_meanings'
 ), valid_aliases as materialized (
  select c.old_family_key from alias_candidates c
  where reviewed_core_family_alias_valid_v1(c.old_family_key)
 ), families as materialized (
  select distinct on(f.family_key) f.* from public.teaching_dictionary_families_with_current_meaning f
  where f.family_key in(select e.family_key from latest e)
  order by f.family_key,f.revision desc
 )
 select e.id,e.canonical_word_id,e.sense_id,e.sense_morphology_id,e.family_key,
  f.canonical_family_key,f.revision,(f.is_current_family or exists(select 1 from valid_aliases va where va.old_family_key=e.family_key)),f.canonical_base_word_id,
  f.canonical_base_sense_id,f.base_lemma,f.base_kind,f.base_part_of_speech,
  e.component_part_id,e.relationship_kind,g.relation_kind,(g.canonical_word_id is null),
  (select part from jsonb_array_elements(m.morphology_parts) part where part->>'id'=e.component_part_id limit 1),
  m.morphology_parts,m.morphology_transformations
 from latest e
 join lateral(select ma.* from public.teaching_dictionary_current_sense_morphology ma
  where ma.canonical_word_id=e.canonical_word_id and ma.sense_id=e.sense_id offset 0) m
  on m.id=e.sense_morphology_id
 join families f on f.family_key=e.family_key and f.review_status='approved'
 left join public.teaching_dictionary_grammatical_family_links g
  on g.canonical_word_id=e.canonical_word_id and g.family_key=e.family_key
 where e.action='approve' and (not exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=e.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings') or exists(select 1 from valid_aliases va where va.old_family_key=e.family_key))
  and (f.canonical_base_sense_id is not null or f.base_meaning=e.base_meaning)
  and not exists(select 1 from public.teaching_dictionary_family_meaning_changes ch
   where ch.canonical_word_id=f.canonical_base_word_id and ch.sense_id=f.canonical_base_sense_id and ch.changed_at>=e.reviewed_at)
  and not exists(select 1 from public.teaching_dictionary_spelling_family_link_removals r
   where r.canonical_word_id=e.canonical_word_id and r.family_key=e.family_key);
end $function$;

-- Reuse validity already checked by the scoped shared reader; do not re-plan
-- the complete family fact graph for every projected field of each row.
CREATE OR REPLACE FUNCTION public.teaching_dictionary_spelling_family_memberships_v1(p_words uuid[] DEFAULT NULL::uuid[], p_families text[] DEFAULT NULL::text[])
 RETURNS SETOF teaching_dictionary_current_sense_family_memberships
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET jit TO 'off'
AS $function$
declare words uuid[]; valid_alias_keys text[];
begin
 if p_words is null and p_families is null
  or coalesce(cardinality(p_words),0)>5000
  or coalesce(cardinality(p_families),0)>500 then
  raise exception 'SPELLING_FAMILY_BOUNDED_SCOPE_REQUIRED';
 end if;
 if p_words is not null then
  select array_agg(w.word_id order by w.word_id) into words from (select distinct unnest(p_words) word_id) w;
 else
  with candidates as materialized (
    select s.old_family_key from teaching_dictionary_lexical_family_successions s
    where s.canonical_family_key=any(p_families)
      and s.equivalence_review->>'kind'='reviewed_related_core_meanings'
  ) select array_agg(c.old_family_key) into valid_alias_keys from candidates c
    where reviewed_core_family_alias_valid_v1(c.old_family_key);
  select array_agg(w.canonical_word_id order by w.canonical_word_id) into words
  from (select distinct e.canonical_word_id from teaching_dictionary_sense_family_membership_events e
    where (e.family_key=any(p_families) or e.family_key=any(coalesce(valid_alias_keys,array[]::text[]))) order by e.canonical_word_id limit 5001) w;
 end if;
 if coalesce(cardinality(words),0)>5000 then raise exception 'SPELLING_FAMILY_BOUNDED_SCOPE_REQUIRED';end if;
 return query
 with batches as (
  select array_agg(w.word_id order by w.ord) ids
  from unnest(coalesce(words,array[]::uuid[])) with ordinality w(word_id,ord)
  group by (w.ord-1)/500
 ), reviewed as materialized (
  select r.* from batches b cross join lateral teaching_dictionary_reviewed_family_relationships_v1(b.ids) r
  where r.spelling_projection_member and (p_families is null or r.family_key=any(p_families) or (r.canonical_family_key=any(p_families) and (r.is_current_family and exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=r.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings'))))
 )
 select r.id,r.canonical_word_id,r.sense_id,r.sense_morphology_id,case when (r.is_current_family and exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=r.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings')) then r.canonical_family_key else r.family_key end,
  case when (r.is_current_family and exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=r.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings')) then (select max(cf.revision) from teaching_dictionary_families_with_current_meaning cf where cf.family_key=r.canonical_family_key) else r.current_family_revision end,r.component_part_id,f.base_meaning,r.relationship_kind,e.reviewed_by,e.reviewed_at
 from reviewed r
 join teaching_dictionary_sense_family_membership_events e on e.id=r.id
 join teaching_dictionary_families_with_current_meaning f
  on f.family_key=r.family_key and f.revision=r.current_family_revision
 order by r.canonical_word_id,r.sense_id,r.family_key,r.component_part_id;
end $function$;
