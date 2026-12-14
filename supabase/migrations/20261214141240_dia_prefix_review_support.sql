begin;
-- Add review infrastructure only. No existing word, approval, assignment,
-- mapping, evidence, queue or activation row is modified by this migration.
insert into public.micro_skill_catalog (
  micro_skill_key, mastery_domain_key, skill_family_key, skill_cluster_key,
  display_name, practice_route, is_assignable, is_active, allowed_template_keys, metadata
)
select 'D4_MOR_PREFIXES_DIA', mastery_domain_key, skill_family_key, skill_cluster_key,
 'Explore the Greek prefix dia-', practice_route, true, true, allowed_template_keys,
 jsonb_build_object('teaching_point','Three meanings: through or across, apart, between',
   'dia_review_version','dia-prefix-review-v1','activation','inactive')
from public.micro_skill_catalog where micro_skill_key='D4_MOR_PREFIXES_UN'
on conflict (micro_skill_key) do nothing;

create table public.teaching_dictionary_prefix_lesson_choices (
 environment_key text not null check (environment_key in ('staging','production')),
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 micro_skill_key text not null references public.micro_skill_catalog(micro_skill_key),
 sense_id text not null check (length(sense_id) between 1 and 200),
 meaning_bin_key text not null check (length(meaning_bin_key) between 1 and 100),
 origin_explanation text not null default '' check (length(origin_explanation)<=1200),
 reviewed_by uuid not null references auth.users(id),
 primary key (environment_key,canonical_word_id,micro_skill_key,sense_id)
);
alter table public.teaching_dictionary_prefix_lesson_choices enable row level security;
revoke all on public.teaching_dictionary_prefix_lesson_choices from public,anon,authenticated;
grant select,insert,update on public.teaching_dictionary_prefix_lesson_choices to service_role;

do $seed$
declare batch uuid; template public.canonical_teaching_dictionary_prefix_profiles%rowtype;
begin
 if exists(select 1 from public.canonical_teaching_dictionary_prefix_profiles where micro_skill_key='D4_MOR_PREFIXES_DIA' and row_status='active') then
   return; -- Never reset an existing profile or its activation state.
 end if;
 select * into template from public.canonical_teaching_dictionary_prefix_profiles
 where micro_skill_key='D4_MOR_PREFIXES_UN' and row_status='active' order by created_at desc limit 1;
 if template.id is null then raise exception 'DIA_PREFIX_TEMPLATE_MISSING'; end if;
 insert into public.canonical_teaching_dictionary_import_batches(source_folder_path,import_mode,batch_status,source_metadata)
 values('dia-prefix-review-v1','admin_import','applied',
  '{"purpose":"Owner-selected dia teaching meanings; word facts remain subject to review","approvalDate":"2026-12-14"}')
 returning id into batch;
 insert into public.canonical_teaching_dictionary_prefix_profiles
 select (jsonb_populate_record(null::public.canonical_teaching_dictionary_prefix_profiles,
  to_jsonb(template)||jsonb_build_object(
   'id',gen_random_uuid(),'import_batch_id',batch,'micro_skill_key','D4_MOR_PREFIXES_DIA',
   'prefix_label','dia-','prefix_text','dia','prefix_meaning','through or across; apart; between',
   'meaning_bins','[{"id":"through_across","label":"Through or across","description":"Passing through or from one side to another.","prefixText":"dia"},{"id":"apart","label":"Apart","description":"Separating or distinguishing.","prefixText":"dia"},{"id":"between","label":"Between","description":"Between people or things.","prefixText":"dia"}]'::jsonb,
   'prefix_choices','[{"text":"dia","label":"dia-","status":"target","meaning":"through or across; apart; between","outcome":null},{"text":"di","label":"di-","status":"unsupported","meaning":null,"outcome":null}]'::jsonb,
   'intro_content','{"title":"The Greek prefix dia-","paragraphs":["Three meanings we will explore: through or across, apart, between."],"examples":[]}'::jsonb,
   'reflection_prompt_key','dia-prefix-reflection-v1','reflection_prompt_text','How did the parts or word history help you remember a word?',
   'production_enabled',false,'row_status','active','review_status','approved_for_first_exposure',
   'source_sheet','owner-approved dia teaching direction','source_row_number',1,'source_row_hash',md5('dia-prefix-review-v1'),
   'source_metadata','{"purpose":"Inactive review profile. No word facts or assignments seeded."}'::jsonb,
   'source_category','internal_authored','source_name','Owner dia teaching direction, 14 December 2026',
   'source_url','https://www.merriam-webster.com/dictionary/dia-',
   'source_licence','internal/project-authored','source_use_note','Approved curriculum categories only. Individual word parts and facts require owner review.',
   'confidence','high','reviewed_by','Owner teaching direction 2026-12-14','reviewed_at',now(),'created_at',now(),'updated_at',now()
  ))).*;
end $seed$;

notify pgrst,'reload schema';
commit;
