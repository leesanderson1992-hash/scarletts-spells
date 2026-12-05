begin;

-- Compatibility metadata follows the primary approved sense. The complete
-- per-sense pronunciation set remains authoritative for multi-pronunciation words.
create or replace function public.sync_teaching_dictionary_pronunciation_metadata(p_word uuid,p_actor uuid)
returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare s public.teaching_dictionary_reviewed_sense_sets%rowtype;
  old public.canonical_teaching_dictionary_word_metadata%rowtype;
  replacement public.canonical_teaching_dictionary_word_metadata%rowtype;
  primary_sense jsonb; pronunciation jsonb; created uuid; batch uuid;
begin
  if p_actor is null or not exists(select 1 from auth.users where id=p_actor) then raise exception 'REVIEW_ACTOR_REQUIRED'; end if;
  select import_batch_id into batch from public.canonical_teaching_dictionary_words where id=p_word and row_status='active' for update;
  if not found then raise exception 'TEACHING_PRONUNCIATION_WORD_REQUIRED'; end if;
  select * into s from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word;
  primary_sense:=s.sense_set->'senses'->0;
  if primary_sense is null or primary_sense->>'partOfSpeech'='root' then return null; end if;
  select value into pronunciation from jsonb_array_elements(s.sense_set->'pronunciations') where value->>'id'=primary_sense->>'pronunciationId';
  if nullif(btrim(pronunciation->>'ipa'),'') is null or jsonb_typeof(pronunciation->'spokenSyllableCount') is distinct from 'number'
    or (pronunciation->>'spokenSyllableCount')::int not between 1 and 20
    or nullif(pronunciation->>'stressPattern','') is null then raise exception 'TEACHING_PRONUNCIATION_FACTS_REQUIRED'; end if;
  select * into old from public.canonical_teaching_dictionary_word_metadata where canonical_word_id=p_word and row_status='active' order by created_at desc,id desc limit 1 for update;
  if old.id is not null and old.phoneme_hint=pronunciation->>'ipa' and old.syllables=pronunciation->>'spokenSyllableCount'
    and old.stress_pattern=pronunciation->>'stressPattern' and old.review_status='approved_for_first_exposure'
    and (select count(*) from public.canonical_teaching_dictionary_word_metadata where canonical_word_id=p_word and row_status='active')=1 then return old.id; end if;
  if old.id is null then
    insert into public.canonical_teaching_dictionary_word_metadata(import_batch_id,canonical_word_id,row_status,
      source_sheet,source_row_number,source_row_hash,source_metadata,source_category,source_use_note,confidence,review_status,
      reviewed_by,reviewed_at,syllables,phoneme_hint,stress_pattern)
    values(batch,p_word,'active','Reviewed Dictionary pronunciation',2,
      encode(digest(convert_to(pronunciation::text,'UTF8'),'sha256'),'hex'),
      jsonb_build_object('approvedPronunciationSenseId',primary_sense->>'id','approvedPronunciationReviewedAt',s.reviewed_at),
      'internal_authored','Reused approved Dictionary pronunciation','high','approved_for_first_exposure',p_actor::text,clock_timestamp(),
      pronunciation->>'spokenSyllableCount',pronunciation->>'ipa',pronunciation->>'stressPattern') returning id into created;
    return created;
  end if;
  replacement:=jsonb_populate_record(old,jsonb_build_object('id',gen_random_uuid(),'created_at',clock_timestamp(),
    'updated_at',clock_timestamp(),'reviewed_at',s.reviewed_at,'reviewed_by',s.reviewed_by::text,
    'phoneme_hint',pronunciation->>'ipa','syllables',pronunciation->>'spokenSyllableCount','stress_pattern',pronunciation->>'stressPattern',
    'review_status','approved_for_first_exposure','source_row_hash',encode(digest(convert_to(old.id::text||pronunciation::text,'UTF8'),'sha256'),'hex'),
    'source_metadata',coalesce(old.source_metadata,'{}'::jsonb)||jsonb_build_object('approvedPronunciationSenseId',primary_sense->>'id',
      'approvedPronunciationReviewedAt',s.reviewed_at,'pronunciationSyncSourceMetadataId',old.id)));
  update public.canonical_teaching_dictionary_word_metadata set row_status='superseded',updated_at=clock_timestamp() where canonical_word_id=p_word and row_status='active';
  insert into public.canonical_teaching_dictionary_word_metadata select replacement.* returning id into created;
  return created;
end $$;
revoke all on function public.sync_teaching_dictionary_pronunciation_metadata(uuid,uuid) from public,anon,authenticated;
grant execute on function public.sync_teaching_dictionary_pronunciation_metadata(uuid,uuid) to service_role;

create or replace function public.sync_reviewed_dictionary_pronunciation_trigger()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  perform public.sync_teaching_dictionary_pronunciation_metadata(new.canonical_word_id,new.reviewed_by);
  return new;
end $$;
revoke all on function public.sync_reviewed_dictionary_pronunciation_trigger() from public,anon,authenticated;
drop trigger if exists sync_reviewed_dictionary_pronunciation on public.teaching_dictionary_reviewed_sense_sets;
create trigger sync_reviewed_dictionary_pronunciation after insert or update of sense_set on public.teaching_dictionary_reviewed_sense_sets
  for each row execute function public.sync_reviewed_dictionary_pronunciation_trigger();

-- Reusing divisions must also repair an older compatibility record; only the
-- approved primary pronunciation can fill those shared fields.
do $$ declare body text; begin
  select pg_get_functiondef('public.review_dictionary_written_divisions(uuid,text,uuid)'::regprocedure) into body;
  if position('select display_word into spelling' in body)=0 then raise exception 'TEACHING_PRONUNCIATION_DIVISIONS_GUARD_CHANGED'; end if;
  if position('perform public.sync_teaching_dictionary_pronunciation_metadata(p_word,p_actor);' in body)=0 then
  body:=replace(body,'select display_word into spelling','perform public.sync_teaching_dictionary_pronunciation_metadata(p_word,p_actor);'||chr(10)||' select display_word into spelling');
  execute body;
  end if;
end $$;

create or replace function public.review_teaching_dictionary_pronunciation_change(
  p_draft uuid,p_actor uuid,p_expected_reviewed_at timestamptz,p_selected_sense_id text,p_change_kind text
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.teaching_dictionary_manager_drafts%rowtype; selected jsonb;
begin
  perform public.review_teaching_dictionary_meaning_change(p_draft,p_actor,p_expected_reviewed_at,p_selected_sense_id,p_change_kind);
  select * into d from public.teaching_dictionary_manager_drafts where id=p_draft;
  select value into selected from jsonb_array_elements(d.payload->'senseSet'->'senses') where value->>'id'=p_selected_sense_id;
  if selected is null then raise exception 'TEACHING_LESSON_SENSE_INVALID'; end if;
  perform public.sync_teaching_dictionary_pronunciation_metadata(d.canonical_word_id,p_actor);
  if selected->>'partOfSpeech'<>'root' then
    perform public.review_dictionary_written_divisions(d.canonical_word_id,d.payload->>'writtenSyllableBreakdown',p_actor);
  end if;
end $$;
revoke all on function public.review_teaching_dictionary_pronunciation_change(uuid,uuid,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.review_teaching_dictionary_pronunciation_change(uuid,uuid,timestamptz,text,text) to service_role;
notify pgrst,'reload schema';
commit;
