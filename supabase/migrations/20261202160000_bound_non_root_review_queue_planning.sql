begin;
-- Non-root lesson requests must not plan the root ancestry views. Separate the
-- branch before SQL planning while retaining the exact queue/exclusion rules.
CREATE OR REPLACE FUNCTION public.teaching_dictionary_lesson_review_queue(p_environment text, p_skill text, p_word uuid DEFAULT NULL::uuid)
 RETURNS TABLE(word_id uuid, word text, sense_id text, micro_skill_key text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET jit TO 'off'
AS $function$

#variable_conflict use_column
begin
 if p_skill is not null and p_skill not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS') then
   return query
   select q.* from public.teaching_dictionary_lesson_review_queue_before_root_language(p_environment,p_skill,p_word) q
   join public.micro_skill_catalog c on c.micro_skill_key=q.micro_skill_key and c.is_active and c.is_assignable
   where q.micro_skill_key not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS');
   return;
 end if;
 return query
with sources as (
 select q.* from public.teaching_dictionary_lesson_review_queue_before_root_language(p_environment,p_skill,p_word) q
 join public.micro_skill_catalog c on c.micro_skill_key=q.micro_skill_key and c.is_active and c.is_assignable
 where (p_skill is null or p_skill not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS'))
 and q.micro_skill_key not in ('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS')
 union all
 select a.canonical_word_id,w.display_word,a.sense_id,a.micro_skill_key
 from public.teaching_dictionary_root_language_assignments a
 join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id
 where a.assignment_role='family_member' and p_environment in ('staging','production')
 and (p_skill is not null or p_word is not null)
 and (p_skill is null or a.micro_skill_key=p_skill) and (p_word is null or a.canonical_word_id=p_word)
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions x
 where x.environment_key=p_environment and x.micro_skill_key=a.micro_skill_key and x.canonical_word_id=a.canonical_word_id
 and x.reviewed_at>=a.source_reviewed_at)
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
 join public.teaching_dictionary_pair_decision_events e on e.id=d.id
 where d.environment_key=p_environment and d.micro_skill_key=a.micro_skill_key and d.canonical_word_id=a.canonical_word_id
 and d.action='deassign' and e.decided_at>=a.source_reviewed_at)
 )
 select word_id,word,case when count(distinct sense_id)=1 and bool_and(sense_id is not null)
 then min(sense_id) end,micro_skill_key from sources group by word_id,word,micro_skill_key order by word_id,micro_skill_key;
end;
$function$;
notify pgrst,'reload schema';
commit;
