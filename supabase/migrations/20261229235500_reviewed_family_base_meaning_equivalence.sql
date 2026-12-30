begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- An explicit same-meaning review permits family consolidation while keeping
-- every older meaning ID and saved lesson. It cannot equate distinct meanings.
alter table public.teaching_dictionary_lexical_family_successions
 add column equivalence_review jsonb;
alter table public.teaching_dictionary_lexical_family_successions
 add constraint lexical_family_equivalence_review_object
 check(equivalence_review is null or jsonb_typeof(equivalence_review)='object');
comment on column public.teaching_dictionary_lexical_family_successions.equivalence_review is
 'Immutable reviewed snapshots for identical base meanings with different IDs. Does not rewrite meanings, parts, lesson bindings or saved snapshots.';

create function public.teaching_dictionary_family_base_senses_equivalent(
 p_word uuid,p_old_sense text,p_canonical_sense text,p_review jsonb
) returns boolean language plpgsql stable security definer
 set search_path=public,pg_temp as $$
declare senses jsonb; old_sense jsonb; canonical_sense jsonb; pronunciation jsonb; spelling text;
begin
 if p_review is null or jsonb_typeof(p_review)<>'object'
   or p_review->>'kind' is distinct from 'identical_reviewed_base_meaning'
   or p_old_sense is null or p_canonical_sense is null
   or p_old_sense=p_canonical_sense then return false; end if;
 select s.sense_set,w.display_word into senses,spelling
 from public.teaching_dictionary_reviewed_sense_sets s
 join public.canonical_teaching_dictionary_words w on w.id=s.canonical_word_id
 where s.canonical_word_id=p_word and w.row_status='active'
   and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB';
 select value into old_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_old_sense;
 select value into canonical_sense from jsonb_array_elements(senses->'senses') where value->>'id'=p_canonical_sense;
 select value into pronunciation from jsonb_array_elements(senses->'pronunciations')
   where value->>'id'=canonical_sense->>'pronunciationId';
 if old_sense is null or canonical_sense is null or pronunciation is null
   or old_sense-'id' is distinct from canonical_sense-'id'
   or p_review->'oldSense' is distinct from old_sense
   or p_review->'canonicalSense' is distinct from canonical_sense
   or p_review->'pronunciation' is distinct from pronunciation then return false; end if;
 -- Both IDs must still describe the same approved complete base.
 return (select count(*)=2 from public.teaching_dictionary_current_sense_morphology m
   where m.canonical_word_id=p_word and m.sense_id in(p_old_sense,p_canonical_sense)
     and jsonb_array_length(m.morphology_parts)=1
     and m.morphology_parts#>>'{0,kind}'='base'
     and m.morphology_parts#>>'{0,sourceText}'=spelling
     and m.morphology_parts#>>'{0,surfaceText}'=spelling);
end $$;
revoke all on function public.teaching_dictionary_family_base_senses_equivalent(uuid,text,text,jsonb)
 from public,anon,authenticated;
grant execute on function public.teaching_dictionary_family_base_senses_equivalent(uuid,text,text,jsonb) to service_role;

-- Keep all existing approval, root-reclassification, identity and cycle guards.
-- Only the different-sense-ID clause gains this explicit exact-facts review.
do $guard$
declare body text; old_clause text; replacement text;
begin
 select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) into body;
 old_clause:='or (old_effective.canonical_base_sense_id is not null and old_effective.canonical_base_sense_id is distinct from new.canonical_base_sense_id)';
 replacement:='or (old_effective.canonical_base_sense_id is not null and old_effective.canonical_base_sense_id is distinct from new.canonical_base_sense_id
     and not public.teaching_dictionary_family_base_senses_equivalent(new.canonical_base_word_id,
       old_effective.canonical_base_sense_id,new.canonical_base_sense_id,new.equivalence_review))';
 if position(old_clause in body)=0 then raise exception 'FAMILY_SUCCESSION_GUARD_CHANGED'; end if;
 execute replace(body,old_clause,replacement);
end $guard$;
notify pgrst,'reload schema';
commit;
