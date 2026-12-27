begin;
-- Staging plural noun anchors retain every approved canonical morpheme.
-- Their family anchor refers to the approved word meaning, never a fabricated
-- overlapping morpheme or a replacement of the deeper canonical analysis.
create or replace function public.review_plural_complete_noun_base_family(
 p_word uuid,p_sense text,p_existing_family text,p_actor uuid,p_source text,p_environment text
) returns text language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare w public.canonical_teaching_dictionary_words%rowtype; s jsonb; parts jsonb; k text; f public.canonical_teaching_dictionary_lexical_base_families%rowtype;
begin
 if p_environment is distinct from 'staging' or p_actor is null or not exists(select 1 from auth.users where id=p_actor) or nullif(btrim(p_source),'') is null then raise exception 'COMPLETE_BASE_REVIEW_REQUIRED'; end if;
 select * into w from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select value into s from public.teaching_dictionary_reviewed_sense_sets r,jsonb_array_elements(r.sense_set->'senses') value where r.canonical_word_id=p_word and value->>'id'=p_sense;
 select morphology_parts into parts from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense;
 if w.id is null or s->>'partOfSpeech' is distinct from 'noun' or nullif(s->>'definition','') is null or parts is null
  or (select string_agg(value->>'surfaceText','' order by ord) from jsonb_array_elements(parts) with ordinality x(value,ord)) is distinct from w.display_word
  or exists(select 1 from jsonb_array_elements(parts) value where value->>'kind' not in('prefix','base','root','suffix','connector') or nullif(value->>'gloss','') is null)
  then raise exception 'PLURAL_COMPLETE_BASE_APPROVED_CANONICAL_NOUN_REQUIRED'; end if;
 k:=coalesce(nullif(p_existing_family,''),regexp_replace(w.normalised_word||'_noun_'||p_sense||'_base_family','[^a-zA-Z0-9_]','_','g'));
 perform pg_advisory_xact_lock(hashtextextended('plural-complete-noun-family:'||k,0));
 select * into f from public.canonical_teaching_dictionary_lexical_base_families where family_key=k and review_status='approved' order by revision desc limit 1;
 if f.family_key is not null then
  if (f.canonical_base_word_id is not null and f.canonical_base_word_id<>p_word) or f.base_lemma is distinct from w.normalised_word
   or (f.canonical_base_sense_id is not null and f.canonical_base_sense_id<>p_sense) then raise exception 'COMPLETE_BASE_FAMILY_IDENTITY_CHANGED'; end if;
 else
  if nullif(p_existing_family,'') is not null then raise exception 'COMPLETE_BASE_EXISTING_FAMILY_REQUIRED'; end if;
  insert into public.canonical_teaching_dictionary_lexical_base_families(family_key,revision,base_lemma,base_part_of_speech,base_kind,canonical_base_word_id,canonical_base_sense_id,base_meaning,source_reference,review_status,reviewed_by,reviewed_at,approval_reference,semantic_fingerprint)
   values(k,1,w.normalised_word,'noun','free_base',p_word,p_sense,s->>'definition',p_source,'approved',p_actor::text,now(),p_source,encode(extensions.digest(convert_to(jsonb_build_object('word',p_word,'sense',p_sense,'meaning',s->>'definition','parts',parts)::text,'UTF8'),'sha256'),'hex'));
 end if;
 if f.family_key is not null and f.canonical_base_sense_id is null then
  if exists(select 1 from public.teaching_dictionary_legacy_family_sense_anchors where family_key=k and (canonical_word_id<>p_word or sense_id<>p_sense)) then raise exception 'COMPLETE_BASE_ANCHOR_CONFLICT'; end if;
  insert into public.teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values(k,p_word,p_sense,p_actor,p_source) on conflict(family_key) do nothing;
 end if;
 return k;
