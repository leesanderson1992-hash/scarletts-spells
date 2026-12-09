begin;

-- One bounded lookup per word, including unpublished lesson decisions. Learner
-- readers continue to use only the immutable published payload.
create or replace view public.teaching_dictionary_current_ment_lesson_choices
with (security_invoker = true) as
select distinct on (canonical_word_id) canonical_word_id, id as version_id,
  content#>>'{content,partsMeaningSenseId}' as sense_id,
  coalesce(content#>>'{content,partsMeaningExplanation}', '') as explanation
from public.teaching_dictionary_route_content_versions
where route_id = 'dynamic_affix_word_lab' and micro_skill_key = 'D4_MOR_SUFFIXES_MENT'
order by canonical_word_id, published_at desc, id desc;
revoke all on public.teaching_dictionary_current_ment_lesson_choices from public, anon, authenticated;
grant select on public.teaching_dictionary_current_ment_lesson_choices to service_role;
notify pgrst, 'reload schema';
commit;
