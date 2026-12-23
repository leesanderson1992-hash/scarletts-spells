-- Owner-authorised retirement, 23 December 2026. Keep identities and evidence.
-- No resolver, learner, score, Dictionary fact or issued lesson is rewritten.
do $retirement$
begin
  if (select count(*) from public.micro_skill_catalog where micro_skill_key in (
    'D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES')) <> 2 then
    raise exception 'ED_RETIREMENT_LEGACY_IDENTITIES_REQUIRED';
  end if;
  if (select count(*) from public.micro_skill_catalog where is_active and is_assignable
    and micro_skill_key in ('D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND',
    'D4_INF_PAST_TENSE_ED_ID_SOUND','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_DROP_E',
    'D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_Y_TO_I')) <> 7 then
    raise exception 'ED_RETIREMENT_SUCCESSORS_REQUIRED';
  end if;
  -- These keys have no live allocations to migrate. Refuse a later replay if
  -- new resolver or pending learner work has appeared since the reviewed audit.
  if exists(select 1 from public.spelling_canonical_mappings where micro_skill_key in
    ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES'))
    or exists(select 1 from public.adle_learning_items where row_status='active'
      and micro_skill_key in ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES'))
    or exists(select 1 from public.adle_canonical_intake_candidates where learning_item_id is null
      and activated_at is null and candidate_state in ('queued','pending_mapping','pending_content','error_retryable')
      and micro_skill_key in ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES'))
    or exists(select 1 from public.adle_route_activation_heads where micro_skill_key in
      ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES')) then
    raise exception 'ED_RETIREMENT_REQUIRES_NEW_MIGRATION_REVIEW';
  end if;
end $retirement$;

with retired(key,successors) as (values
 ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS',jsonb_build_array('D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND')),
 ('D4_INF_PAST_TENSE_ED_SPELLING_CHANGES',jsonb_build_array('D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_Y_TO_I'))
)
update public.micro_skill_catalog c set is_active=false,is_assignable=false,
 metadata=c.metadata || jsonb_build_object('retired_as_assessed_skill',true,
   'successor_micro_skill_keys',r.successors,'retirement_version','ed-legacy-retirement-20261223',
   'retirement_reason','superseded_by_specific_ed_microskills'),
 updated_at=timezone('utc',now())
from retired r where c.micro_skill_key=r.key and
 (c.is_active or c.is_assignable or c.metadata->>'retirement_version' is distinct from 'ed-legacy-retirement-20261223');

-- These eight seed examples are superseded by published canonical memberships.
-- Their IDs, words, source provenance and approvals remain available historically.
update public.canonical_teaching_dictionary_word_support set row_status='superseded',updated_at=timezone('utc',now())
where micro_skill_key in ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES') and row_status='active';

-- Retain old seed counts; do not copy them into the specific skills' levelling.
update public.canonical_teaching_dictionary_skill_level_allocation set row_status='superseded',updated_at=timezone('utc',now())
where micro_skill_key in ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES') and row_status='active';

update public.canonical_teaching_dictionary_content_versions set is_active=false,version_status='superseded',updated_at=timezone('utc',now())
where micro_skill_key in ('D4_INF_PAST_TENSE_ED_SOUND_VARIANTS','D4_INF_PAST_TENSE_ED_SPELLING_CHANGES')
 and (is_active or version_status='active');
