begin;
create function public.adle_irregular_past_issued_finish_authority_v1(p_metadata jsonb,p_child uuid)
returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
 select p_child is not null
 and public.adle_incomplete_assignment_runtime_policy_v2((p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid)='allow_existing'
 and exists(select 1 from public.adle_route_activation_revisions issued
   join public.adle_curriculum_release_manifests release on release.id=issued.release_manifest_id
   where issued.id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
    and issued.release_manifest_id=(p_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
    and issued.release_manifest_sha256=p_metadata#>>'{curriculumRelease,releaseManifestSha256}'
    and issued.dependency_fingerprint=p_metadata#>>'{curriculumRelease,dependencyFingerprint}'
    and release.release_manifest_sha256=issued.release_manifest_sha256 and release.dependency_fingerprint=issued.dependency_fingerprint
    and issued.route_id='irregular_past_word_lab' and issued.route_version='v1'
    and issued.activation_route_key='irregular_past_word_lab:v1' and issued.micro_skill_key='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST'
    and issued.activation_status='enabled' and issued.readiness_report->>'schemaVersion'='1'
    and issued.readiness_report->>'emergencyDisableAvailable'='true'
    and ((issued.readiness_report->'scope'='{"kind":"all_eligible"}'::jsonb)
      or (issued.readiness_report#>>'{scope,kind}'='child_allowlist'
        and jsonb_typeof(issued.readiness_report#>'{scope,childIds}')='array'
        and issued.readiness_report#>'{scope,childIds}' ? p_child::text)));
$$;
revoke all on function public.adle_irregular_past_issued_finish_authority_v1(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.adle_irregular_past_issued_finish_authority_v1(jsonb,uuid) to service_role;
do $$
declare old text;updated text;first_at integer;last_at integer;
begin
 select pg_get_functiondef('public.complete_adle_irregular_past_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date)'::regprocedure) into old;
 first_at:=position(' if not public.adle_release_activation_allows_child_v2(' in old);
 last_at:=position('then raise exception ''ed Finish activation changed'';end if;' in old);
 if first_at=0 or last_at<=first_at then raise exception 'PAST_FROZEN_SCOPE_FINISH_WITNESS_CHANGED';end if;
 updated:=overlay(old placing ' if not public.adle_irregular_past_issued_finish_authority_v1(h.lesson_route_metadata,p_child_id) ' from first_at for last_at-first_at);
 execute updated;
end $$;
commit;
