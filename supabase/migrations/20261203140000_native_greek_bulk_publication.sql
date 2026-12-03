begin;
-- One atomic native Greek publication. The existing native publisher remains
-- responsible for exact current Dictionary/package checks and immutable rows.
create function public.publish_adle_greek_bulk_review_v1(
 p_package jsonb,p_file_sha256 text,p_environment text,p_expected_head uuid,p_actor uuid,p_initial_child uuid default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 current_head uuid; old_revision public.adle_route_activation_revisions%rowtype;
 old_context jsonb; closure jsonb; word jsonb; release_id uuid; revision_id uuid; report jsonb; release_hash text;
begin
 if p_environment not in ('staging','production') or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  then raise exception 'GREEK_BULK_REVIEW_ACTOR_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended('greek-bulk:'||p_environment,0));
 select current_revision_id into current_head from adle_route_activation_heads where environment_key=p_environment
  and route_id='greek_root_word_lab' and route_version='v1' and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' for update;
 if current_head is distinct from p_expected_head then raise exception 'GREEK_BULK_HEAD_CHANGED';end if;
 if current_head is null then
  if p_environment<>'staging' or p_initial_child is null or not exists(select 1 from children where id=p_initial_child and parent_user_id=p_actor and not is_archived)
   then raise exception 'GREEK_BULK_STAGING_CHILD_REQUIRED';end if;
  report:=jsonb_build_object('schemaVersion',1,'emergencyDisableAvailable',true,'scope',jsonb_build_object('kind','child_allowlist','childIds',jsonb_build_array(p_initial_child)));
 else
  select * into strict old_revision from adle_route_activation_revisions where id=current_head;
  if old_revision.activation_status<>'enabled' then raise exception 'GREEK_BULK_ROUTE_NOT_ENABLED';end if;
  report:=old_revision.readiness_report;
  -- Inspect the frozen source even if an approved edit awaits republication.
  old_context:=adle_greek_release_context_v1(old_revision.release_manifest_id,false);
 end if;
 select value#>'{semanticProjection,dictionary}' into strict closure from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
 for word in select value from jsonb_array_elements(closure->'words') loop
  if exists(select 1 from teaching_dictionary_pair_latest_decisions where environment_key=p_environment
    and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and canonical_word_id=(word->>'canonicalWordId')::uuid and action='deassign')
    or exists(select 1 from teaching_dictionary_bulk_review_exclusions where environment_key=p_environment
    and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and canonical_word_id=(word->>'canonicalWordId')::uuid)
   then raise exception 'GREEK_BULK_WORD_EXCLUDED';end if;
  if not exists(select 1 from jsonb_array_elements(coalesce(old_context#>'{closure,words}','[]'::jsonb)) old
    where old->>'canonicalWordId'=word->>'canonicalWordId' and old->>'senseId'=word->>'senseId')
   and not exists(select 1 from teaching_dictionary_effective_lesson_sense_bindings b
    join teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=b.canonical_word_id
    join lateral jsonb_array_elements(ss.sense_set->'senses') s on s->>'id'=b.sense_id
    where b.environment_key=p_environment and b.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS'
      and b.canonical_word_id=(word->>'canonicalWordId')::uuid and b.sense_id=word->>'senseId' and b.sense_snapshot=s)
   then raise exception 'GREEK_BULK_TEACHING_MEANING_REQUIRED';end if;
 end loop;
 release_id:=publish_adle_greek_root_package_v1(p_package,p_file_sha256,p_actor);
 select release_manifest_sha256 into strict release_hash from adle_curriculum_release_manifests where id=release_id;
 if old_revision.release_manifest_id=release_id then return jsonb_build_object('releaseId',release_id,'activationRevisionId',current_head,'wordCount',jsonb_array_length(closure->'words'));end if;
 revision_id:=set_adle_route_activation_revision_v2(release_hash,'D4_MOR_ROOTS_COMMON_GREEK_ROOTS',p_environment,'enabled','allow_existing',
  report||jsonb_build_object('nativeGreekBulkReview',jsonb_build_object('wordCount',jsonb_array_length(closure->'words'),'dictionaryFingerprint',closure->>'dictionaryFingerprint')),
  current_head,p_actor::text,'Reviewed canonical Greek Bulk review publication');
 perform adle_greek_release_context_v1(release_id,true);
 if not adle_route_activation_revision_is_current_v2(revision_id,release_id,release_hash,(select dependency_fingerprint from adle_curriculum_release_manifests where id=release_id))
  then raise exception 'GREEK_BULK_ACTIVATION_CHECK_FAILED';end if;
 return jsonb_build_object('releaseId',release_id,'activationRevisionId',revision_id,'wordCount',jsonb_array_length(closure->'words'));
end $$;
revoke all on function public.publish_adle_greek_bulk_review_v1(jsonb,text,text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.publish_adle_greek_bulk_review_v1(jsonb,text,text,uuid,uuid,uuid) to service_role;
-- The selector and database persistence gate both respect explicit removals,
-- including practice words selected from an older immutable release.
alter function public.assert_adle_greek_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid,date) rename to assert_adle_greek_assignment_before_bulk_v1;
revoke all on function public.assert_adle_greek_assignment_before_bulk_v1(jsonb,jsonb,jsonb,uuid,uuid,date) from public,anon,authenticated,service_role;
create function public.assert_adle_greek_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid,p_date date) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare environment text;
begin
 perform assert_adle_greek_assignment_before_bulk_v1(p_snapshot,p_metadata,p_items,p_child,p_parent,p_date);
 select environment_key into strict environment from adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 if exists(select 1 from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,facts,words}') w
  where exists(select 1 from teaching_dictionary_pair_latest_decisions d where d.environment_key=environment and d.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.action='deassign')
   or exists(select 1 from teaching_dictionary_bulk_review_exclusions e where e.environment_key=environment and e.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and e.canonical_word_id=(w->>'canonicalWordId')::uuid))
 then raise exception 'GREEK_ASSIGNMENT_WORD_EXCLUDED';end if;
end $$;
revoke all on function public.assert_adle_greek_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.assert_adle_greek_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid,date) to service_role;
notify pgrst,'reload schema';
commit;
