begin;

-- Installed readers do nothing until a separately reviewed environment cutover
-- records its aliases. Historical evidence and issued lesson JSON are retained.
create table if not exists public.adle_suffix_skill_successors (
  environment_key text not null check (environment_key in ('local','staging','production')),
  source_micro_skill_key text not null references public.micro_skill_catalog(micro_skill_key),
  target_micro_skill_key text not null references public.micro_skill_catalog(micro_skill_key),
  curriculum_version text not null,
  created_at timestamptz not null default now(),
  primary key(environment_key, source_micro_skill_key),
  check (source_micro_skill_key<>target_micro_skill_key)
);

create table if not exists public.adle_suffix_skill_merge_receipts (
  curriculum_version text not null,
  entity_table text not null,
  entity_id uuid not null,
  before_row jsonb not null,
  after_row jsonb not null,
  created_at timestamptz not null default now(),
  primary key(curriculum_version,entity_table,entity_id)
);

alter table public.adle_suffix_skill_successors enable row level security;
alter table public.adle_suffix_skill_merge_receipts enable row level security;
revoke all on public.adle_suffix_skill_successors,public.adle_suffix_skill_merge_receipts from public,anon,authenticated;
grant select,insert,update,delete on public.adle_suffix_skill_successors,public.adle_suffix_skill_merge_receipts to service_role;

create or replace function public.adle_suffix_skill_for_environment(p_skill text,p_environment text)
returns text language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce((select target_micro_skill_key from public.adle_suffix_skill_successors
    where source_micro_skill_key=p_skill and environment_key=p_environment),p_skill)
$$;
revoke all on function public.adle_suffix_skill_for_environment(text,text) from public,anon,authenticated;
grant execute on function public.adle_suffix_skill_for_environment(text,text) to service_role;

-- A curriculum rename changes the interpretation of the parent's original
-- source key, not their approval or the resolver/content admission gates.
do $migration$
declare body text;
  legacy_previous text := $legacy$((receipt.id is null and source.micro_skill_key=p_requested_skill) or (
        receipt.old_micro_skill_key=source.micro_skill_key
        and receipt.new_micro_skill_key=p_requested_skill
      ))$legacy$;
  legacy_effective text := 'case when receipt.id is null then source.micro_skill_key when receipt.old_micro_skill_key=source.micro_skill_key then receipt.new_micro_skill_key else null end';
  previous text := $previous$coalesce(current_route.new_micro_skill_key,legacy.new_micro_skill_key,
        source.micro_skill_key)=p_requested_skill$previous$;
  replacement text := $replacement$(coalesce(current_route.new_micro_skill_key,legacy.new_micro_skill_key,
        source.micro_skill_key)=p_requested_skill or exists (
      select 1 from public.adle_suffix_skill_successors suffix_identity
      where suffix_identity.source_micro_skill_key=coalesce(current_route.new_micro_skill_key,legacy.new_micro_skill_key,source.micro_skill_key)
        and suffix_identity.target_micro_skill_key=p_requested_skill
        and not exists(select 1 from public.adle_suffix_skill_successors conflicting_identity
          where conflicting_identity.source_micro_skill_key=suffix_identity.source_micro_skill_key
            and conflicting_identity.target_micro_skill_key<>suffix_identity.target_micro_skill_key)
    ))$replacement$;
begin
  select pg_get_functiondef('public.adle_effective_pending_intake_skill_v1(uuid,text)'::regprocedure) into body;
  if position('suffix_identity' in body)=0 then
    if position(previous in body)=0 and position(legacy_previous in body)>0 then
      previous:=legacy_previous;
      replacement:='('||legacy_effective||'=p_requested_skill or exists (
        select 1 from public.adle_suffix_skill_successors suffix_identity
        where suffix_identity.source_micro_skill_key=('||legacy_effective||')
          and suffix_identity.target_micro_skill_key=p_requested_skill
          and not exists(select 1 from public.adle_suffix_skill_successors conflicting_identity
            where conflicting_identity.source_micro_skill_key=suffix_identity.source_micro_skill_key
              and conflicting_identity.target_micro_skill_key<>suffix_identity.target_micro_skill_key)))';
    end if;
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'SUFFIX_PENDING_INTAKE_IDENTITY_FUNCTION_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

-- A veto on either old skill still vetoes the merged relationship. Spelling
-- correction authority, resolver visibility and its enable receipt are intact.
do $migration$
declare body text;
  previous text := 'decision.micro_skill_key=mapping.micro_skill_key';
  replacement text := 'public.adle_suffix_skill_for_environment(decision.micro_skill_key,p_environment_key)=public.adle_suffix_skill_for_environment(mapping.micro_skill_key,p_environment_key)
          and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions explicit_restore
            where explicit_restore.environment_key=p_environment_key
              and explicit_restore.canonical_word_id=decision.canonical_word_id
              and explicit_restore.micro_skill_key=public.adle_suffix_skill_for_environment(decision.micro_skill_key,p_environment_key)
              and explicit_restore.action=''restore'' and explicit_restore.sequence_number>decision.sequence_number)';
