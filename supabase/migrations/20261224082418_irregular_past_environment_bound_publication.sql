begin;
-- Keep issued releases and staging entry points intact. New publications must
-- validate selected facts, lesson choices and regular contrasts in their own environment.
do $$
declare definition text; signature text:='public.publish_adle_irregular_past_package_v1(p_package jsonb, p_package_file_sha256 text, p_published_by text)';
begin
 select pg_get_functiondef('public.publish_adle_irregular_past_package_v1(jsonb,text,text)'::regprocedure) into definition;
 if position(signature in definition)=0 or position('adle_irregular_past_word_current_v1(w,''staging'')' in definition)=0 or position('h.environment_key=''staging''' in definition)=0 then raise exception 'PAST_PUBLISHER_ENVIRONMENT_WITNESS_CHANGED';end if;
 definition:=replace(definition,signature,'public.publish_adle_irregular_past_package_v2(p_package jsonb, p_package_file_sha256 text, p_published_by text, p_environment_key text)');
 definition:=replace(definition,'adle_irregular_past_word_current_v1(w,''staging'')','adle_irregular_past_word_current_v1(w,p_environment_key)');
 definition:=replace(definition,'h.environment_key=''staging''','h.environment_key=p_environment_key');
 definition:=replace(definition,E'begin\n  if jsonb_typeof(p_package)',E'begin\n  if p_environment_key is null or p_environment_key not in (''staging'',''production'') then raise exception ''PAST_PUBLICATION_ENVIRONMENT_INVALID'';end if;\n  if jsonb_typeof(p_package)');
 if position('PAST_PUBLICATION_ENVIRONMENT_INVALID' in definition)=0 then raise exception 'PAST_PUBLISHER_ENTRY_WITNESS_CHANGED';end if;
 execute definition;
end $$;
revoke all on function public.publish_adle_irregular_past_package_v2(jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_irregular_past_package_v2(jsonb,text,text,text) to service_role;

create function public.publish_activate_adle_irregular_past_v2(p_package jsonb,p_package_file_sha256 text,p_expected_heads jsonb,p_readiness_report jsonb,p_actor uuid,p_environment_key text)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare release_id uuid;release_sha text;skill text:='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST';head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if p_environment_key is null or p_environment_key not in ('staging','production') or p_actor is null
  or jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>1
  or not p_expected_heads ? skill or p_readiness_report->>'schemaVersion' is distinct from '1'
  or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true' then raise exception 'PAST_PUBLICATION_SCOPE_INVALID';end if;
 if p_readiness_report#>>'{scope,kind}'='child_allowlist' then
  if jsonb_typeof(p_readiness_report#>'{scope,childIds}') is distinct from 'array' or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
   or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived)) then raise exception 'PAST_TEST_LEARNER_SCOPE_INVALID';end if;
 elsif p_environment_key<>'production' or p_readiness_report#>'{scope}' is distinct from '{"kind":"all_eligible"}'::jsonb then raise exception 'PAST_CONFIGURED_LEARNER_SCOPE_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment_key||':irregular_past_word_lab:v1:shared',0));
 release_id:=public.publish_adle_irregular_past_package_v2(p_package,p_package_file_sha256,p_actor::text,p_environment_key);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 select current_revision_id into head from public.adle_route_activation_heads where environment_key=p_environment_key and route_id='irregular_past_word_lab' and route_version='v1' and micro_skill_key=skill for update;
 if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
 if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'PAST_ACTIVATION_CHANGED_REVIEW_PREVIEW';end if;
 perform public.set_adle_route_activation_revision_v2(release_sha,skill,p_environment_key,'enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed irregular past lesson in '||p_environment_key);
 return release_id;
end $$;
revoke all on function public.publish_activate_adle_irregular_past_v2(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_irregular_past_v2(jsonb,text,jsonb,jsonb,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