end $$;
revoke all on function public.review_plural_complete_noun_base_family(uuid,text,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_plural_complete_noun_base_family(uuid,text,text,uuid,text,text) to service_role;

create or replace function public.save_reviewed_plural_s_choice(
 p_word uuid,p_sense text,p_word_revision timestamptz,p_base uuid,p_base_sense text,p_base_revision timestamptz,
 p_family text,p_word_facts jsonb,p_base_facts jsonb,p_meaning_activity text,p_singular_sort boolean,
 p_environment text,p_actor uuid,p_source text
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;
begin
 if p_environment is distinct from 'staging' or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is distinct from 'match_only'
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('staging:plural_s_word_lab:v1:current-review',0));
 perform pg_advisory_xact_lock(hashtextextended('plural-review:'||p_word::text||':'||p_sense,0));
 select * into ws from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 select * into bs from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_base for share;
 if ws.canonical_word_id is null or bs.canonical_word_id is null
  or ws.reviewed_at is distinct from p_word_revision or bs.reviewed_at is distinct from p_base_revision
 then raise exception 'PLURAL_FACTS_CHANGED';end if;
 if not exists(select 1 from jsonb_array_elements(ws.sense_set->'senses') s where s->>'id'=p_sense and s->>'partOfSpeech'='noun')
  or not exists(select 1 from jsonb_array_elements(bs.sense_set->'senses') s where s->>'id'=p_base_sense and s->>'partOfSpeech'='noun')
 then raise exception 'PLURAL_SELECTED_NOUN_MEANINGS_REQUIRED';end if;
 select normalised_word into spelling from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select normalised_word into base_spelling from public.canonical_teaching_dictionary_words where id=p_base and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 if spelling is null or base_spelling is null or spelling is distinct from base_spelling||'s'
  or base_spelling ~ '(s|sh|ch|x|z|[^aeiou]y)$'
  or p_word_facts->>'senseId' is distinct from p_sense or p_base_facts->>'senseId' is distinct from p_base_sense
  or not public.adle_ed_dictionary_facts_current_v1(p_word,spelling,p_word_facts)
  or not public.adle_ed_dictionary_facts_current_v1(p_base,base_spelling,p_base_facts)
 then raise exception 'PLURAL_COMPLETE_CANONICAL_BASE_AND_TARGET_REQUIRED';end if;
 -- A complete noun base may derive from a verb or a deeper noun family.
 -- Require actual selected-sense memberships, rather than guessing by spelling
 -- or imposing a noun-only family anchor on descendant/immigrant.
 if not exists(select 1 from public.teaching_dictionary_families_with_current_meaning where family_key=p_family and is_current_family and review_status='approved')
  or exists(select 1 from (values(p_word,p_sense),(p_base,p_base_sense)) required(word_id,sense)
   where not (required.word_id=p_base and exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=p_family and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=p_base and f.canonical_base_sense_id=p_base_sense))
   and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm
    join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=fm.canonical_word_id and ma.sense_id=fm.sense_id
    where fm.canonical_word_id=required.word_id and fm.sense_id=required.sense and fm.family_key=p_family))
 then raise exception 'PLURAL_REVIEWED_FAMILY_MEMBERSHIPS_REQUIRED';end if;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'base',p_base,'baseSense',p_base_sense,'family',p_family,'wordFacts',p_word_facts,'baseFacts',p_base_facts));
 insert into public.teaching_dictionary_plural_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,word_facts,base_facts,source_fingerprint,reviewed_by,source_reference)
 values(p_word,p_sense,p_base,p_base_sense,'regular_s_plural',p_family,p_word_facts,p_base_facts,fingerprint,p_actor,p_source) on conflict(source_fingerprint) do nothing;
 select id into relation from public.teaching_dictionary_plural_form_versions where source_fingerprint=fingerprint;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('relationship',relation,'environment',p_environment,'meaningActivity',p_meaning_activity,'singularSortEligible',p_singular_sort));
 insert into public.teaching_dictionary_plural_s_choices(environment_key,relationship_id,meaning_activity,singular_sort_eligible,source_fingerprint,reviewed_by)
 values(p_environment,relation,p_meaning_activity,p_singular_sort,fingerprint,p_actor) on conflict(source_fingerprint) do nothing;
 select id into choice from public.teaching_dictionary_plural_s_choices where source_fingerprint=fingerprint;
 insert into public.teaching_dictionary_plural_s_choice_heads(environment_key,canonical_word_id,sense_id,choice_id)
 values(p_environment,p_word,p_sense,choice) on conflict(environment_key,canonical_word_id,sense_id) do update
 set choice_id=excluded.choice_id,revision=teaching_dictionary_plural_s_choice_heads.revision+1
 where teaching_dictionary_plural_s_choice_heads.choice_id is distinct from excluded.choice_id;
 return choice;
end $$;
create or replace function public.adle_plural_s_word_current_v1(w jsonb,p_environment text) returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
 select p_environment='staging' and w->>'meaningActivity'='match_only' and public.adle_plural_s_word_valid_v1(w)
 and public.adle_ed_dictionary_facts_current_v1((w->>'canonicalWordId')::uuid,w->>'word',w->'facts')
 and public.adle_ed_dictionary_facts_current_v1((w->>'baseCanonicalWordId')::uuid,w->>'base',w->'baseFacts')
 and exists(select 1 from public.teaching_dictionary_plural_form_versions r join public.teaching_dictionary_current_plural_s_choices c on c.relationship_id=r.id
  where r.id=(w->>'relationshipId')::uuid and r.canonical_word_id=(w->>'canonicalWordId')::uuid and r.sense_id=w->>'senseId'
   and r.base_word_id=(w->>'baseCanonicalWordId')::uuid and r.base_sense_id=w->>'baseSenseId' and r.family_key=w->>'familyKey'
   and r.word_facts=w->'facts' and r.base_facts=w->'baseFacts' and c.environment_key=p_environment
   and c.meaning_activity=w->>'meaningActivity' and c.singular_sort_eligible=(w->>'singularSortEligible')::boolean and 'plural-choice:'||c.id::text=w->>'approvalRef')
 and not exists(select 1 from (values((w->>'canonicalWordId')::uuid,w->>'senseId'),((w->>'baseCanonicalWordId')::uuid,w->>'baseSenseId')) needed(id,sense) where not (needed.id=(w->>'baseCanonicalWordId')::uuid and exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=w->>'familyKey' and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=needed.id and f.canonical_base_sense_id=needed.sense)) and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id where fm.canonical_word_id=needed.id and fm.sense_id=needed.sense and fm.family_key=w->>'familyKey'))
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'canonicalWordId')::uuid and s->>'id'=w->>'senseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and s->>'id'=w->>'baseSenseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key=p_environment and b.canonical_word_id=(w->>'canonicalWordId')::uuid and b.micro_skill_key='D4_INF_PLURALS_S' and b.sense_id=w->>'senseId')
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=p_environment and e.canonical_word_id=(w->>'canonicalWordId')::uuid and e.micro_skill_key='D4_INF_PLURALS_S')
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.micro_skill_key='D4_INF_PLURALS_S' and d.action='deassign');
$$;
notify pgrst,'reload schema';
commit;
