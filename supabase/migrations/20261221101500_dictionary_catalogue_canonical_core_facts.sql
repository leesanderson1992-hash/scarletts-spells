begin;

-- Dictionary core facts recognise a complete reviewed sense. Lesson eligibility
-- still validates the selected sense, family, decisions and immutable release.
create or replace function public.teaching_dictionary_catalogue_core_facts(p_word uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare w public.canonical_teaching_dictionary_words%rowtype; ss jsonb; s jsonb; p jsonb;
 m public.canonical_teaching_dictionary_word_metadata%rowtype; missing text[]; best text[]; best_p jsonb; div text;
begin
 select * into w from public.canonical_teaching_dictionary_words where id=p_word and row_status='active';
 if w.id is null then return jsonb_build_object('present',false,'source','missing','missing',jsonb_build_array('Dictionary word')); end if;
 select sense_set into ss from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word;
 if ss is not null then
  best:=array['Approved meaning'];
  for s in select value from jsonb_array_elements(coalesce(ss->'senses','[]'::jsonb)) loop
   missing:='{}'::text[];
   select value into p from jsonb_array_elements(coalesce(ss->'pronunciations','[]'::jsonb)) where value->>'id'=s->>'pronunciationId';
   select * into m from public.canonical_teaching_dictionary_word_metadata where canonical_word_id=p_word and row_status='active' and review_status='approved_for_first_exposure' order by created_at desc,id desc limit 1;
   div:=m.written_syllable_breakdown;
   if w.review_status is distinct from 'approved_for_first_exposure' or nullif(btrim(s->>'definition'),'') is null or nullif(btrim(s->>'partOfSpeech'),'') is null then missing:=array_append(missing,'Approved meaning'); end if;
   if nullif(btrim(p->>'ipa'),'') is null or coalesce(p->>'spokenSyllableCount','')!~'^[1-9][0-9]*$' then missing:=array_append(missing,'Pronunciation and spoken syllable count');
   elsif cardinality(string_to_array(p->>'stressPattern','-')) is distinct from (p->>'spokenSyllableCount')::int then missing:=array_append(missing,'Stress pattern'); end if;
   if nullif(btrim(div),'') is null or replace(div,'·','')<>w.display_word or (coalesce(p->>'spokenSyllableCount','')~'^[1-9][0-9]*$' and cardinality(string_to_array(div,'·'))<>(p->>'spokenSyllableCount')::int) then missing:=array_append(missing,'Reviewed spoken divisions'); end if;
   if not exists(select 1 from public.teaching_dictionary_current_sense_morphology x where x.canonical_word_id=p_word and x.sense_id=s->>'id') then missing:=array_append(missing,'Current approved word parts'); end if;
   if s->>'partOfSpeech'<>'root' and (nullif(btrim(s->>'dictationSentence'),'') is null or coalesce(s->>'dictationTargetTokenIndex','')!~'^[0-9]+$') then missing:=array_append(missing,'Dictation sentence and target position'); end if;
   if coalesce(s->>'dictationTargetTokenIndex','')~'^[0-9]+$' and nullif(btrim(s->>'dictationSentence'),'') is not null and s->>'partOfSpeech'<>'root' then
    if lower(regexp_replace((regexp_split_to_array(btrim(s->>'dictationSentence'),'\s+'))[(s->>'dictationTargetTokenIndex')::int+1],'^[[:punct:]]+|[[:punct:]]+$','','g')) is distinct from lower(w.display_word) then missing:=array_append(missing,'Exact dictation target position'); end if;
   end if;
   if best_p is null or cardinality(missing)<cardinality(best) then best:=missing;best_p:=p; end if;
  end loop;
  if nullif(btrim(w.age_band),'') is null then best:=array_append(best,'Age band'); end if;
  if nullif(btrim(w.frequency_band),'') is null then best:=array_append(best,'Frequency band'); end if;
  if nullif(btrim(w.complexity_band),'') is null then best:=array_append(best,'Complexity band'); end if;
  return jsonb_build_object('present',cardinality(best)=0,'source','reviewed_sense','missing',to_jsonb(best),'syllables',best_p->>'spokenSyllableCount','ipa',best_p->>'ipa','divisions',div);
 end if;
 -- Retain historical word-level readiness only for words with no reviewed sense set.
 missing:='{}'::text[];
 if nullif(btrim(w.age_band),'') is null then missing:=array_append(missing,'Age band'); end if;
 if nullif(btrim(w.frequency_band),'') is null then missing:=array_append(missing,'Frequency band'); end if;
 if not exists(select 1 from public.canonical_teaching_dictionary_word_metadata x where x.canonical_word_id=p_word and x.row_status='active' and x.review_status='approved_for_first_exposure' and nullif(btrim(x.syllables),'') is not null and nullif(btrim(x.phoneme_hint),'') is not null and nullif(btrim(x.stress_pattern),'') is not null and x.has_schwa is not null and nullif(btrim(x.morphemes),'') is not null and x.morphology_notes is not null) then missing:=array_append(missing,'Reviewed word metadata'); end if;
 if not exists(select 1 from public.canonical_teaching_dictionary_dictation_sentences d where d.canonical_word_id=p_word and d.row_status='active' and d.review_status='approved_for_first_exposure') then missing:=array_append(missing,'Reviewed dictation'); end if;
 return jsonb_build_object('present',cardinality(missing)=0,'source','legacy','missing',to_jsonb(missing));
end $$;
revoke all on function public.teaching_dictionary_catalogue_core_facts(uuid) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_catalogue_core_facts(uuid) to service_role;

create or replace function public.teaching_dictionary_admin_filtered_page(
  p_filter text,
  p_search text default '',
  p_word_ids uuid[] default null,
  p_limit integer default 50,
  p_offset integer default 0
) returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare v_result jsonb;
begin
  if p_filter not in ('all','missing_metadata','evidence_approved','route_blocked','awaiting_british_recording')
    or p_limit not between 1 and 100 or p_offset < 0 then
    raise exception 'Invalid teaching dictionary page request';
  end if;
  with filtered as materialized (
    select w.id,w.normalised_word,w.display_word,w.age_band,w.frequency_band,w.row_status
    from public.canonical_teaching_dictionary_words w
    where w.row_status = 'active'
      and (coalesce(p_search,'') = '' or position(lower(p_search) in lower(w.normalised_word)) > 0)
      and (
        p_filter = 'all'
        or (p_filter in ('evidence_approved','route_blocked','awaiting_british_recording')
          and w.id = any(coalesce(p_word_ids,'{}'::uuid[])))
        or (p_filter = 'missing_metadata' and not (public.teaching_dictionary_catalogue_core_facts(w.id)->>'present')::boolean)
      )
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'words', (select coalesce(jsonb_agg(to_jsonb(page)), '[]'::jsonb)
      from (select * from filtered order by normalised_word,id limit p_limit offset p_offset) page)
  ) into v_result;
  return v_result;
end;
$$;


create or replace function public.teaching_dictionary_admin_page_facts(p_word_ids uuid[])
returns jsonb language plpgsql stable security definer
set search_path = public, pg_temp as $$
declare v_result jsonb;
begin
  if coalesce(array_length(p_word_ids, 1), 0) > 100 then
    raise exception 'Invalid teaching dictionary fact page';
  end if;

  select jsonb_build_object(
    'core_facts', (select coalesce(jsonb_agg(jsonb_build_object('canonical_word_id',id)||public.teaching_dictionary_catalogue_core_facts(id)), '[]'::jsonb) from unnest(p_word_ids) requested(id)),
    'metadata', (select coalesce(jsonb_agg(jsonb_build_object(
      'canonical_word_id', m.canonical_word_id,
      'row_status', m.row_status,
      'review_status', m.review_status,
      'syllables', m.syllables,
      'written_syllable_breakdown', m.written_syllable_breakdown,
      'phoneme_hint', m.phoneme_hint,
      'stress_pattern', m.stress_pattern,
      'has_schwa', m.has_schwa,
      'morphemes', m.morphemes,
      'morphology_notes', m.morphology_notes
    ) order by m.id), '[]'::jsonb)
      from public.canonical_teaching_dictionary_word_metadata m
      where m.canonical_word_id = any(p_word_ids) and m.row_status = 'active'),
    'dictation', (select coalesce(jsonb_agg(jsonb_build_object(
      'canonical_word_id', d.canonical_word_id,
      'row_status', d.row_status,
      'review_status', d.review_status
    ) order by d.id), '[]'::jsonb)
      from public.canonical_teaching_dictionary_dictation_sentences d
      where d.canonical_word_id = any(p_word_ids) and d.row_status = 'active'
        and d.review_status = 'approved_for_first_exposure'),
    'route_members', (select coalesce(jsonb_agg(jsonb_build_object(
      'canonical_word_id', member.canonical_word_id,
      'micro_skill_key', member.micro_skill_key
    )), '[]'::jsonb) from (
      select m.canonical_word_id, p.micro_skill_key
      from public.canonical_teaching_dictionary_prefix_members m
      join public.canonical_teaching_dictionary_prefix_profiles p on p.id = m.prefix_profile_id
      where m.canonical_word_id = any(p_word_ids) and m.row_status = 'active'
        and p.row_status = 'active' and p.production_enabled
      union
      select m.canonical_word_id, p.micro_skill_key
      from public.canonical_teaching_dictionary_suffix_members m
      join public.canonical_teaching_dictionary_suffix_profiles p on p.id = m.suffix_profile_id
      where m.canonical_word_id = any(p_word_ids) and m.row_status = 'active'
        and p.row_status = 'active' and p.production_enabled
      union
      select m.canonical_word_id, 'base_word_lab'::text
      from public.canonical_teaching_dictionary_base_word_family_members m
      where m.canonical_word_id = any(p_word_ids) and m.row_status = 'active'
    ) member),
    'route_content', (select coalesce(jsonb_agg(jsonb_build_object(
      'canonical_word_id', c.canonical_word_id,
      'micro_skill_key', c.micro_skill_key
    )), '[]'::jsonb)
      from public.teaching_dictionary_route_content_versions c
      where c.canonical_word_id = any(p_word_ids))
  ) into v_result;
  return v_result;
end;
$$;


notify pgrst,'reload schema';
commit;
