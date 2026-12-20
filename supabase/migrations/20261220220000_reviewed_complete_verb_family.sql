begin;
-- Complete lexical predecessors may retain several canonical morphemes.
-- Their family anchor refers to the approved word meaning, never a fabricated
-- overlapping morpheme or a replacement of the deeper canonical analysis.
create or replace function public.review_complete_verb_base_family(
 p_word uuid,p_sense text,p_existing_family text,p_actor uuid,p_source text
) returns text language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare w public.canonical_teaching_dictionary_words%rowtype; s jsonb; parts jsonb; k text; f public.canonical_teaching_dictionary_lexical_base_families%rowtype;
begin
 if p_actor is null or nullif(btrim(p_source),'') is null then raise exception 'COMPLETE_BASE_REVIEW_REQUIRED'; end if;
 select * into w from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select value into s from public.teaching_dictionary_reviewed_sense_sets r,jsonb_array_elements(r.sense_set->'senses') value where r.canonical_word_id=p_word and value->>'id'=p_sense;
 select morphology_parts into parts from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense;
 if w.id is null or s->>'partOfSpeech' is distinct from 'verb' or nullif(s->>'definition','') is null or parts is null
  or (select string_agg(value->>'surfaceText','' order by ord) from jsonb_array_elements(parts) with ordinality x(value,ord)) is distinct from w.display_word
  or exists(select 1 from jsonb_array_elements(parts) value where value->>'kind' not in('prefix','base') or nullif(value->>'gloss','') is null)
  then raise exception 'COMPLETE_BASE_APPROVED_CANONICAL_VERB_REQUIRED'; end if;
 k:=coalesce(nullif(p_existing_family,''),regexp_replace(w.normalised_word||'_verb_'||p_sense||'_base_family','[^a-zA-Z0-9_]','_','g'));
 perform pg_advisory_xact_lock(hashtextextended('complete-verb-family:'||k,0));
 select * into f from public.canonical_teaching_dictionary_lexical_base_families where family_key=k and review_status='approved' order by revision desc limit 1;
 if f.family_key is not null then
  if (f.canonical_base_word_id is not null and f.canonical_base_word_id<>p_word) or f.base_lemma is distinct from w.normalised_word
   or (f.canonical_base_sense_id is not null and f.canonical_base_sense_id<>p_sense) then raise exception 'COMPLETE_BASE_FAMILY_IDENTITY_CHANGED'; end if;
 else
  if nullif(p_existing_family,'') is not null then raise exception 'COMPLETE_BASE_EXISTING_FAMILY_REQUIRED'; end if;
  insert into public.canonical_teaching_dictionary_lexical_base_families(family_key,revision,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,canonical_base_sense_id,base_meaning,source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint)
   values(k,1,w.normalised_word,'verb','free_base',p_word,p_sense,s->>'definition',p_source,'approved',p_actor::text,now(),p_source,encode(extensions.digest(convert_to(jsonb_build_object('word',p_word,'sense',p_sense,'meaning',s->>'definition','parts',parts)::text,'UTF8'),'sha256'),'hex'));
 end if;
 if f.family_key is not null and f.canonical_base_sense_id is null then
  if exists(select 1 from public.teaching_dictionary_legacy_family_sense_anchors where family_key=k and (canonical_word_id<>p_word or sense_id<>p_sense)) then raise exception 'COMPLETE_BASE_ANCHOR_CONFLICT'; end if;
  insert into public.teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values(k,p_word,p_sense,p_actor,p_source) on conflict(family_key) do nothing;
 end if;
 return k;
end $$;
revoke all on function public.review_complete_verb_base_family(uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.review_complete_verb_base_family(uuid,text,text,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
