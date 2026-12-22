begin;
-- A cached generic plan loses the word/skill selectivity inside this PL/pgSQL
-- queue wrapper. Keep its existing approval/exclusion SQL and plan each call
-- with its actual arguments. This changes no Dictionary or learner facts.
alter function public.teaching_dictionary_lesson_review_queue(text,text,uuid)
  set plan_cache_mode = 'force_custom_plan';
notify pgrst, 'reload schema';
commit;
