begin;
-- A shared selected-noun relationship is separate from route teaching decisions.
create table public.teaching_dictionary_plural_form_versions (
 id uuid primary key default gen_random_uuid(),
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 sense_id text not null,
 base_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 base_sense_id text not null,
 grammatical_form text not null check(grammatical_form='regular_s_plural'),
 family_key text not null,
 word_facts jsonb not null,
 base_facts jsonb not null,
 source_fingerprint text not null unique check(source_fingerprint ~ '^[a-f0-9]{64}$'),
 reviewed_by uuid not null references auth.users(id),
 reviewed_at timestamptz not null default now(),
 source_reference text not null check(length(source_reference) between 1 and 1000)
);
create index plural_form_word_sense on public.teaching_dictionary_plural_form_versions(canonical_word_id,sense_id,reviewed_at desc);
create table public.teaching_dictionary_plural_s_choices (
 id uuid primary key default gen_random_uuid(),
 environment_key text not null check(environment_key='staging'),
 relationship_id uuid not null references public.teaching_dictionary_plural_form_versions(id),
 meaning_activity text not null check(meaning_activity in ('match_only','transformation')),
 singular_sort_eligible boolean not null,
 source_fingerprint text not null unique check(source_fingerprint ~ '^[a-f0-9]{64}$'),
 reviewed_by uuid not null references auth.users(id),
 reviewed_at timestamptz not null default now()
);
alter table public.teaching_dictionary_plural_form_versions enable row level security;
alter table public.teaching_dictionary_plural_s_choices enable row level security;
revoke all on public.teaching_dictionary_plural_form_versions,public.teaching_dictionary_plural_s_choices from public,anon,authenticated;
grant select on public.teaching_dictionary_plural_form_versions,public.teaching_dictionary_plural_s_choices to service_role;

create function public.save_reviewed_plural_s_choice(
 p_word uuid,p_sense text,p_word_revision timestamptz,p_base uuid,p_base_sense text,p_base_revision timestamptz,
 p_family text,p_word_facts jsonb,p_base_facts jsonb,p_meaning_activity text,p_singular_sort boolean,
 p_environment text,p_actor uuid,p_source text
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;
begin
 if p_environment is distinct from 'staging' or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is null or p_meaning_activity not in ('match_only','transformation')
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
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
   where not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm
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
 return choice;
end $$;
revoke all on function public.save_reviewed_plural_s_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,jsonb,jsonb,text,boolean,text,uuid,text) from public,anon,authenticated;
grant execute on function public.save_reviewed_plural_s_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,jsonb,jsonb,text,boolean,text,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
