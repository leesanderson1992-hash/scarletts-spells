begin;
set local lock_timeout='5s';
set local statement_timeout='45s';

-- Exact saved facts, with the old spelling projection carried separately.
-- No view predicates, membership events, classifications or lesson decisions change.
create or replace function public.teaching_dictionary_reviewed_family_relationships_v1(p_words uuid[])
returns table(id uuid,canonical_word_id uuid,sense_id text,sense_morphology_id uuid,
 family_key text,canonical_family_key text,current_family_revision integer,is_current_family boolean,
 base_id uuid,base_sense_id text,base text,base_kind text,base_part_of_speech text,
 component_part_id text,relationship_kind text,grammatical_classification text,
 spelling_projection_member boolean,component jsonb,morphology_parts jsonb,morphology_transformations jsonb)
language plpgsql stable security definer
set search_path=public,pg_temp
set jit=off
as $function$
begin
 if p_words is null or cardinality(p_words)>500 then raise exception 'FAMILY_RELATIONSHIP_WORD_SCOPE_REQUIRED';end if;
 return query
 with latest as materialized (
  select distinct on(e.canonical_word_id,e.sense_id,e.family_key,e.component_part_id) e.*
  from public.teaching_dictionary_sense_family_membership_events e
  where e.canonical_word_id=any(p_words)
  order by e.canonical_word_id,e.sense_id,e.family_key,e.component_part_id,e.event_sequence desc
 ), families as materialized (
  select distinct on(f.family_key) f.* from public.teaching_dictionary_families_with_current_meaning f
  where f.family_key in(select e.family_key from latest e)
  order by f.family_key,f.revision desc
 )
 select e.id,e.canonical_word_id,e.sense_id,e.sense_morphology_id,e.family_key,
  f.canonical_family_key,f.revision,f.is_current_family,f.canonical_base_word_id,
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
 where e.action='approve'
  and (f.canonical_base_sense_id is not null or f.base_meaning=e.base_meaning)
  and not exists(select 1 from public.teaching_dictionary_family_meaning_changes ch
   where ch.canonical_word_id=f.canonical_base_word_id and ch.sense_id=f.canonical_base_sense_id and ch.changed_at>=e.reviewed_at)
  and not exists(select 1 from public.teaching_dictionary_spelling_family_link_removals r
   where r.canonical_word_id=e.canonical_word_id and r.family_key=e.family_key);
end $function$;
revoke all on function public.teaching_dictionary_reviewed_family_relationships_v1(uuid[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_reviewed_family_relationships_v1(uuid[]) to service_role;

-- Existing narrow adapters delegate to the shared fact read; route validation
-- still requires approved noun meanings, a whole singular base and exact parts.
CREATE OR REPLACE FUNCTION public.teaching_dictionary_saved_irregular_plural_links_v1(p_words uuid[])
 RETURNS TABLE(word_id uuid, sense_id text, family_key text, base_id uuid, base_sense_id text, base text, component_id text, relationship jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select e.canonical_word_id,e.sense_id,e.family_key,b.id,e.base_sense_id,b.normalised_word,e.component_part_id,to_jsonb(e)
  from public.teaching_dictionary_reviewed_family_relationships_v1(p_words) e
  join public.canonical_teaching_dictionary_words w on w.id=e.canonical_word_id
  join public.canonical_teaching_dictionary_words b on b.id=e.base_id
  join public.teaching_dictionary_reviewed_sense_sets ws on ws.canonical_word_id=w.id
  join public.teaching_dictionary_reviewed_sense_sets bs on bs.canonical_word_id=b.id
  where e.relationship_kind='irregular_inflection' and e.grammatical_classification='grammatical_form'
    and e.is_current_family and e.base_kind='free_base'
    and w.dialect_code = 'en-GB' and b.dialect_code = 'en-GB'
    and w.row_status = 'active' and b.row_status = 'active'
    and w.review_status = 'approved_for_first_exposure' and b.review_status = 'approved_for_first_exposure'
    and exists (select 1 from jsonb_array_elements(ws.sense_set->'senses') s
      where s->>'id' = e.sense_id and s->>'partOfSpeech' = 'noun')
    and exists (select 1 from jsonb_array_elements(bs.sense_set->'senses') s
      where s->>'id' = e.base_sense_id and s->>'partOfSpeech' = 'noun')
    and jsonb_array_length(e.morphology_parts) = 1
    and e.morphology_parts->0->>'id' = e.component_part_id
    and e.morphology_parts->0->>'kind' = 'base'
    and e.morphology_parts->0->>'sourceText' = b.normalised_word
    and e.morphology_parts->0->>'surfaceText' = w.normalised_word
    and w.normalised_word <> b.normalised_word
    and w.normalised_word not in (b.normalised_word || 's', b.normalised_word || 'es')
$function$;
revoke all on function public.teaching_dictionary_saved_irregular_plural_links_v1(uuid[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_saved_irregular_plural_links_v1(uuid[]) to service_role;

create or replace function public.staging_irregular_plural_saved_links(p_words uuid[])
 returns table(word_id uuid,sense_id text,family_key text,base_id uuid,base_sense_id text,base text,component_id text)
 language sql stable set search_path=public,pg_temp as $function$
 select distinct r.word_id,r.sense_id,r.family_key,r.base_id,r.base_sense_id,r.base,r.component_id
 from (select array_agg(word_id order by ord) ids from unnest(coalesce(p_words,array[]::uuid[])) with ordinality words(word_id,ord)
  group by (ord-1)/100) scoped
 cross join lateral public.teaching_dictionary_saved_irregular_plural_links_v1(scoped.ids) r;
$function$;
revoke all on function public.staging_irregular_plural_saved_links(uuid[]) from public,anon,authenticated;
grant execute on function public.staging_irregular_plural_saved_links(uuid[]) to service_role;

create or replace function public.production_irregular_plural_saved_links(p_words uuid[])
 returns table(word_id uuid,sense_id text,family_key text,base_id uuid,base_sense_id text,base text,component_id text)
 language sql stable set search_path=public,pg_temp as $function$
 select distinct r.word_id,r.sense_id,r.family_key,r.base_id,r.base_sense_id,r.base,r.component_id
 from (select array_agg(word_id order by ord) ids from unnest(coalesce(p_words,array[]::uuid[])) with ordinality words(word_id,ord)
  group by (ord-1)/100) scoped
 cross join lateral public.teaching_dictionary_saved_irregular_plural_links_v1(scoped.ids) r;
$function$;
revoke all on function public.production_irregular_plural_saved_links(uuid[]) from public,anon,authenticated;
grant execute on function public.production_irregular_plural_saved_links(uuid[]) to service_role;

notify pgrst,'reload schema';
commit;
