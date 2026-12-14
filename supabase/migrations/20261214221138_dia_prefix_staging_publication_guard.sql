begin;
-- Keep all existing publication scopes. Dia is admitted only in staging.
alter table public.teaching_dictionary_prefix_publish_jobs
 drop constraint teaching_dictionary_prefix_publish_jobs_micro_skill_key_check;
alter table public.teaching_dictionary_prefix_publish_jobs
 add constraint teaching_dictionary_prefix_publish_jobs_micro_skill_key_check check (
 micro_skill_key in ('D4_MOR_PREFIXES_UN','D4_MOR_PREFIXES_DIS_MIS',
 'D4_MOR_PREFIXES_IN_IM_IL_IR','D4_MOR_PREFIXES_RE_PRE','D4_MOR_PREFIXES_SUB_INTER_SUPER')
 or (micro_skill_key='D4_MOR_PREFIXES_DIA' and environment_key='staging'));
commit;