begin
  select pg_get_functiondef('public.find_resolver_visible_token_safe_canonical_mappings_scoped(text[],text,text,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'SUFFIX_SCOPED_RESOLVER_FUNCTION_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

-- Explicit reassignment to the successor also clears inherited review-only
-- exclusions for those exact selected words, within the existing transaction.
do $migration$
declare body text;
  previous text := 'delete from public.teaching_dictionary_bulk_review_exclusions
    where environment_key=p_environment and micro_skill_key=p_skill_key';
  replacement text := 'delete from public.teaching_dictionary_bulk_review_exclusions
    where environment_key=p_environment and public.adle_suffix_skill_for_environment(micro_skill_key,p_environment)=p_skill_key';
begin
  select pg_get_functiondef('public.reconcile_teaching_dictionary_bulk_review_v2(text,text,uuid[],uuid[],uuid[],uuid[],uuid[],uuid,uuid,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'SUFFIX_BULK_EXCLUSION_FUNCTION_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

do $migration$
declare body text;
  marker text := 'where word.normalised_word=p_correct_spelling_normalized';
  checks text := 'where not exists(select 1 from public.teaching_dictionary_pair_latest_decisions explicit_suffix_restore
    where explicit_suffix_restore.environment_key=p_environment_key
      and explicit_suffix_restore.canonical_word_id=decision.canonical_word_id
      and explicit_suffix_restore.micro_skill_key=public.adle_suffix_skill_for_environment(decision.micro_skill_key,p_environment_key)
      and explicit_suffix_restore.action=''restore'' and explicit_suffix_restore.sequence_number>decision.sequence_number)
    and word.normalised_word=p_correct_spelling_normalized';
begin
  select pg_get_functiondef('public.find_current_deassigned_micro_skill_keys_for_word(text,text,text)'::regprocedure) into body;
  if position('explicit_suffix_restore' in body)=0 then
    if (length(body)-length(replace(body,marker,'')))/length(marker)<>1 then
      raise exception 'SUFFIX_REVIEW_VETO_FUNCTION_CHANGED';
    end if;
    execute replace(body,marker,checks);
  end if;
end $migration$;

-- Keep the original checks; extend only the explicitly supported skill scope.
do $migration$
declare body text;
  previous text := '''D4_MOR_SUFFIXES_OUS'',''D4_MOR_SUFFIXES_LY'']';
  replacement text := '''D4_MOR_SUFFIXES_OUS'',''D4_MOR_SUFFIXES_LY'',
    ''D4_MOR_SUFFIXES_LY_ALLY'',''D4_MOR_SUFFIXES_OUS_IOUS_EOUS'',
    ''D4_MOR_SUFFIXES_ADJECTIVE_Y'',''D4_MOR_SUFFIXES_ABLY_IBLY'',
    ''D4_MOR_SUFFIXES_ATION'',''D4_MOR_SUFFIXES_ION_NOUNS'',
    ''D4_MOR_SUFFIXES_ANT_ENT'',''D4_MOR_SUFFIXES_AGENT_ER_OR_AR'',
    ''D4_MOR_SUFFIXES_CIAN_PEOPLE'']';
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'SUFFIX_CANONICAL_PUBLISH_SCOPE_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;

-- An adjective used by -ably/-ibly transfer is shared approved content. Check
-- it atomically when publishing the adverb, then retain the immutable snapshot.
do $migration$
declare body text;
  marker text := '  previous_scope:=current_setting(''app.teaching_dictionary_canonical_suffix_scope'',true);';
  legacy_source text := $legacy$and approved.sense_set=draft.payload#>'{suffixAdjectiveSource,senseSet}'
          and approved.reviewed_at=(draft.payload#>>'{suffixAdjectiveSource,reviewedAt}')::timestamptz$legacy$;
  selected_source text := $selected$and exists(select 1 from jsonb_array_elements(approved.sense_set->'senses') source_sense
            where source_sense=draft.payload#>'{suffixAdjectiveSource,senseSet,senses,0}'
              and source_sense->>'id'=draft.payload#>>'{suffixAdjectiveSource,senseId}'
              and source_sense->>'partOfSpeech'='adjective')$selected$;
  checks text := $checks$
  if p_micro_skill_key='D4_MOR_SUFFIXES_ABLY_IBLY' and exists (
    select 1 from public.teaching_dictionary_route_content_versions candidate
    join public.teaching_dictionary_manager_drafts draft on draft.id=candidate.draft_id
    where candidate.id=any(p_versions) and draft.payload->'suffixAdjectiveSource' is not null
      and not exists (
        select 1 from public.canonical_teaching_dictionary_words adjective
        join public.teaching_dictionary_reviewed_sense_sets approved on approved.canonical_word_id=adjective.id
        join public.teaching_dictionary_current_sense_family_memberships family on family.canonical_word_id=adjective.id
        where adjective.id::text=draft.payload#>>'{suffixAdjectiveSource,wordId}'
          and adjective.row_status='active'
          and adjective.display_word=draft.payload#>>'{suffixAdjectiveSource,displayWord}'
          and exists(select 1 from jsonb_array_elements(approved.sense_set->'senses') source_sense
            where source_sense=draft.payload#>'{suffixAdjectiveSource,senseSet,senses,0}'
              and source_sense->>'id'=draft.payload#>>'{suffixAdjectiveSource,senseId}'
              and source_sense->>'partOfSpeech'='adjective')
          and family.sense_id=draft.payload#>>'{suffixAdjectiveSource,senseId}'
          and family.family_key=draft.payload#>>'{suffixAdjectiveSource,familyKey}'
      )
  ) then raise exception 'TEACHING_SUFFIX_ADJECTIVE_SOURCE_CHANGED'; end if;
$checks$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)'::regprocedure) into body;
  -- Accept the exact earlier staging iteration of this unreleased migration.
  if position(legacy_source in body)>0 then
    execute replace(body,legacy_source,selected_source);
    return;
  end if;
  if position('TEACHING_SUFFIX_ADJECTIVE_SOURCE_CHANGED' in body)=0 then
    if (length(body)-length(replace(body,marker,'')))/length(marker)<>1 then
      raise exception 'SUFFIX_CANONICAL_PUBLISH_SOURCE_CHANGED';
    end if;
    execute replace(body,marker,checks||marker);
  end if;
end $migration$;

commit;
