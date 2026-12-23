begin;
-- Grammatical relationships are shared Dictionary facts, not invented word parts.
create table public.teaching_dictionary_verb_form_versions (
 id uuid primary key default gen_random_uuid(),
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 sense_id text not null,base_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 base_sense_id text not null,grammatical_form text not null check(grammatical_form='simple_past'),
 family_key text not null,source_fingerprint text not null unique check(source_fingerprint ~ '^[a-f0-9]{64}$'),
 word_facts jsonb not null,base_facts jsonb not null,
 reviewed_by uuid not null references auth.users(id),reviewed_at timestamptz not null default now(),
 source_reference text not null check(length(source_reference) between 1 and 1000)
);
create index verb_form_word_sense on public.teaching_dictionary_verb_form_versions(canonical_word_id,sense_id,reviewed_at desc);
create table public.teaching_dictionary_irregular_past_choices (
 id uuid primary key default gen_random_uuid(),environment_key text not null check(environment_key in ('staging','production')),
 relationship_id uuid not null references public.teaching_dictionary_verb_form_versions(id),
 pattern text not null check(pattern in ('unchanged','i_to_a','ew','shorter_vowel_t','ought_aught','learned_pair')),
 subject_context text not null check(subject_context in ('any','singular','plural_or_you')),
 build_mode text not null check(build_mode in ('whole_change','whole_assembly','unchanged')),
 source_fingerprint text not null unique check(source_fingerprint ~ '^[a-f0-9]{64}$'),
 reviewed_by uuid not null references auth.users(id),reviewed_at timestamptz not null default now()
);
alter table public.teaching_dictionary_verb_form_versions enable row level security;
alter table public.teaching_dictionary_irregular_past_choices enable row level security;
revoke all on public.teaching_dictionary_verb_form_versions,public.teaching_dictionary_irregular_past_choices from public,anon,authenticated;
grant select on public.teaching_dictionary_verb_form_versions,public.teaching_dictionary_irregular_past_choices to service_role;

create function public.save_reviewed_irregular_past_choice(
 p_word uuid,p_sense text,p_word_revision timestamptz,p_base uuid,p_base_sense text,p_base_revision timestamptz,
 p_family text,p_pattern text,p_subject text,p_build text,p_environment text,p_actor uuid,p_source text
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare ws record;bs record;w jsonb;b jsonb;wf jsonb;bf jsonb;fingerprint text;relation uuid;choice uuid;spelling text;base_spelling text;
begin
 if p_environment not in ('staging','production') or p_actor is null or nullif(btrim(p_source),'') is null then raise exception 'PAST_REVIEW_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('past-review:'||p_word::text||':'||p_sense,0));
 select * into ws from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 select * into bs from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_base for share;
 if ws.reviewed_at is distinct from p_word_revision or bs.reviewed_at is distinct from p_base_revision then raise exception 'PAST_FACTS_CHANGED';end if;
 select value into w from jsonb_array_elements(ws.sense_set->'senses') where value->>'id'=p_sense and value->>'partOfSpeech'='verb';
 select value into b from jsonb_array_elements(bs.sense_set->'senses') where value->>'id'=p_base_sense and value->>'partOfSpeech'='verb';
 if w is null or b is null or not exists(select 1 from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense)
  or not exists(select 1 from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_base and sense_id=p_base_sense)
  or not exists(select 1 from public.teaching_dictionary_families_with_current_meaning where family_key=p_family and is_current_family and review_status='approved' and canonical_base_word_id=p_base and canonical_base_sense_id=p_base_sense)
 then raise exception 'PAST_APPROVED_FACTS_AND_BASE_FAMILY_REQUIRED';end if;
 select normalised_word into spelling from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select normalised_word into base_spelling from public.canonical_teaching_dictionary_words where id=p_base and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 if spelling is null or base_spelling is null or ((spelling=base_spelling)<>(p_pattern='unchanged')) or ((spelling=base_spelling)<>(p_build='unchanged'))
  or (spelling='was' and (base_spelling<>'be' or p_subject<>'singular')) or (spelling='were' and (base_spelling<>'be' or p_subject<>'plural_or_you'))
 then raise exception 'PAST_CONTEXT_CHOICE_INVALID';end if;
 select jsonb_build_object('sense',w,'pronunciation',(select value from jsonb_array_elements(ws.sense_set->'pronunciations') where value->>'id'=w->>'pronunciationId'),'parts',morphology_parts,'joins',morphology_joins,'transformations',morphology_transformations,'wordSum',word_sum) into wf from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense;
 select jsonb_build_object('sense',b,'pronunciation',(select value from jsonb_array_elements(bs.sense_set->'pronunciations') where value->>'id'=b->>'pronunciationId'),'parts',morphology_parts,'joins',morphology_joins,'transformations',morphology_transformations,'wordSum',word_sum) into bf from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_base and sense_id=p_base_sense;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'base',p_base,'baseSense',p_base_sense,'family',p_family,'wordFacts',wf,'baseFacts',bf));
 insert into public.teaching_dictionary_verb_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,source_fingerprint,word_facts,base_facts,reviewed_by,source_reference)
 values(p_word,p_sense,p_base,p_base_sense,'simple_past',p_family,fingerprint,wf,bf,p_actor,p_source) on conflict(source_fingerprint) do nothing;
 select id into relation from public.teaching_dictionary_verb_form_versions where source_fingerprint=fingerprint;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('relationship',relation,'environment',p_environment,'pattern',p_pattern,'subject',p_subject,'build',p_build));
 insert into public.teaching_dictionary_irregular_past_choices(environment_key,relationship_id,pattern,subject_context,build_mode,source_fingerprint,reviewed_by)
 values(p_environment,relation,p_pattern,p_subject,p_build,fingerprint,p_actor) on conflict(source_fingerprint) do nothing;
 select id into choice from public.teaching_dictionary_irregular_past_choices where source_fingerprint=fingerprint;
 return choice;
