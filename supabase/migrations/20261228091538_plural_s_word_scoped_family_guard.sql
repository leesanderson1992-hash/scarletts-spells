begin;
-- Preserve every regular plural approval/relationship/choice/binding check.
-- Constants for each selected word let Postgres scope the current morphology
-- views before their DISTINCT/relationship joins. A correlated VALUES pair
-- previously materialised unrelated analyses for every published spelling.
set local lock_timeout = '3s';
do $migration$
declare definition text;
 old_predicate text := $old$ and not exists(select 1 from (values((w->>'canonicalWordId')::uuid,w->>'senseId'),((w->>'baseCanonicalWordId')::uuid,w->>'baseSenseId')) needed(id,sense) where not (needed.id=(w->>'baseCanonicalWordId')::uuid and exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=w->>'familyKey' and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=needed.id and f.canonical_base_sense_id=needed.sense)) and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id where fm.canonical_word_id=needed.id and fm.sense_id=needed.sense and fm.family_key=w->>'familyKey'))
$old$;
 new_predicate text := $new$ and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'canonicalWordId')::uuid and ma.sense_id=w->>'senseId' where fm.canonical_word_id=(w->>'canonicalWordId')::uuid and fm.sense_id=w->>'senseId' and fm.family_key=w->>'familyKey')
 and (exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=w->>'familyKey' and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=(w->>'baseCanonicalWordId')::uuid and f.canonical_base_sense_id=w->>'baseSenseId') or exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and ma.sense_id=w->>'baseSenseId' where fm.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and fm.sense_id=w->>'baseSenseId' and fm.family_key=w->>'familyKey'))
$new$;
begin
 select pg_get_functiondef('public.adle_plural_s_word_current_v1(jsonb,text)'::regprocedure) into strict definition;
 if position(old_predicate in definition)=0 then
  if position(new_predicate in definition)>0 then return;end if;
  raise exception 'PLURAL_WORD_SCOPE_PREIMAGE_CHANGED';
 end if;
 execute replace(definition,old_predicate,new_predicate);
end $migration$;
notify pgrst,'reload schema';
commit;
