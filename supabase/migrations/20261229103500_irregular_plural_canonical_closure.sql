-- Require canonical noun number/context facts in the exact published closure. Staging only.
begin;
do $guard$ begin if md5(pg_get_functiondef('public.publish_adle_plural_irregular_package_v2'::regproc))<>'092880c69dc1cca7ce9cb173942a2f02' then raise exception 'IRREGULAR_CLOSURE_SOURCE_CHANGED';end if;end $guard$;
CREATE OR REPLACE FUNCTION public.publish_adle_plural_irregular_package_v2(p_package jsonb, p_package_file_sha256 text, p_published_by text, p_environment text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
 if p_environment is null or p_environment not in ('staging') then raise exception 'PLURAL_PUBLICATION_ENVIRONMENT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':irregular_plural_word_lab:v1:current-review',0));
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' or public.adle_generic_snapshot_json_sha256_v1(p_package) is distinct from p_package_file_sha256
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'irregular_plural_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'irregular_plural_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>1
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>1
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('irregular_plural_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='irregular_plural_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_plural_irregular_word_current_v1(w,p_environment) then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' and a->'semanticProjection' is distinct from '{"schemaVersion":1,"microSkillKey":"D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS","teachingVersion":1,"readingContentVersion":"irregular_plural_reading_v1","stageSequence":["teaching","sort","match","build","archery","cover","dictation","reflection"],"reflectionPrompt":"What will help you remember how to make these nouns plural?"}'::jsonb then raise exception 'PLURAL_CODED_TEACHING_VERSION_REQUIRED';end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  select value into strict a from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
  select value into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='irregular_plural_word_members';
  select value into strict s from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_content';
  if a#>>'{semanticProjection,capability}' is distinct from 'plural_irregular_selected_noun_word_and_sentence_audio' or a#>'{semanticProjection,words}' is distinct from (select jsonb_agg(jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseSenseId',closure.member->'baseSenseId','baseFacts',closure.member->'baseFacts','numberForms',closure.member->'numberForms') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)) then raise exception 'past exact canonical closure required';end if;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'irregular_plural_word_lab','v1','irregular_plural_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' is distinct from 'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['irregular_plural_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $function$
;
notify pgrst,'reload schema';
commit;
