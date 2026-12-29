-- Disposable staging proof. Apply only through the pinned staging DB harness.
-- Grammar stays outside every spelling-only view.
do $guard$
begin
  if current_setting('scarlett.staging_proof_project', true) is distinct from 'qkpjbajicacbrphthibk' then
    raise exception 'IRREGULAR_PLURAL_STAGING_PROOF_REQUIRED';
  end if;
end
$guard$;

create or replace function public.staging_irregular_plural_saved_links(p_words uuid[])
returns table(word_id uuid, sense_id text, family_key text, base_id uuid, base_sense_id text, base text, component_id text)
language sql stable security invoker set search_path to 'public', 'pg_temp'
as $function$
  with latest as (
    select distinct on (e.canonical_word_id, e.sense_id, e.family_key, e.component_part_id) e.*
    from public.teaching_dictionary_sense_family_membership_events e
    where e.canonical_word_id = any(p_words)
    order by e.canonical_word_id, e.sense_id, e.family_key, e.component_part_id, e.event_sequence desc
  ), family as (
    select distinct on (f.family_key) f.*
    from public.teaching_dictionary_families_with_current_meaning f
    where f.family_key in (select e.family_key from latest e)
    order by f.family_key, f.revision desc
  )
  select e.canonical_word_id, e.sense_id, e.family_key, b.id, f.canonical_base_sense_id,
         b.normalised_word, e.component_part_id
  from latest e
  join public.teaching_dictionary_grammatical_family_links g
    on (g.canonical_word_id, g.family_key) = (e.canonical_word_id, e.family_key)
  join family f on f.family_key = e.family_key
  join public.teaching_dictionary_current_sense_morphology m
    on (m.id, m.canonical_word_id, m.sense_id) = (e.sense_morphology_id, e.canonical_word_id, e.sense_id)
  join public.canonical_teaching_dictionary_words w on w.id = e.canonical_word_id
  join public.canonical_teaching_dictionary_words b on b.id = f.canonical_base_word_id
  join public.teaching_dictionary_reviewed_sense_sets ws on ws.canonical_word_id = w.id
  join public.teaching_dictionary_reviewed_sense_sets bs on bs.canonical_word_id = b.id
  where e.action = 'approve' and e.relationship_kind = 'irregular_inflection'
    and g.relation_kind = 'grammatical_form'
    and f.is_current_family and f.review_status = 'approved' and f.base_kind = 'free_base'
    and w.dialect_code = 'en-GB' and b.dialect_code = 'en-GB'
    and w.row_status = 'active' and b.row_status = 'active'
    and w.review_status = 'approved_for_first_exposure' and b.review_status = 'approved_for_first_exposure'
    and exists (select 1 from jsonb_array_elements(ws.sense_set->'senses') s
      where s->>'id' = e.sense_id and s->>'partOfSpeech' = 'noun')
    and exists (select 1 from jsonb_array_elements(bs.sense_set->'senses') s
      where s->>'id' = f.canonical_base_sense_id and s->>'partOfSpeech' = 'noun')
    and jsonb_array_length(m.morphology_parts) = 1
    and m.morphology_parts->0->>'id' = e.component_part_id
    and m.morphology_parts->0->>'kind' = 'base'
    and m.morphology_parts->0->>'sourceText' = b.normalised_word
    and m.morphology_parts->0->>'surfaceText' = w.normalised_word
    and w.normalised_word <> b.normalised_word
    and w.normalised_word not in (b.normalised_word || 's', b.normalised_word || 'es')
    and not exists (select 1 from public.teaching_dictionary_family_meaning_changes ch
      where ch.canonical_word_id = b.id and ch.sense_id = f.canonical_base_sense_id and ch.changed_at >= e.reviewed_at)
    and not exists (select 1 from public.teaching_dictionary_spelling_family_link_removals r
      where (r.canonical_word_id, r.family_key) = (e.canonical_word_id, e.family_key))
$function$;

revoke all on function public.staging_irregular_plural_saved_links(uuid[]) from public, anon, authenticated;
grant execute on function public.staging_irregular_plural_saved_links(uuid[]) to service_role;

-- Widen only the irregular plural target gate. The existing base and facts
-- checks, choice identity, exclusions and spelling-only branch still apply.
do $patch$
declare
  save_def text := pg_get_functiondef('public.save_reviewed_plural_irregular_choice'::regproc);
  current_def text := pg_get_functiondef('public.adle_plural_irregular_word_current_v1'::regproc);
  prior text;
begin
  if md5(save_def) <> '534f143d2354b2399a75625bd1020f37'
     or md5(current_def) <> '42a5e6b998ea9167580ab4a9c5e159ac'
  then raise exception 'IRREGULAR_PLURAL_STAGING_PROOF_PREIMAGE_CHANGED'; end if;

  prior := 'and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm';
  if strpos(save_def, prior) = 0 then raise exception 'IRREGULAR_PLURAL_SAVE_GUARD_MISSING'; end if;
  execute replace(save_def, prior, $save$and not (p_environment = 'staging' and required.word_id = p_word
   and exists(select 1 from public.staging_irregular_plural_saved_links(array[p_word]) g
     where g.sense_id = p_sense and g.base_id = p_base and g.base_sense_id = p_base_sense and g.family_key = p_family))
   and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm$save$);

  prior := split_part(split_part(current_def, ' and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships', 2), E'\n', 1);
  if nullif(prior, '') is null then raise exception 'IRREGULAR_PLURAL_CURRENT_GUARD_MISSING'; end if;
  prior := ' and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships' || prior;
  execute replace(current_def, prior, ' and (' || substr(prior, 6) || $current$
     or (p_environment = 'staging' and exists(
       select 1 from public.staging_irregular_plural_saved_links(array[(w->>'canonicalWordId')::uuid]) g
       where g.sense_id = w->>'senseId' and g.family_key = w->>'familyKey'
         and g.base_id = (w->>'baseCanonicalWordId')::uuid and g.base_sense_id = w->>'baseSenseId'
     )))$current$);
end
$patch$;
