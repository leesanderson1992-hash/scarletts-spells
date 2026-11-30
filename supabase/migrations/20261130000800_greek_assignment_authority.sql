begin;
create function public.adle_greek_release_context_v1(p_release_id uuid,p_require_fresh boolean default true) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare r public.adle_curriculum_release_manifests%rowtype; c jsonb; package jsonb; authorities jsonb;
begin
 select * into strict r from public.adle_curriculum_release_manifests where id=p_release_id;
 if r.route_id<>'greek_root_word_lab' or r.route_version<>'v1' or r.activation_route_key<>'greek_root_word_lab:v1' or r.payload_version<>1 then raise exception 'GREEK_RELEASE_ROUTE_INVALID';end if;
 if (select count(*) from public.adle_curriculum_release_dependencies where release_manifest_id=r.id)<>3 then raise exception 'GREEK_RELEASE_DEPENDENCIES_INVALID';end if;
 select jsonb_agg(a.authority_manifest order by case d.authority_type when 'family_membership' then 1 when 'teaching_content' then 2 when 'teaching_dictionary_closure' then 3 else 4 end) into authorities
 from public.adle_curriculum_release_dependencies d join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id and a.authority_key=d.authority_key and a.authority_type=d.authority_type and a.schema_version=d.authority_schema_version and a.semantic_fingerprint=d.semantic_fingerprint
 where d.release_manifest_id=r.id and d.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and a.manifest_file_sha256=r.manifest_file_sha256;
 c:=authorities#>'{2,semanticProjection,dictionary}';
 package:=public.adle_greek_release_package_v1(r.release_key,r.approval_refs,c);
 if authorities is distinct from package->'authorities' or r.manifest_payload is distinct from package->'manifest'
  or r.release_manifest_sha256 is distinct from public.adle_canonical_json_sha256_v1(r.manifest_payload)
  or r.dependency_fingerprint is distinct from public.adle_canonical_json_sha256_v1(r.manifest_payload->'microSkills') then raise exception 'GREEK_RELEASE_AUTHORITIES_INVALID';end if;
 if p_require_fresh and c is distinct from public.adle_greek_dictionary_v1(c->'roster') then raise exception 'GREEK_RELEASE_DICTIONARY_CHANGED';end if;
 return jsonb_build_object('closure',c,'teaching',authorities#>'{1,semanticProjection,teaching}','manifest',r.manifest_payload,'packageSha256',package->'packageSha256');
end $$;
create function public.assert_adle_greek_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid,p_date date) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare revision public.adle_route_activation_revisions%rowtype; release public.adle_curriculum_release_manifests%rowtype; context jsonb; c jsonb; expected jsonb; release_binding jsonb;
 lin jsonb; oldest uuid; lesson jsonb:=p_snapshot#>'{payload,resolvedLesson}';
