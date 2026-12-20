-- Preserve one spelling per pool slot while validating every reviewed meaning/audio pair.
-- Existing packages without meaning variants keep their original closure.
begin;
create or replace function public.publish_adle_ing_package_v1(p_package jsonb,p_package_file_sha256 text,p_published_by text)
returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$'
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'ing_endings_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'ing_endings_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>4
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>4
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>12
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>12
    then raise exception 'ing package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('ing_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ing dependency invalid'; end if;
    if a->>'authorityType'='ing_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ing approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_ing_word_valid_v1(w) or w->>'microSkillKey'<>a#>>'{semanticProjection,microSkillKey}'
          or not exists(select 1 from public.canonical_teaching_dictionary_words where id=(w->>'canonicalWordId')::uuid and display_word=w->>'word' and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure')
          then raise exception 'ing word not approved in canonical dictionary'; end if;
        if w ? 'meaningVariants' then
          if w->>'microSkillKey'<>'D4_INF_ING_ENDINGS_IE_TO_Y'
            or jsonb_typeof(w->'meaningVariants') is distinct from 'array'
            or nullif(w->>'senseId','') is null
            or exists(select 1 from jsonb_array_elements(w->'meaningVariants') v
              where not public.adle_ing_word_valid_v1(v.value)
                or v.value ? 'meaningVariants'
                or v.value->>'canonicalWordId' is distinct from w->>'canonicalWordId'
                or v.value->>'word' is distinct from w->>'word'
                or v.value->>'microSkillKey' is distinct from w->>'microSkillKey'
                or nullif(v.value->>'senseId','') is null)
            or (select count(distinct v.value->>'senseId') from jsonb_array_elements(jsonb_build_array(w) || (w->'meaningVariants')) v)
              <> 1 + jsonb_array_length(w->'meaningVariants')
            then raise exception 'ing meaning variants invalid'; end if;
        end if;
      end loop;
    end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ing immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  for a in select value from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='ing_word_members' loop
    select value->'semanticProjection' into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure' and value#>>'{semanticProjection,microSkillKey}'=a#>>'{semanticProjection,microSkillKey}';
    if d->>'capability'<>'single_ing_word_audio' or d->'words' is distinct from
      (select jsonb_agg(jsonb_build_object('canonicalWordId',w.value->>'canonicalWordId','word',w.value->>'word','sentence',w.value->>'dictationSentence','audioText',w.value->>'audioText') order by member.ordinality,w.ordinality)
       from jsonb_array_elements(a#>'{semanticProjection,words}') with ordinality member,
         lateral jsonb_array_elements(jsonb_build_array(member.value) || coalesce(member.value->'meaningVariants','[]'::jsonb)) with ordinality w) then raise exception 'ing audio closure mismatch'; end if;
  end loop;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'ing_endings_word_lab','v1','ing_endings_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ing immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' not in ('D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y')
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['ing_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ing exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end $$;

-- Snapshot fingerprints use an explicit bytewise key order. Release authority
-- fingerprints retain the established database canonicalizer.

revoke all on function public.publish_adle_ing_package_v1(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_ing_package_v1(jsonb,text,text) to service_role;
commit;
