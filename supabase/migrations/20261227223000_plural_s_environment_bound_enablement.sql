begin;
-- Environment-bound regular -s support. Applying this schema creates no release,
-- assignment, canonical approval or activation. Production data requires separate authority.

alter table public.teaching_dictionary_plural_s_choices drop constraint teaching_dictionary_plural_s_choices_environment_key_check;
alter table public.teaching_dictionary_plural_s_choices add constraint teaching_dictionary_plural_s_choices_environment_key_check check(environment_key in ('staging','production'));

alter table public.teaching_dictionary_plural_s_choice_heads drop constraint teaching_dictionary_plural_s_choice_heads_environment_key_check;
alter table public.teaching_dictionary_plural_s_choice_heads add constraint teaching_dictionary_plural_s_choice_heads_environment_key_check check(environment_key in ('staging','production'));

CREATE OR REPLACE FUNCTION public.save_reviewed_plural_s_choice(p_word uuid, p_sense text, p_word_revision timestamp with time zone, p_base uuid, p_base_sense text, p_base_revision timestamp with time zone, p_family text, p_word_facts jsonb, p_base_facts jsonb, p_meaning_activity text, p_singular_sort boolean, p_environment text, p_actor uuid, p_source text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;
begin
 if (p_environment is null or p_environment not in ('staging','production')) or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is distinct from 'match_only'
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_s_word_lab:v1:current-review',0));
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
end $function$
;

CREATE OR REPLACE FUNCTION public.review_plural_complete_noun_base_family(p_word uuid, p_sense text, p_existing_family text, p_actor uuid, p_source text, p_environment text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare w public.canonical_teaching_dictionary_words%rowtype; s jsonb; parts jsonb; k text; f public.canonical_teaching_dictionary_lexical_base_families%rowtype;
begin
 if (p_environment is null or p_environment not in ('staging','production')) or p_actor is null or not exists(select 1 from auth.users where id=p_actor) or nullif(btrim(p_source),'') is null then raise exception 'COMPLETE_BASE_REVIEW_REQUIRED'; end if;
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
end $function$
;

CREATE OR REPLACE FUNCTION public.adle_plural_s_word_current_v1(w jsonb, p_environment text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_environment in ('staging','production') and w->>'meaningActivity'='match_only' and public.adle_plural_s_word_valid_v1(w)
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
$function$
;

CREATE OR REPLACE FUNCTION public.lock_plural_s_review_mutation_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if coalesce(to_jsonb(new),to_jsonb(old))->>'environment_key' in ('staging','production')
  and coalesce(to_jsonb(new),to_jsonb(old))->>'micro_skill_key'='D4_INF_PLURALS_S'
 then perform pg_advisory_xact_lock(hashtextextended((coalesce(to_jsonb(new),to_jsonb(old))->>'environment_key')||':plural_s_word_lab:v1:current-review',0));end if;
 if tg_op='DELETE' then return old;end if;return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.assert_adle_plural_s_assignment_v1(p_snapshot jsonb, p_metadata jsonb, p_items jsonb, p_child uuid, p_parent uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
 
  if not public.adle_plural_s_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'plural_s_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(r.environment_key||':plural_s_word_lab:v1:current-review',0));
  if r.route_id<>'plural_s_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='plural_s_word_members';
  if members is null then raise exception 'past published pool missing';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not public.adle_plural_s_word_current_v1(w,r.environment_key) then raise exception 'PLURAL_CURRENT_SELECTION_CHANGED';end if;
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  if r.environment_key not in ('staging','production') or p_snapshot#>>'{payload,resolvedLesson,teachingContentVersion}' is distinct from 'plural_s_reading_v1' or not exists(select 1 from public.children c where c.id=p_child and c.parent_user_id=p_parent and not c.is_archived) then raise exception 'PLURAL_ASSIGNMENT_SCOPE_INVALID';end if;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_S' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,pluralActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.adle_plural_s_issued_finish_authority_v1(p_metadata jsonb, p_child uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_child is not null
 and public.adle_incomplete_assignment_runtime_policy_v2((p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid)='allow_existing'
 and exists(select 1 from public.adle_route_activation_revisions issued
   join public.adle_curriculum_release_manifests release on release.id=issued.release_manifest_id
   where issued.id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
    and issued.release_manifest_id=(p_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
    and issued.release_manifest_sha256=p_metadata#>>'{curriculumRelease,releaseManifestSha256}'
    and issued.dependency_fingerprint=p_metadata#>>'{curriculumRelease,dependencyFingerprint}'
    and release.release_manifest_sha256=issued.release_manifest_sha256 and release.dependency_fingerprint=issued.dependency_fingerprint
    and issued.environment_key in ('staging','production') and issued.route_id='plural_s_word_lab' and issued.route_version='v1'
    and issued.activation_route_key='plural_s_word_lab:v1' and issued.micro_skill_key='D4_INF_PLURALS_S'
    and issued.activation_status='enabled' and issued.readiness_report->>'schemaVersion'='1'
    and issued.readiness_report->>'emergencyDisableAvailable'='true'
    and ((issued.environment_key='production' and issued.readiness_report->'scope'='{"kind":"all_eligible"}'::jsonb)
      or (issued.readiness_report#>>'{scope,kind}'='child_allowlist'
        and jsonb_typeof(issued.readiness_report#>'{scope,childIds}')='array'
        and issued.readiness_report#>'{scope,childIds}' ? p_child::text)));
$function$
;

CREATE OR REPLACE FUNCTION public.record_plural_s_workbook_family_dependencies_v2(p_word uuid, p_expected_reviewed_at timestamp with time zone, p_dependencies jsonb, p_file_hash text, p_actor uuid, p_environment text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare item jsonb;analysis record;part jsonb;revision timestamptz;dictionary_only boolean;n integer:=0;
begin
 if p_environment is null or p_environment not in ('staging','production') or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or coalesce(p_file_hash,'')!~'^[a-f0-9]{64}$' or jsonb_typeof(p_dependencies) is distinct from 'array'
  or jsonb_array_length(p_dependencies)>20
  or not exists(select 1 from public.micro_skill_catalog where micro_skill_key='D4_INF_PLURALS_S' and is_active and is_assignable)
 then raise exception 'PLURAL_FAMILY_REQUEST_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('plural-family-dependencies:'||p_word::text,0));
 select reviewed_at into revision from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 if revision is null or revision is distinct from p_expected_reviewed_at then raise exception 'PLURAL_FAMILY_SOURCE_CHANGED';end if;
 for item in select value from jsonb_array_elements(p_dependencies) loop
  if jsonb_typeof(item#>'{context,dictionaryOnly}') is distinct from 'boolean' then raise exception 'PLURAL_FAMILY_ROLE_REQUIRED';end if;
  dictionary_only:=(item#>>'{context,dictionaryOnly}')::boolean;
  select * into analysis from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=item->>'senseId';
  select value into part from jsonb_array_elements(analysis.morphology_parts) where value->>'id'=item->>'componentPartId' and value->>'kind' in ('base','root');
  if analysis.id is null or part is null or (not dictionary_only and not exists(
   select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') sense
   where ss.canonical_word_id=p_word and sense->>'id'=item->>'senseId' and sense->>'partOfSpeech'='noun'))
   or (not dictionary_only and (nullif(item#>>'{context,pluralFacts,plural_teaching_base}','') is null
    or item#>>'{context,pluralFacts,plural_meaning_activity}' is distinct from 'match_only'
    or coalesce(item#>>'{context,pluralFacts,plural_singular_sort}','') not in ('Yes','No')))
  then raise exception 'PLURAL_FAMILY_PART_OR_LESSON_CHOICE_INVALID';end if;
  insert into public.teaching_dictionary_family_dependencies(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id,base_form,base_kind,expected_meaning,expected_morphology_id,expected_reviewed_at,context,reviewed_by)
  values(p_environment,'D4_INF_PLURALS_S',p_word,item->>'senseId',part->>'id',lower(part->>'sourceText'),case when part->>'kind'='root' then 'bound_root' else 'free_base' end,part->>'gloss',analysis.id,revision,
   (item->'context')||jsonb_build_object('nativeWorkbookFileHash',p_file_hash),p_actor)
  on conflict(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id) do update
   set expected_morphology_id=excluded.expected_morphology_id,expected_reviewed_at=excluded.expected_reviewed_at,base_form=excluded.base_form,base_kind=excluded.base_kind,expected_meaning=excluded.expected_meaning,
    context=excluded.context,reviewed_by=excluded.reviewed_by,
    confirmed_family_key=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.confirmed_family_key else null end,
    status=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.status else 'waiting' end,
    updated_at=clock_timestamp();
  n:=n+1;
 end loop;
 return n;
end $function$
;

create or replace function public.record_plural_s_workbook_family_dependencies(p_word uuid,p_expected_reviewed_at timestamptz,p_dependencies jsonb,p_file_hash text,p_actor uuid) returns integer language sql security invoker set search_path=public,pg_temp as $$ select public.record_plural_s_workbook_family_dependencies_v2(p_word,p_expected_reviewed_at,p_dependencies,p_file_hash,p_actor,'staging') $$;

CREATE OR REPLACE FUNCTION public.publish_adle_plural_s_package_v2(p_package jsonb, p_package_file_sha256 text, p_published_by text, p_environment text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
 if p_environment is null or p_environment not in ('staging','production') then raise exception 'PLURAL_PUBLICATION_ENVIRONMENT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_s_word_lab:v1:current-review',0));
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' or public.adle_generic_snapshot_json_sha256_v1(p_package) is distinct from p_package_file_sha256
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'plural_s_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'plural_s_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>1
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>1
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('plural_s_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='plural_s_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_plural_s_word_current_v1(w,p_environment) then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' and a->'semanticProjection' is distinct from '{"schemaVersion":1,"microSkillKey":"D4_INF_PLURALS_S","teachingVersion":1,"readingContentVersion":"plural_s_reading_v1","stageSequence":["teaching","sort","match","archery","cover","dictation","reflection"],"reflectionPrompt":"What will help you remember how to make these nouns plural?"}'::jsonb then raise exception 'PLURAL_CODED_TEACHING_VERSION_REQUIRED';end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  select value into strict a from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
  select value into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='plural_s_word_members';
  select value into strict s from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_content';
  if a#>>'{semanticProjection,capability}' is distinct from 'plural_s_selected_noun_word_and_sentence_audio' or a#>'{semanticProjection,words}' is distinct from (select jsonb_agg(jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseSenseId',closure.member->'baseSenseId','baseFacts',closure.member->'baseFacts') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)) then raise exception 'past exact canonical closure required';end if;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'plural_s_word_lab','v1','plural_s_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' is distinct from 'D4_INF_PLURALS_S'
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['plural_s_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $function$
;

create or replace function public.publish_adle_plural_s_package_v1(p_package jsonb,p_package_file_sha256 text,p_published_by text) returns uuid language sql security invoker set search_path=public,pg_temp as $$ select public.publish_adle_plural_s_package_v2(p_package,p_package_file_sha256,p_published_by,'staging') $$;

CREATE OR REPLACE FUNCTION public.publish_activate_adle_plural_s_v2(p_package jsonb, p_package_file_sha256 text, p_expected_heads jsonb, p_readiness_report jsonb, p_actor uuid, p_environment_key text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare release_id uuid;release_sha text;skill text;head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if p_environment_key is null or p_environment_key not in ('staging','production') or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>1 or not p_expected_heads ?& array['D4_INF_PLURALS_S']
  or p_readiness_report->>'schemaVersion' is distinct from '1' or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true'
  then raise exception 'PLURAL_PUBLICATION_SCOPE_INVALID';end if;
 if p_environment_key='production' then
  if p_readiness_report->'scope' is distinct from '{"kind":"all_eligible"}'::jsonb then raise exception 'PLURAL_PRODUCTION_SCOPE_INVALID';end if;
 else
  if p_readiness_report#>>'{scope,kind}' is distinct from 'child_allowlist' or jsonb_typeof(p_readiness_report#>'{scope,childIds}') is distinct from 'array'
    or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
    or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived))
    then raise exception 'PLURAL_STAGING_SCOPE_INVALID';end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment_key||':plural_s_word_lab:v1:shared',0));
 release_id:=public.publish_adle_plural_s_package_v2(p_package,p_package_file_sha256,p_actor::text,p_environment_key);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 foreach skill in array array['D4_INF_PLURALS_S'] loop
  select current_revision_id into head from public.adle_route_activation_heads where environment_key=p_environment_key and route_id='plural_s_word_lab' and route_version='v1' and micro_skill_key=skill for update;
  if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
  if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'ed shared activation changed; review the current preview';end if;
  perform public.set_adle_route_activation_revision_v2(release_sha,skill,p_environment_key,'enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed regular plural lesson');
 end loop;
 return release_id;
end; $function$
;

create or replace function public.publish_activate_adle_plural_s_staging_v1(p_package jsonb,p_package_file_sha256 text,p_expected_heads jsonb,p_readiness_report jsonb,p_actor uuid) returns uuid language sql security invoker set search_path=public,pg_temp as $$ select public.publish_activate_adle_plural_s_v2(p_package,p_package_file_sha256,p_expected_heads,p_readiness_report,p_actor,'staging') $$;

do $migration$
declare definition text;old_guard text:=$old$if r.environment_key is distinct from 'staging' or p_skill is distinct from 'D4_INF_PLURALS_S'$old$;
new_guard text:=$new$if r.environment_key not in ('staging','production') or p_skill is distinct from 'D4_INF_PLURALS_S'$new$;
begin
 select pg_get_functiondef('public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)'::regprocedure) into strict definition;
 if position(old_guard in definition)=0 then
  if position(new_guard in definition)>0 then return;end if;
  raise exception 'PLURAL_ENVIRONMENT_INTAKE_PREIMAGE_CHANGED';
 end if;
 execute replace(definition,old_guard,new_guard);
end $migration$;

revoke all on function public.record_plural_s_workbook_family_dependencies_v2(uuid,timestamptz,jsonb,text,uuid,text) from public,anon,authenticated;
grant execute on function public.record_plural_s_workbook_family_dependencies_v2(uuid,timestamptz,jsonb,text,uuid,text) to service_role;

revoke all on function public.publish_adle_plural_s_package_v2(jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_plural_s_package_v2(jsonb,text,text,text) to service_role;

revoke all on function public.publish_activate_adle_plural_s_v2(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_plural_s_v2(jsonb,text,jsonb,jsonb,uuid,text) to service_role;

notify pgrst,'reload schema';
commit;
