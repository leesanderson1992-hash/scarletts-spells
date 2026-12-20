begin;
-- Narrow, reviewed metadata updates must not republish legacy morphology,
-- sentences, assignments or immutable lesson snapshots.
create table public.teaching_dictionary_workbook_band_reviews (
  draft_id uuid primary key references public.teaching_dictionary_manager_drafts(id),
  canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
  before_facts jsonb not null, after_facts jsonb not null,
  reviewed_by uuid not null, reviewed_at timestamptz not null default now()
);
alter table public.teaching_dictionary_workbook_band_reviews enable row level security;
revoke all on public.teaching_dictionary_workbook_band_reviews from public,anon,authenticated;
grant select on public.teaching_dictionary_workbook_band_reviews to service_role;
create function public.publish_reviewed_dictionary_workbook_bands(p_draft uuid,p_actor uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.teaching_dictionary_manager_drafts%rowtype;
 w public.canonical_teaching_dictionary_words%rowtype;
 m public.canonical_teaching_dictionary_word_metadata%rowtype;
 replacement public.canonical_teaching_dictionary_word_metadata%rowtype;
 before_facts jsonb; after_facts jsonb;
begin
 select * into d from public.teaching_dictionary_manager_drafts where id=p_draft for update;
 if p_actor is null or d.id is null or d.canonical_word_id is null
   or d.source_reference not like 'Reviewed -ing workbook metadata:%'
   or not exists(select 1 from public.teaching_dictionary_overview_reviews r where r.draft_id=d.id
     and r.reviewed_by=p_actor and r.content_fingerprint=public.teaching_dictionary_overview_fingerprint(d.payload))
 then raise exception 'DICTIONARY_WORKBOOK_BANDS_REVIEW_REQUIRED'; end if;
 select * into w from public.canonical_teaching_dictionary_words where id=d.canonical_word_id for update;
 if exists(select 1 from public.teaching_dictionary_workbook_band_reviews where draft_id=d.id) then return w.id; end if;
 if not exists(select 1 from public.teaching_dictionary_overview_reviews r where r.draft_id=d.id
   and r.base_dictionary_fingerprint is not distinct from public.teaching_dictionary_route_dictionary_fingerprint(w.id))
 then raise exception 'DICTIONARY_WORKBOOK_BANDS_REVIEW_STALE'; end if;
 if coalesce(d.payload->>'ageBand','') not in ('early_primary','middle_primary','upper_primary','lower_secondary','mid_secondary','later_review')
   or coalesce(d.payload->>'frequencyBand','') not in ('high','medium','low')
   or coalesce(d.payload->>'complexityBand','') not in ('low','medium','high')
   or jsonb_typeof(d.payload#>'{metadata,has_schwa}') is distinct from 'boolean'
 then raise exception 'DICTIONARY_WORKBOOK_BANDS_INVALID'; end if;
 select * into m from public.canonical_teaching_dictionary_word_metadata where canonical_word_id=w.id
   and row_status='active' order by created_at desc limit 1 for update;
 if m.id is null then raise exception 'DICTIONARY_WORKBOOK_METADATA_REQUIRED'; end if;
 before_facts:=jsonb_build_object('ageBand',w.age_band,'frequencyBand',w.frequency_band,
   'complexityBand',w.complexity_band,'hasSchwa',m.has_schwa);
 after_facts:=jsonb_build_object('ageBand',d.payload->>'ageBand','frequencyBand',d.payload->>'frequencyBand',
   'complexityBand',d.payload->>'complexityBand','hasSchwa',d.payload#>'{metadata,has_schwa}');
 update public.canonical_teaching_dictionary_words set age_band=d.payload->>'ageBand',
   frequency_band=d.payload->>'frequencyBand',complexity_band=d.payload->>'complexityBand' where id=w.id;
 if m.has_schwa is distinct from (d.payload#>>'{metadata,has_schwa}')::boolean then
   replacement:=jsonb_populate_record(m,jsonb_build_object('id',gen_random_uuid(),'created_at',clock_timestamp(),
     'updated_at',clock_timestamp(),'has_schwa',(d.payload#>>'{metadata,has_schwa}')::boolean,
     'reviewed_by',p_actor::text,'reviewed_at',clock_timestamp(),
     'source_metadata',coalesce(m.source_metadata,'{}'::jsonb)||jsonb_build_object('workbookBandDraftId',d.id)));
   update public.canonical_teaching_dictionary_word_metadata set row_status='superseded' where canonical_word_id=w.id and row_status='active';
   insert into public.canonical_teaching_dictionary_word_metadata select replacement.*;
 end if;
 insert into public.teaching_dictionary_workbook_band_reviews(draft_id,canonical_word_id,before_facts,after_facts,reviewed_by)
   values(d.id,w.id,before_facts,after_facts,p_actor);
 return w.id;
end $$;
revoke all on function public.publish_reviewed_dictionary_workbook_bands(uuid,uuid) from public,anon,authenticated;
grant execute on function public.publish_reviewed_dictionary_workbook_bands(uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
