begin;
set local lock_timeout='5s';

-- Compatibility adapter for spelling consumers of the shared reviewed facts.
-- It preserves the existing view's row shape and grammatical exclusions.
create function public.teaching_dictionary_spelling_family_memberships_v1(
 p_words uuid[] default null,p_families text[] default null)
returns setof public.teaching_dictionary_current_sense_family_memberships
language plpgsql stable security definer
set search_path=public,pg_temp set jit=off as $$
declare words uuid[];
begin
 if p_words is null and p_families is null
  or coalesce(cardinality(p_words),0)>5000
  or coalesce(cardinality(p_families),0)>500 then
  raise exception 'SPELLING_FAMILY_BOUNDED_SCOPE_REQUIRED';
 end if;
 if p_words is not null then
  select array_agg(w.word_id order by w.word_id) into words from (select distinct unnest(p_words) word_id) w;
 else
  select array_agg(w.canonical_word_id order by w.canonical_word_id) into words
  from (select distinct e.canonical_word_id from teaching_dictionary_sense_family_membership_events e
    where e.family_key=any(p_families) order by e.canonical_word_id limit 5001) w;
 end if;
 if coalesce(cardinality(words),0)>5000 then raise exception 'SPELLING_FAMILY_BOUNDED_SCOPE_REQUIRED';end if;
 return query
 with batches as (
  select array_agg(w.word_id order by w.ord) ids
  from unnest(coalesce(words,array[]::uuid[])) with ordinality w(word_id,ord)
  group by (w.ord-1)/500
 ), reviewed as materialized (
  select r.* from batches b cross join lateral teaching_dictionary_reviewed_family_relationships_v1(b.ids) r
  where r.spelling_projection_member and (p_families is null or r.family_key=any(p_families))
 )
 select r.id,r.canonical_word_id,r.sense_id,r.sense_morphology_id,r.family_key,
  r.current_family_revision,r.component_part_id,f.base_meaning,r.relationship_kind,e.reviewed_by,e.reviewed_at
 from reviewed r
 join teaching_dictionary_sense_family_membership_events e on e.id=r.id
 join teaching_dictionary_families_with_current_meaning f
  on f.family_key=r.family_key and f.revision=r.current_family_revision
 order by r.canonical_word_id,r.sense_id,r.family_key,r.component_part_id;
end $$;
revoke all on function public.teaching_dictionary_spelling_family_memberships_v1(uuid[],text[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_spelling_family_memberships_v1(uuid[],text[]) to service_role;
notify pgrst,'reload schema';
commit;