end $$;
revoke all on function public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text) to service_role;

-- Unchanged existing meanings may lack modern parts. They are preserved exactly;
-- every new or edited meaning still requires a complete reviewed analysis.
do $$
declare ddl text;original text;
begin
 select pg_get_functiondef('public.review_teaching_dictionary_multi_sense_csv(uuid,uuid,text,jsonb,jsonb,uuid,text)'::regprocedure) into original;
 ddl:=replace(original,'jsonb_array_length(p_analyses)<>jsonb_array_length(p_sense_set->''senses'')','jsonb_array_length(p_analyses)>jsonb_array_length(p_sense_set->''senses'')');
 if ddl=original then raise exception 'PAST_PRESERVATION_VALIDATOR_WITNESS_CHANGED';end if;
 ddl:=replace(ddl,'  insert into public.teaching_dictionary_reviewed_sense_sets', $guard$
  if exists(select 1 from jsonb_array_elements(p_sense_set->'senses') s
    where not exists(select 1 from jsonb_array_elements(p_analyses) a where a->>'senseId'=s->>'id')
    and (not exists(select 1 from jsonb_array_elements(coalesce(v_current.sense_set->'senses','[]'::jsonb)) old where old=s)
      or (select value from jsonb_array_elements(p_sense_set->'pronunciations') where value->>'id'=s->>'pronunciationId')
       is distinct from (select value from jsonb_array_elements(coalesce(v_current.sense_set->'pronunciations','[]'::jsonb)) where value->>'id'=s->>'pronunciationId')))
    then raise exception 'MULTI_SENSE_CSV_CHANGED_MEANING_ANALYSIS_REQUIRED';end if;
  insert into public.teaching_dictionary_reviewed_sense_sets$guard$);
 if position('MULTI_SENSE_CSV_CHANGED_MEANING_ANALYSIS_REQUIRED' in ddl)=0 then raise exception 'PAST_PRESERVATION_INSERT_WITNESS_CHANGED';end if;
 execute ddl;
end $$;
notify pgrst,'reload schema';
commit;
