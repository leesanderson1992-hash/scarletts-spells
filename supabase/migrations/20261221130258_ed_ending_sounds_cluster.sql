begin;

-- Taxonomy only. Word, resolver, scoring, history and activation records are untouched.
insert into public.micro_skill_clusters(mastery_domain_key,skill_family_key,skill_cluster_key,display_name,is_active,is_assignable,metadata)
values('D4','D4_INF','D4_INF_ED_ENDING_SOUNDS','-ed ending sounds',true,true,
  '{"shared_lesson_route":"ed_ending_sounds_word_lab","structure_review":"owner-approved-2026-12-21","activation_requires_reviewed_release":true}'::jsonb)
on conflict (skill_cluster_key) do nothing;

do $$ begin
 if not exists(select 1 from public.micro_skill_clusters where skill_cluster_key='D4_INF_ED_ENDING_SOUNDS'
   and skill_family_key='D4_INF' and mastery_domain_key='D4') then
   raise exception 'The approved -ed sound cluster identity conflicts with existing taxonomy';
 end if;
 if exists(select 1 from public.micro_skill_catalog where micro_skill_key in
   ('D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND')
   and (skill_family_key<>'D4_INF' or mastery_domain_key<>'D4' or skill_cluster_key not in ('D4_INF_PAST_TENSE_ED','D4_INF_ED_ENDING_SOUNDS'))) then
   raise exception 'An -ed sound microskill has unexpected ownership';
 end if;
end $$;

insert into public.micro_skill_catalog(mastery_domain_key,skill_family_key,skill_cluster_key,micro_skill_key,display_name,is_active,is_assignable,practice_route,allowed_template_keys,metadata)
select 'D4','D4_INF','D4_INF_ED_ENDING_SOUNDS',key,label,true,true,'word_practice',
  array['T02','T01','T04','T03','T08','T05','T09','T10','T11'],
  jsonb_build_object('shared_lesson_route','ed_ending_sounds_word_lab','structure_review','owner-approved-2026-12-21','activation_requires_reviewed_release',true)
from (values
 ('D4_INF_PAST_TENSE_ED_T_SOUND','Spell -ed when it sounds like /t/'),
 ('D4_INF_PAST_TENSE_ED_D_SOUND','Spell -ed when it sounds like /d/'),
 ('D4_INF_PAST_TENSE_ED_ID_SOUND','Spell -ed when it adds an extra syllable /ɪd/')
) as approved(key,label)
on conflict (micro_skill_key) do update set skill_cluster_key=excluded.skill_cluster_key,
 metadata=public.micro_skill_catalog.metadata || jsonb_build_object('shared_lesson_route','ed_ending_sounds_word_lab','structure_review','owner-approved-2026-12-21','activation_requires_reviewed_release',true),
 updated_at=timezone('utc',now())
where public.micro_skill_catalog.skill_cluster_key is distinct from excluded.skill_cluster_key
 or public.micro_skill_catalog.metadata->>'shared_lesson_route' is distinct from 'ed_ending_sounds_word_lab';

-- Retain the historical identity; it is not a fourth assessed skill.
update public.micro_skill_catalog set is_active=false,is_assignable=false,
 metadata=metadata || '{"retired_as_assessed_skill":true,"shared_lesson_route":"ed_ending_sounds_word_lab","successor_cluster":"D4_INF_ED_ENDING_SOUNDS"}'::jsonb,
 updated_at=timezone('utc',now())
where micro_skill_key='D4_INF_PAST_TENSE_ED_SOUND_VARIANTS'
 and (is_active or is_assignable or metadata->>'retired_as_assessed_skill' is distinct from 'true');

commit;