begin
 if not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not coalesce(is_archived,false)) then raise exception 'GREEK_ASSIGNMENT_OWNERSHIP_INVALID';end if;
 select * into strict revision from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 perform 1 from public.adle_route_activation_heads where current_revision_id=revision.id for share;
 if not found then raise exception 'GREEK_ASSIGNMENT_ACTIVATION_INVALID';end if;
 select * into strict release from public.adle_curriculum_release_manifests where id=revision.release_manifest_id;
 if revision.route_id<>'greek_root_word_lab' or revision.route_version<>'v1' or revision.activation_route_key<>'greek_root_word_lab:v1' or revision.micro_skill_key<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS'
  or not public.adle_release_activation_allows_child_v2(revision.id,p_child)
  or not public.adle_route_activation_revision_is_current_v2(revision.id,release.id,release.release_manifest_sha256,release.dependency_fingerprint) then raise exception 'GREEK_ASSIGNMENT_ACTIVATION_INVALID';end if;
 context:=public.adle_greek_release_context_v1(release.id,true);c:=context->'closure';
 if lesson->>'sourceClass' is distinct from 'canonical_reviewed' or lesson->'facts' is distinct from jsonb_build_object('families',c->'families','words',c->'words') or lesson->'roster' is distinct from c->'roster' then raise exception 'GREEK_ASSIGNMENT_FACTS_CHANGED';end if;
 release_binding:=jsonb_build_object('activationRevisionId',revision.id,'releaseManifestId',release.id,'releaseKey',release.release_key,'releaseManifestSha256',release.release_manifest_sha256,'dependencyFingerprint',release.dependency_fingerprint);
 expected:=public.adle_greek_compile_snapshot_v3(lesson,jsonb_build_object('childId',p_child,'parentUserId',p_parent,'date',p_date::text),release_binding,context->'teaching');
 if p_snapshot is distinct from expected->'snapshot' or p_metadata is distinct from expected->'lessonRouteMetadata' or p_items is distinct from expected->'items' then raise exception 'GREEK_ASSIGNMENT_SNAPSHOT_BINDING_INVALID';end if;
 if exists(select 1 from public.adle_learning_items i where i.child_id=p_child and i.row_status='active' and i.item_status='paused_parent_review' and exists(select 1 from jsonb_array_elements(c->'words') w where w->>'canonicalWordId'=i.canonical_word_id::text)) then raise exception 'GREEK_WORD_PENDING_PARENT_REVIEW';end if;
 if exists(select 1 from public.adle_learning_items where child_id=p_child and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and row_status='active' and item_status in('pending','pending_reteach') and source_kind<>'stretch_selection' group by canonical_word_id having count(*)>1) then raise exception 'GREEK_ASSIGNMENT_AMBIGUOUS_LINEAGE';end if;
 for lin in select value from jsonb_array_elements(lesson->'lineage') loop
  if lin->>'learningItemId' is null then
   if exists(select 1 from public.adle_learning_items i where i.child_id=p_child and i.canonical_word_id=(lin->>'canonicalWordId')::uuid and i.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and i.row_status='active' and i.item_status in('pending','pending_reteach') and i.source_kind<>'stretch_selection') then raise exception 'GREEK_ASSIGNMENT_AUTHENTIC_LINEAGE_OMITTED';end if;
  else
  if not exists(select 1 from public.adle_learning_items i where i.id=(lin->>'learningItemId')::uuid and i.child_id=p_child and i.canonical_word_id=(lin->>'canonicalWordId')::uuid and i.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and i.row_status='active' and i.item_status in('pending','pending_reteach') and i.source_kind=lin->>'sourceKind' and i.source_ref=lin->>'sourceRef' and i.source_kind<>'stretch_selection') then raise exception 'GREEK_ASSIGNMENT_LINEAGE_INVALID';end if;
  end if;
 end loop;
 select canonical_word_id into oldest from public.adle_learning_items where child_id=p_child and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and row_status='active' and item_status in('pending','pending_reteach') and source_kind<>'stretch_selection' order by intake_on,id limit 1;
 if oldest is null or not exists(select 1 from jsonb_array_elements(c->'words') w where w->>'canonicalWordId'=oldest::text) then raise exception 'GREEK_ASSIGNMENT_OLDEST_DEMAND_OUTSIDE_PILOT';end if;
end $$;
create function public.adle_greek_assignment_context_v1(p_child uuid,p_parent uuid,p_environment text) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare revision public.adle_route_activation_revisions%rowtype; release public.adle_curriculum_release_manifests%rowtype; context jsonb;
begin
 if p_environment not in('local','staging','production') or not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not coalesce(is_archived,false)) then raise exception 'GREEK_ASSIGNMENT_OWNERSHIP_INVALID';end if;
 select r.* into revision from public.adle_route_activation_heads h join public.adle_route_activation_revisions r on r.id=h.current_revision_id where h.environment_key=p_environment and h.route_id='greek_root_word_lab' and h.route_version='v1' and h.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS';
 if revision.id is null then return jsonb_build_object('status','blocked','reason','greek_route_not_released');end if;
 if revision.activation_status<>'enabled' then return jsonb_build_object('status','blocked','reason','greek_route_'||revision.activation_status);end if;
 if not public.adle_release_activation_allows_child_v2(revision.id,p_child) then return jsonb_build_object('status','blocked','reason','greek_child_outside_activation_scope');end if;
 select * into strict release from public.adle_curriculum_release_manifests where id=revision.release_manifest_id;
 if not public.adle_route_activation_revision_is_current_v2(revision.id,release.id,release.release_manifest_sha256,release.dependency_fingerprint) then raise exception 'GREEK_ASSIGNMENT_ACTIVATION_INVALID';end if;
 context:=public.adle_greek_release_context_v1(release.id,true);
 return context||jsonb_build_object('status','ready','release',jsonb_build_object('activationRevisionId',revision.id,'releaseManifestId',release.id,'releaseKey',release.release_key,'releaseManifestSha256',release.release_manifest_sha256,'dependencyFingerprint',release.dependency_fingerprint));
end $$;
revoke all on function public.adle_greek_assignment_context_v1(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.adle_greek_assignment_context_v1(uuid,uuid,text) to service_role;
revoke all on function public.adle_greek_release_context_v1(uuid,boolean),public.assert_adle_greek_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.adle_greek_release_context_v1(uuid,boolean),public.assert_adle_greek_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid,date) to service_role;
commit;
