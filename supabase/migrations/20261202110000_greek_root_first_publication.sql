begin;
-- First Greek publication is explicit. Staging is restricted to an owned test child.
create function public.publish_adle_root_bulk_review_v2(p_package jsonb,p_package_file_sha256 text,p_environment text,p_expected_head uuid,p_actor uuid,p_initial_child uuid default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare skill text:=p_package#>>'{manifest,microSkills,0,microSkillKey}'; closure jsonb; release_id uuid; manifest_sha text; activation uuid; report jsonb;
begin
 if p_expected_head is not null then return public.publish_adle_latin_root_bulk_review_v1(p_package,p_package_file_sha256,p_environment,p_expected_head,p_actor);end if;
 if skill is distinct from 'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or p_environment is null or p_environment not in('staging','production') then raise exception 'ROOT_INITIAL_PUBLICATION_NOT_ALLOWED';end if;
 perform pg_advisory_xact_lock(hashtextextended('root-initial:'||p_environment||':'||skill,0));
 if exists(select 1 from public.adle_route_activation_heads where environment_key=p_environment and route_id='latin_root_word_lab' and micro_skill_key=skill)
  then raise exception 'ROOT_INITIAL_PREVIEW_STALE';end if;
 if p_environment='staging' then
  if p_initial_child is null or not exists(select 1 from public.children where id=p_initial_child and parent_user_id=p_actor and not is_archived)
   then raise exception 'ROOT_STAGING_TEST_CHILD_REQUIRED';end if;
  report:=jsonb_build_object('schemaVersion',1,'emergencyDisableAvailable',true,'scope',jsonb_build_object('kind','child_allowlist','childIds',jsonb_build_array(p_initial_child)));
 else report:='{"schemaVersion":1,"emergencyDisableAvailable":true,"scope":{"kind":"all_eligible"}}'::jsonb;end if;
 select value->'semanticProjection' into strict closure from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
 if closure->>'microSkillKey' is distinct from skill or closure->>'reviewEnvironment' is distinct from p_environment
  or not public.adle_latin_root_reviewed_subset_current_v1(closure) then raise exception 'ROOT_INITIAL_FACTS_CHANGED';end if;
 release_id:=public.publish_adle_latin_root_package_v1(p_package,p_package_file_sha256,p_actor::text);
 select release_manifest_sha256 into strict manifest_sha from public.adle_curriculum_release_manifests where id=release_id;
 activation:=public.set_adle_route_activation_revision_v2(manifest_sha,skill,p_environment,'enabled','allow_existing',report,null,p_actor::text,'First reviewed Greek root workbook publication');
 return jsonb_build_object('releaseId',release_id,'activationRevisionId',activation,'wordCount',jsonb_array_length(closure#>'{dictionary,words}'));
end $$;
revoke all on function public.publish_adle_root_bulk_review_v2(jsonb,text,text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.publish_adle_root_bulk_review_v2(jsonb,text,text,uuid,uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
