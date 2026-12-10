begin;
-- Allow scoped word/family predicates through the validation views. Keep every
-- latest-event, sense fingerprint, withdrawal and meaning-change approval gate.
create or replace view public.teaching_dictionary_current_sense_family_memberships as
with latest as (
  select distinct on (canonical_word_id,sense_id,family_key,component_part_id) *
  from public.teaching_dictionary_sense_family_membership_events
  order by canonical_word_id,sense_id,family_key,component_part_id,event_sequence desc
), current_analyses as not materialized (
  select id,canonical_word_id,sense_id
  from public.teaching_dictionary_current_sense_morphology
), current_families as not materialized (
  select distinct on (family_key) *
  from public.teaching_dictionary_families_with_current_meaning
  order by family_key,revision desc
)
select e.id,e.canonical_word_id,e.sense_id,e.sense_morphology_id,
  e.family_key,f.revision as current_family_revision,e.component_part_id,
  f.base_meaning,e.relationship_kind,e.reviewed_by,e.reviewed_at
from latest e
join current_analyses analysis on analysis.id=e.sense_morphology_id
  and analysis.canonical_word_id=e.canonical_word_id and analysis.sense_id=e.sense_id
join current_families f on f.family_key=e.family_key and f.review_status='approved'
left join public.teaching_dictionary_family_meaning_changes change
  on change.canonical_word_id=f.canonical_base_word_id and change.sense_id=f.canonical_base_sense_id
where e.action='approve'
  and (change.changed_at is null or change.changed_at<e.reviewed_at)
  and (f.canonical_base_sense_id is not null or f.base_meaning=e.base_meaning)
  and not exists(select 1 from public.teaching_dictionary_grammatical_family_links g
    where g.family_key=e.family_key and g.canonical_word_id=e.canonical_word_id)
  and not exists(select 1 from public.teaching_dictionary_spelling_family_link_removals removed
    where removed.canonical_word_id=e.canonical_word_id and removed.family_key=e.family_key);

