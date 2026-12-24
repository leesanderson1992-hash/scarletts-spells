begin;
-- Issued lessons keep their exact immutable release and selected facts. A newer
-- publication must not invalidate them; the operational safety policy can still
-- block incomplete work explicitly. Keep the original child scope and hashes.
do $$
declare old text;updated text;
begin
 select pg_get_functiondef('public.complete_adle_irregular_past_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date)'::regprocedure) into old;
 updated:=replace(old,
 $before$or not public.adle_route_activation_revision_is_current_v2((h.lesson_route_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid,(h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid,h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestSha256}',h.lesson_route_metadata#>>'{curriculumRelease,dependencyFingerprint}')$before$,
 $after$or public.adle_incomplete_assignment_runtime_policy_v2((h.lesson_route_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid) is distinct from 'allow_existing'
  or not exists(select 1 from public.adle_route_activation_revisions issued
    where issued.id=(h.lesson_route_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
      and issued.release_manifest_id=(h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
      and issued.release_manifest_sha256=h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestSha256}'
      and issued.dependency_fingerprint=h.lesson_route_metadata#>>'{curriculumRelease,dependencyFingerprint}'
      and issued.route_id='irregular_past_word_lab' and issued.route_version='v1'
      and issued.activation_route_key='irregular_past_word_lab:v1'
      and issued.micro_skill_key='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST')$after$);
 if updated=old then raise exception 'PAST_ISSUED_FINISH_AUTHORITY_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
