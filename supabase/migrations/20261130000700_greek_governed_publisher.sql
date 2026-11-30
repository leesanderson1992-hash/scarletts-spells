begin;
-- Keep every prior route's hash rule exactly as installed. Greek semantic
-- projections use the same bytewise canonical hash as their native compiler.
do $migration$
declare expression text;
begin
 select pg_get_expr(conbin,conrelid) into strict expression from pg_constraint
 where conrelid='public.adle_curriculum_dependency_authorities'::regclass and conname='adle_curriculum_dependency_authorities_semantic_hash_check';
 execute 'alter table public.adle_curriculum_dependency_authorities drop constraint adle_curriculum_dependency_authorities_semantic_hash_check';
 execute 'alter table public.adle_curriculum_dependency_authorities add constraint adle_curriculum_dependency_authorities_semantic_hash_check check(case when semantic_projection->>''routeId''=''greek_root_word_lab'' then semantic_fingerprint=public.adle_weak_vowel_json_sha256_v1(semantic_projection) else ('||expression||') end)';
end $migration$;
create function public.publish_adle_greek_root_package_v1(p_package jsonb,p_package_file_sha256 text,p_actor uuid) returns uuid
language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare c jsonb; expected jsonb; m jsonb:=p_package->'manifest'; a jsonb; d jsonb; aid uuid; rid uuid;
begin
 -- This is a separately authorised service-role operation; preparing a package
 -- never calls it. Existing actor identity and exact package bytes are required.
 if p_actor is null or not exists(select 1 from auth.users where id=p_actor) or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' then raise exception 'GREEK_PUBLISH_ACTOR_REQUIRED';end if;
 select value#>'{semanticProjection,dictionary}' into strict c from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
 if c is distinct from public.adle_greek_dictionary_v1(c->'roster') then raise exception 'GREEK_PUBLISH_DICTIONARY_CHANGED';end if;
 expected:=public.adle_greek_release_package_v1(m->>'releaseKey',m->'approvalRefs',c);
 if p_package is distinct from expected then raise exception 'GREEK_PACKAGE_INVALID';end if;
 -- Serialise retries/conflicts for the same immutable release key. Ledger
 -- inserts and dependencies share one transaction; failure rolls all back.
 perform pg_advisory_xact_lock(hashtextextended('greek-release:'||(m->>'releaseKey'),0));
 for a in select value from jsonb_array_elements(p_package->'authorities') loop
  aid:=null;
  insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
  values(a->>'authorityKey',a->>'authorityType',1,'release_ledger',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',a->>'semanticFingerprint',jsonb_build_object('packageSha256',p_package->'packageSha256'),m->'approvalRefs',p_actor::text)
  on conflict(authority_type,authority_key) do nothing returning id into aid;
  if aid is null and not exists(select 1 from public.adle_curriculum_dependency_authorities where authority_type=a->>'authorityType' and authority_key=a->>'authorityKey' and authority_manifest=a and manifest_file_sha256=p_package_file_sha256 and published_by=p_actor::text) then raise exception 'GREEK_IMMUTABLE_AUTHORITY_CONFLICT';end if;
 end loop;
 insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
 values(m->>'releaseKey',2,p_package_file_sha256,m,public.adle_canonical_json_sha256_v1(m),public.adle_canonical_json_sha256_v1(m->'microSkills'),'greek_root_word_lab','v1','greek_root_word_lab:v1',1,m->'approvalRefs',p_actor::text)
 on conflict(release_key) do nothing returning id into rid;
 if rid is null then
  select id into strict rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256 and published_by=p_actor::text;
  if (select count(*) from public.adle_curriculum_release_dependencies where release_manifest_id=rid)<>3 then raise exception 'GREEK_RELEASE_DEPENDENCIES_INCOMPLETE';end if;
  return rid;
 end if;
 for d in select value from jsonb_array_elements(m#>'{microSkills,0,dependencies}') loop
  select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and semantic_fingerprint=d->>'semanticFingerprint' and schema_version=1;
  insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
  values(rid,'D4_MOR_ROOTS_COMMON_GREEK_ROOTS',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
 end loop;
 return rid;
end $$;
revoke all on function public.publish_adle_greek_root_package_v1(jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.publish_adle_greek_root_package_v1(jsonb,text,uuid) to service_role;
commit;
