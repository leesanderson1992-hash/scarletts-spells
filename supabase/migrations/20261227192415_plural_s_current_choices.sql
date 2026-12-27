begin;
create table public.teaching_dictionary_plural_s_choice_heads (
 environment_key text not null check(environment_key='staging'),
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),sense_id text not null,
 choice_id uuid not null references public.teaching_dictionary_plural_s_choices(id),revision bigint not null default 1,
 primary key(environment_key,canonical_word_id,sense_id)
);
alter table public.teaching_dictionary_plural_s_choice_heads enable row level security;
revoke all on public.teaching_dictionary_plural_s_choice_heads from public,anon,authenticated;
grant select on public.teaching_dictionary_plural_s_choice_heads to service_role;
insert into public.teaching_dictionary_plural_s_choice_heads(environment_key,canonical_word_id,sense_id,choice_id)
 select distinct on(c.environment_key,r.canonical_word_id,r.sense_id) c.environment_key,r.canonical_word_id,r.sense_id,c.id
 from public.teaching_dictionary_plural_s_choices c join public.teaching_dictionary_plural_form_versions r on r.id=c.relationship_id
 order by c.environment_key,r.canonical_word_id,r.sense_id,c.reviewed_at desc,c.id desc;
create view public.teaching_dictionary_current_plural_s_choices with(security_invoker=true) as
 select c.*,h.canonical_word_id,h.sense_id,h.revision from public.teaching_dictionary_plural_s_choice_heads h
 join public.teaching_dictionary_plural_s_choices c on c.id=h.choice_id;
revoke all on public.teaching_dictionary_current_plural_s_choices from public,anon,authenticated;
grant select on public.teaching_dictionary_current_plural_s_choices to service_role;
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
 and not exists(select 1 from (values((w->>'canonicalWordId')::uuid,w->>'senseId'),((w->>'baseCanonicalWordId')::uuid,w->>'baseSenseId')) needed(id,sense) where not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id where fm.canonical_word_id=needed.id and fm.sense_id=needed.sense and fm.family_key=w->>'familyKey'))
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'canonicalWordId')::uuid and s->>'id'=w->>'senseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and s->>'id'=w->>'baseSenseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key=p_environment and b.canonical_word_id=(w->>'canonicalWordId')::uuid and b.micro_skill_key='D4_INF_PLURALS_S' and b.sense_id=w->>'senseId')
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=p_environment and e.canonical_word_id=(w->>'canonicalWordId')::uuid and e.micro_skill_key='D4_INF_PLURALS_S')
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.micro_skill_key='D4_INF_PLURALS_S' and d.action='deassign');
$$;
create function public.lock_plural_s_review_mutation_v1() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if coalesce(to_jsonb(new),to_jsonb(old))->>'environment_key'='staging'
  and coalesce(to_jsonb(new),to_jsonb(old))->>'micro_skill_key'='D4_INF_PLURALS_S'
 then perform pg_advisory_xact_lock(hashtextextended('staging:plural_s_word_lab:v1:current-review',0));end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function public.lock_plural_s_review_mutation_v1() from public,anon,authenticated;
create trigger plural_s_review_mutation_lock before insert or update or delete on public.teaching_dictionary_pair_decision_events for each row execute function public.lock_plural_s_review_mutation_v1();
create trigger plural_s_review_mutation_lock before insert or update or delete on public.teaching_dictionary_bulk_review_exclusions for each row execute function public.lock_plural_s_review_mutation_v1();
create trigger plural_s_review_mutation_lock before insert or update or delete on public.teaching_dictionary_lesson_sense_bindings for each row execute function public.lock_plural_s_review_mutation_v1();
create or replace function public.publish_adle_plural_s_package_v1(p_package jsonb,p_package_file_sha256 text,p_published_by text)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
 perform pg_advisory_xact_lock(hashtextextended('staging:plural_s_word_lab:v1:current-review',0));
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
        if not public.adle_plural_s_word_current_v1(w,'staging') then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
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
end; $$;
create or replace function public.assert_adle_plural_s_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('staging:plural_s_word_lab:v1:current-review',0));
  if not public.adle_plural_s_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'plural_s_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
  if r.route_id<>'plural_s_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='plural_s_word_members';
  if members is null then raise exception 'past published pool missing';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not public.adle_plural_s_word_current_v1(w,'staging') then raise exception 'PLURAL_CURRENT_SELECTION_CHANGED';end if;
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  if r.environment_key is distinct from 'staging' or p_snapshot#>>'{payload,resolvedLesson,teachingContentVersion}' is distinct from 'plural_s_reading_v1' or not exists(select 1 from public.children c where c.id=p_child and c.parent_user_id=p_parent and not c.is_archived) then raise exception 'PLURAL_ASSIGNMENT_SCOPE_INVALID';end if;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_S' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,pluralActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $$;
notify pgrst,'reload schema';
commit;
