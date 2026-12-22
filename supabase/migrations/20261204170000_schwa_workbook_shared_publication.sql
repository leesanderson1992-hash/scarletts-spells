begin;

create table if not exists public.teaching_dictionary_schwa_shared_publications (
  content_version_id uuid primary key references public.adle_weak_vowel_content_publications(content_version_id),
  draft_id uuid not null references public.teaching_dictionary_manager_drafts(id),
  word_fields_before jsonb not null,
  metadata_before_id uuid not null references public.canonical_teaching_dictionary_word_metadata(id),
  metadata_published_id uuid not null references public.canonical_teaching_dictionary_word_metadata(id),
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now()
);
alter table public.teaching_dictionary_schwa_shared_publications enable row level security;
revoke all on public.teaching_dictionary_schwa_shared_publications from public,anon,authenticated;
grant select on public.teaching_dictionary_schwa_shared_publications to service_role;
drop trigger if exists teaching_dictionary_schwa_shared_publications_immutable on public.teaching_dictionary_schwa_shared_publications;
create trigger teaching_dictionary_schwa_shared_publications_immutable before update or delete
  on public.teaching_dictionary_schwa_shared_publications for each row execute function public.reject_writing_fact_update();

-- Publish only the workbook's reviewed levelling and schwa choices alongside
-- the native activity snapshot. Other approved metadata and notes are copied
-- unchanged; sense, pronunciation, parts and family approvals are never redone.
create or replace function public.publish_teaching_dictionary_schwa_workbook_v1(
  p_content_version uuid,p_actor uuid,p_expected_source_fingerprint text,
  p_expected_word_audio_sha256 text,p_expected_sentence_audio_sha256 text,p_environment text
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare c public.teaching_dictionary_route_content_versions%rowtype;
  d public.teaching_dictionary_manager_drafts%rowtype;
  w public.canonical_teaching_dictionary_words%rowtype;
  metadata public.canonical_teaching_dictionary_word_metadata%rowtype;
  next_metadata jsonb; metadata_id uuid; result uuid; released boolean;
begin
  if p_actor is null or p_environment is null or p_environment not in ('staging','production') then
    raise exception 'SCHWA_WORKBOOK_PUBLICATION_SCOPE_REQUIRED'; end if;
  select * into c from public.teaching_dictionary_route_content_versions where id=p_content_version for update;
  select * into d from public.teaching_dictionary_manager_drafts where id=c.draft_id for update;
  if c.id is null or c.route_id<>'weak_vowel_word_lab' or c.route_version<>'v1'
    or d.source_reference<>'Schwa Bulk review workbook v1'
    or c.content#>>'{content,weakVowel,canonicalSenseId}' is distinct from d.payload#>>array['skillSenseIds',c.micro_skill_key]
    or not public.teaching_dictionary_affix_draft_matches_canonical(c.canonical_word_id,c.micro_skill_key,d.payload)
    or c.content#>>'{content,weakVowel,sourceFingerprint}' is distinct from p_expected_source_fingerprint
    or c.content#>>'{content,weakVowel,wordRecording,sha256}' is distinct from p_expected_word_audio_sha256
    or c.content#>>'{content,weakVowel,sentenceRecording,sha256}' is distinct from p_expected_sentence_audio_sha256
    or exists(select 1 from public.teaching_dictionary_pair_latest_decisions veto
      where veto.environment_key=p_environment and veto.canonical_word_id=c.canonical_word_id
        and veto.micro_skill_key=c.micro_skill_key and veto.action='deassign')
    or not exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings binding
      where binding.environment_key=p_environment and binding.micro_skill_key=c.micro_skill_key
        and binding.canonical_word_id=c.canonical_word_id and binding.sense_id=d.payload#>>array['skillSenseIds',c.micro_skill_key]) then
    raise exception 'SCHWA_WORKBOOK_APPROVED_FACTS_CHANGED'; end if;
  if exists(select 1 from public.teaching_dictionary_schwa_shared_publications where content_version_id=c.id) then return c.id; end if;
  if not exists(select 1 from public.teaching_dictionary_overview_reviews review
    where review.draft_id=d.id and review.content_fingerprint=public.teaching_dictionary_overview_fingerprint(d.payload)
      and review.base_dictionary_fingerprint=public.teaching_dictionary_route_dictionary_fingerprint(c.canonical_word_id)) then
    raise exception 'SCHWA_WORKBOOK_OVERVIEW_REVIEW_CHANGED'; end if;
  if coalesce(d.payload->>'ageBand','') not in ('early_primary','middle_primary','upper_primary','lower_secondary','mid_secondary','later_review')
    or coalesce(d.payload->>'frequencyBand','') not in ('high','medium','low')
    or coalesce(d.payload->>'complexityBand','') not in ('low','medium','high')
    or jsonb_typeof(d.payload#>'{metadata,has_schwa}') is distinct from 'boolean' then
    raise exception 'SCHWA_WORKBOOK_SHARED_FACTS_INCOMPLETE'; end if;
  released:=exists(select 1 from public.adle_weak_vowel_content_publications where content_version_id=c.id);
  select * into w from public.canonical_teaching_dictionary_words where id=c.canonical_word_id for update;
  select * into metadata from public.canonical_teaching_dictionary_word_metadata
    where canonical_word_id=w.id and row_status='active' and review_status='approved_for_first_exposure'
    order by created_at desc,id desc limit 1 for update;
  if metadata.id is null then raise exception 'SCHWA_WORKBOOK_PRONUNCIATION_METADATA_REQUIRED'; end if;
  -- A backfill may fill a missing field, never overwrite a later review.
  if released and (w.age_band is not null and w.age_band is distinct from d.payload->>'ageBand'
    or w.frequency_band is not null and w.frequency_band is distinct from d.payload->>'frequencyBand'
    or w.complexity_band is not null and w.complexity_band is distinct from d.payload->>'complexityBand'
    or metadata.has_schwa is not null and metadata.has_schwa is distinct from (d.payload#>>'{metadata,has_schwa}')::boolean) then
    raise exception 'SCHWA_WORKBOOK_SHARED_FACTS_CHANGED'; end if;
  result:=public.publish_adle_weak_vowel_content_v1(c.id,p_actor,p_expected_source_fingerprint,
    p_expected_word_audio_sha256,p_expected_sentence_audio_sha256);
  update public.canonical_teaching_dictionary_words set age_band=d.payload->>'ageBand',
    frequency_band=d.payload->>'frequencyBand',complexity_band=d.payload->>'complexityBand',updated_at=now()
    where id=w.id and (age_band is distinct from d.payload->>'ageBand'
      or frequency_band is distinct from d.payload->>'frequencyBand'
      or complexity_band is distinct from d.payload->>'complexityBand');
  metadata_id:=metadata.id;
  if metadata.has_schwa is distinct from (d.payload#>>'{metadata,has_schwa}')::boolean then
    metadata_id:=gen_random_uuid();
    next_metadata:=to_jsonb(metadata)||jsonb_build_object('id',metadata_id,'has_schwa',d.payload#>'{metadata,has_schwa}',
      'source_sheet','Schwa shared publication','source_row_hash',encode(extensions.digest(convert_to(c.id::text||d.payload::text,'UTF8'),'sha256'),'hex'),
      'source_metadata',coalesce(metadata.source_metadata,'{}'::jsonb)||jsonb_build_object('schwaContentVersionId',c.id,'previousMetadataId',metadata.id),
      'reviewed_by',p_actor::text,'reviewed_at',now(),'created_at',now(),'updated_at',now());
    update public.canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=now() where id=metadata.id;
    insert into public.canonical_teaching_dictionary_word_metadata select * from jsonb_populate_record(null::public.canonical_teaching_dictionary_word_metadata,next_metadata);
  end if;
  insert into public.teaching_dictionary_schwa_shared_publications(content_version_id,draft_id,word_fields_before,metadata_before_id,metadata_published_id,published_by)
    values(c.id,d.id,jsonb_build_object('ageBand',w.age_band,'frequencyBand',w.frequency_band,'complexityBand',w.complexity_band),metadata.id,metadata_id,p_actor);
  return result;
end $$;
revoke all on function public.publish_teaching_dictionary_schwa_workbook_v1(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.publish_teaching_dictionary_schwa_workbook_v1(uuid,uuid,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
