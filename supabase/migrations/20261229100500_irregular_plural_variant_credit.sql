-- Distinguish a valid regular alternative from the taught target spelling. Staging only.
begin;
do $guard$ begin if md5(pg_get_functiondef('public.save_reviewed_plural_irregular_choice'::regproc))<>'6d17618f5164dc762c5c6d832bfce929' then raise exception 'IRREGULAR_VARIANT_SOURCE_CHANGED';end if;end $guard$;
drop function public.save_reviewed_plural_irregular_choice(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone,text,jsonb,jsonb,text,boolean,text,uuid,text,text,text,integer,text);
CREATE OR REPLACE FUNCTION public.save_reviewed_plural_irregular_choice(p_word uuid, p_sense text, p_word_revision timestamp with time zone, p_base uuid, p_base_sense text, p_base_revision timestamp with time zone, p_family text, p_word_facts jsonb, p_base_facts jsonb, p_meaning_activity text, p_singular_sort boolean, p_environment text, p_actor uuid, p_source text, p_number_use text, p_context_sentence text, p_context_position integer, p_regular_variant text, p_accept_regular_variant boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;variant_spellings jsonb;accepted_spellings jsonb;number_forms jsonb;context_id text;token text;
begin
 if (p_environment is null or p_environment not in ('staging')) or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is distinct from 'match_only'
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':irregular_plural_word_lab:v1:current-review',0));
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
 if spelling is null or base_spelling is null or spelling in (base_spelling||'s',base_spelling||'es')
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
 if p_accept_regular_variant is null or (p_accept_regular_variant and p_regular_variant='None') then raise exception 'IRREGULAR_ALTERNATIVE_SPELLING_REVIEW_REQUIRED';end if;
 if p_number_use is null or p_number_use not in ('Plural only','Singular and plural') or p_regular_variant is null or p_regular_variant not in ('None','Singular + s','Singular + es') or (spelling=base_spelling and p_number_use<>'Singular and plural') or p_context_position is null or p_context_position<0 or nullif(btrim(p_context_sentence),'') is null then raise exception 'IRREGULAR_NOUN_NUMBER_REVIEW_REQUIRED';end if;
 perform public.adle_plural_irregular_gap_v1(p_context_sentence,p_context_position,spelling);
 context_id:='noun-plural-context:'||public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'sentence',p_context_sentence,'index',p_context_position));
 variant_spellings:=case p_regular_variant when 'Singular + s' then jsonb_build_array(base_spelling||'s') when 'Singular + es' then jsonb_build_array(base_spelling||'es') else '[]'::jsonb end;
 accepted_spellings:=case when p_accept_regular_variant then variant_spellings else '[]'::jsonb end;
 if variant_spellings?spelling then raise exception 'IRREGULAR_VARIANT_DUPLICATES_TARGET';end if;
 number_forms:=jsonb_build_object('singular',case when p_number_use='Singular and plural' and spelling<>base_spelling then jsonb_build_array(base_spelling,spelling) else jsonb_build_array(base_spelling) end,'plural',jsonb_build_array(spelling)||variant_spellings,'context',jsonb_build_object('id',context_id,'senseId',p_sense,'number','plural','sentence',p_context_sentence,'targetTokenIndex',p_context_position));
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'base',p_base,'baseSense',p_base_sense,'family',p_family,'wordFacts',p_word_facts,'baseFacts',p_base_facts,'nounNumberForms',number_forms));
 insert into public.teaching_dictionary_plural_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,word_facts,base_facts,source_fingerprint,reviewed_by,source_reference,noun_number_forms)
 values(p_word,p_sense,p_base,p_base_sense,case when spelling=base_spelling then 'unchanged_plural' else 'irregular_plural' end,p_family,p_word_facts,p_base_facts,fingerprint,p_actor,p_source,number_forms) on conflict(source_fingerprint) do nothing;
 select id into relation from public.teaching_dictionary_plural_form_versions where source_fingerprint=fingerprint;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('relationship',relation,'environment',p_environment,'meaningActivity',p_meaning_activity,'singularSortEligible',p_singular_sort,'acceptedSpellings',accepted_spellings));
 insert into public.teaching_dictionary_plural_irregular_choices(environment_key,relationship_id,meaning_activity,singular_sort_eligible,source_fingerprint,reviewed_by,accepted_spellings,regular_variant)
 values(p_environment,relation,p_meaning_activity,p_singular_sort,fingerprint,p_actor,accepted_spellings,p_regular_variant) on conflict(source_fingerprint) do nothing;
 select id into choice from public.teaching_dictionary_plural_irregular_choices where source_fingerprint=fingerprint;
 insert into public.teaching_dictionary_plural_irregular_choice_heads(environment_key,canonical_word_id,sense_id,choice_id)
 values(p_environment,p_word,p_sense,choice) on conflict(environment_key,canonical_word_id,sense_id) do update
 set choice_id=excluded.choice_id,revision=teaching_dictionary_plural_irregular_choice_heads.revision+1
 where teaching_dictionary_plural_irregular_choice_heads.choice_id is distinct from excluded.choice_id;
 return choice;
end $function$
;
revoke all on function public.save_reviewed_plural_irregular_choice(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone,text,jsonb,jsonb,text,boolean,text,uuid,text,text,text,integer,text ,boolean) from public,anon,authenticated;
grant execute on function public.save_reviewed_plural_irregular_choice(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone,text,jsonb,jsonb,text,boolean,text,uuid,text,text,text,integer,text ,boolean) to service_role;
notify pgrst,'reload schema';
commit;