-- Suffix refresh cannot use a root-language assignment. Avoid planning and
-- executing the root-family graph on each fact event in a save transaction.
create or replace function public.enqueue_dictionary_suffix_fact_refresh(p_environment text,p_word uuid)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare n integer;
begin
 if p_environment not in ('staging','production') or p_word is null then raise exception 'DICTIONARY_REFRESH_SCOPE_REQUIRED'; end if;
 with assignments as (
  select p.micro_skill_key from canonical_teaching_dictionary_suffix_members m
  join canonical_teaching_dictionary_suffix_profiles p on p.id=m.suffix_profile_id
  where m.canonical_word_id=p_word and m.row_status='active' and m.assignment_eligible
   and p.row_status='active' and p.review_status='approved_for_first_exposure'
   and (p_environment='staging' or p.production_enabled)
  union select q.micro_skill_key from teaching_dictionary_lesson_review_queue_before_root_language(p_environment,null,p_word) q
 ), eligible as (
  select distinct a.micro_skill_key,w.id,w.age_band,w.frequency_band,w.complexity_band,s.sense_set,s.reviewed_at
  from assignments a join canonical_teaching_dictionary_words w on w.id=p_word and w.row_status='active'
  join teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=w.id
  join micro_skill_catalog c on c.micro_skill_key=a.micro_skill_key and c.is_active and c.is_assignable
  where a.micro_skill_key in ('D4_MOR_SUFFIXES_ABLE_IBLE','D4_MOR_SUFFIXES_FUL_LESS','D4_MOR_SUFFIXES_NESS','D4_MOR_SUFFIXES_MENT','D4_MOR_SUFFIXES_AL','D4_MOR_SUFFIXES_ITY','D4_MOR_SUFFIXES_OUS','D4_MOR_SUFFIXES_LY')
  and not exists(select 1 from teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment
   and d.canonical_word_id=w.id and d.micro_skill_key=a.micro_skill_key and d.action='deassign')
  and not exists(select 1 from teaching_dictionary_bulk_review_exclusions x where x.environment_key=p_environment
   and x.canonical_word_id=w.id and x.micro_skill_key=a.micro_skill_key)
 ), chosen as (
  select e.*,coalesce((select b.sense_id from teaching_dictionary_lesson_sense_bindings b
   where b.canonical_word_id=e.id and b.micro_skill_key=e.micro_skill_key),
   case when jsonb_array_length(e.sense_set->'senses')=1 then e.sense_set#>>'{senses,0,id}' end) sense_id
  from eligible e
 )
 insert into teaching_dictionary_family_dependencies as d(environment_key,micro_skill_key,canonical_word_id,sense_id,
  component_part_id,base_form,base_kind,expected_meaning,expected_morphology_id,expected_reviewed_at,context,confirmed_family_key,reviewed_by)
 select p_environment,e.micro_skill_key,e.id,e.sense_id,part->>'id',lower(part->>'sourceText'),
  case when part->>'kind'='root' then 'bound_root' else 'free_base' end,part->>'gloss',m.id,e.reviewed_at,
  jsonb_build_object('suffixFacts',jsonb_strip_nulls(jsonb_build_object('age_band',e.age_band,'frequency_band',e.frequency_band,
   'complexity_band',e.complexity_band,'has_schwa',case when metadata.has_schwa then 'Yes' when metadata.has_schwa=false then 'No' else null end))),
  case when count(link.family_key)=1 then min(link.family_key) end,m.reviewed_by
 from chosen e join teaching_dictionary_current_sense_morphology m on m.canonical_word_id=e.id and m.sense_id=e.sense_id
 join lateral jsonb_array_elements(m.morphology_parts) part on part->>'kind' in ('base','root')
 join lateral (select has_schwa from canonical_teaching_dictionary_word_metadata where canonical_word_id=e.id and row_status='active'
   order by created_at desc,id desc limit 1) metadata on true
 left join teaching_dictionary_current_sense_family_memberships link on link.canonical_word_id=e.id and link.sense_id=e.sense_id
  and link.sense_morphology_id=m.id and link.component_part_id=part->>'id'
 where exists(select 1 from jsonb_array_elements(e.sense_set->'senses') sense where sense->>'id'=e.sense_id and sense->>'partOfSpeech'<>'root')
 group by e.micro_skill_key,e.id,e.sense_id,part,m.id,m.reviewed_by,e.reviewed_at,e.age_band,e.frequency_band,e.complexity_band,metadata.has_schwa
 on conflict(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id) do update set
  base_form=excluded.base_form,base_kind=excluded.base_kind,expected_meaning=excluded.expected_meaning,
  expected_morphology_id=excluded.expected_morphology_id,expected_reviewed_at=excluded.expected_reviewed_at,
  context=d.context||jsonb_build_object('suffixFacts',coalesce(d.context->'suffixFacts','{}'::jsonb)||(excluded.context->'suffixFacts')),confirmed_family_key=coalesce(excluded.confirmed_family_key, case when
    (d.base_form,d.base_kind,d.expected_meaning,d.expected_morphology_id,d.expected_reviewed_at)
    is not distinct from
    (excluded.base_form,excluded.base_kind,excluded.expected_meaning,excluded.expected_morphology_id,excluded.expected_reviewed_at)
    and not exists(select 1 from teaching_dictionary_sense_family_membership_events removed
      where removed.canonical_word_id=d.canonical_word_id and removed.sense_id=d.sense_id
       and removed.sense_morphology_id=d.expected_morphology_id and removed.component_part_id=d.component_part_id
       and removed.action='withdraw' and removed.reviewed_at>=d.updated_at)
    then d.confirmed_family_key end),reviewed_by=excluded.reviewed_by,
  status='waiting',checked_at=null,lease_until=null,updated_at=clock_timestamp()
 where (d.base_form,d.base_kind,d.expected_meaning,d.expected_morphology_id,d.expected_reviewed_at,d.confirmed_family_key,d.context)
  is distinct from (excluded.base_form,excluded.base_kind,excluded.expected_meaning,excluded.expected_morphology_id,excluded.expected_reviewed_at,coalesce(excluded.confirmed_family_key, case when
    (d.base_form,d.base_kind,d.expected_meaning,d.expected_morphology_id,d.expected_reviewed_at)
    is not distinct from
    (excluded.base_form,excluded.base_kind,excluded.expected_meaning,excluded.expected_morphology_id,excluded.expected_reviewed_at)
    and not exists(select 1 from teaching_dictionary_sense_family_membership_events removed
      where removed.canonical_word_id=d.canonical_word_id and removed.sense_id=d.sense_id
       and removed.sense_morphology_id=d.expected_morphology_id and removed.component_part_id=d.component_part_id
       and removed.action='withdraw' and removed.reviewed_at>=d.updated_at)
    then d.confirmed_family_key end),d.context||jsonb_build_object('suffixFacts',coalesce(d.context->'suffixFacts','{}'::jsonb)||(excluded.context->'suffixFacts')));
 get diagnostics n=row_count; return n;
end $$;
revoke all on function public.enqueue_dictionary_suffix_fact_refresh(text,uuid) from public,anon,authenticated;
grant execute on function public.enqueue_dictionary_suffix_fact_refresh(text,uuid) to service_role;


notify pgrst, 'reload schema';
commit;
