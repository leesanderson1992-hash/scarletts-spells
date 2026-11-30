-- Draft private compiler/validator. The publisher/save boundary must obtain
-- teaching + release + assignment from verified server-owned authority rows.
-- Never expose caller-controlled authority parameters through an RPC.
begin;
create function public.adle_greek_compile_snapshot_v3(l jsonb,a jsonb,r jsonb,t jsonb,allow_synthetic boolean default false) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare w jsonb; lin jsonb; d jsonb; item jsonb; words jsonb:='[]'; items jsonb:='[]'; activities jsonb:='[]'; authorities jsonb; core jsonb;
 ids jsonb; declarations jsonb:='[
 ["oracle","Oracle","lesson_intro","INTRODUCTION","teaching_page","MICRO_READ_ONLY_INTRO"],
 ["tree","Olive Tree","guided_practice","WORD_BUILD","root_family_tree","MOR_BUILD_WORD"],
 ["javelin","Javelin","guided_practice","CLEAVER","root_isolation","MOR_STRIP_BUILD"],
 ["discus","Discus","guided_practice","MEANING_MATCH","component_to_whole","MOR_MEANING_MATCH"],
 ["forge","Forge","guided_practice","WORD_BUILD","forge","MOR_BUILD_WORD"],
 ["archery","Archery","guided_practice","GUIDED_PROMPT","untimed_spelling_recognition","MOR_SPELLING_RECOGNITION"],
 ["cover","Trial recall","lesson_production","COVER_CHECK","whole_word","CONTROLLED_SPELLING"],
 ["dictation","Trial dictation","lesson_dictation","DICTATION","whole_sentence","DICTATION_NO_IMAGE"],
 ["reflection","Reflection","lesson_reflection","LESSON_REFLECTION","standard_lesson_reflection",null]]';
 i integer; j integer; activity_index integer:=0; item_position integer:=0; teaching_sha text;
begin
 if not public.adle_greek_lesson_valid_v1(l,allow_synthetic)
  or not public.adle_greek_exact_keys_v1(a,array['childId','parentUserId','date']) or not public.adle_greek_uuid_v1(a->>'childId') or not public.adle_greek_uuid_v1(a->>'parentUserId') or a->>'childId'<>l->>'childId'
  or not public.adle_greek_strings_v1(a,array['date']) or a->>'date'!~'^\d{4}-\d{2}-\d{2}$' or to_char((a->>'date')::date,'YYYY-MM-DD')<>a->>'date'
  or not public.adle_greek_exact_keys_v1(r,array['activationRevisionId','releaseManifestId','releaseKey','releaseManifestSha256','dependencyFingerprint'])
  or not public.adle_greek_uuid_v1(r->>'activationRevisionId') or not public.adle_greek_uuid_v1(r->>'releaseManifestId')
  or not public.adle_greek_strings_v1(r,array['releaseKey','releaseManifestSha256','dependencyFingerprint']) or r->>'releaseManifestSha256'!~'^[a-f0-9]{64}$' or r->>'dependencyFingerprint'!~'^[a-f0-9]{64}$'
  or t is distinct from public.adle_greek_teaching_v1(jsonb_build_object('families',l#>'{facts,families}','words',l#>'{facts,words}','roster',l->'roster')) then raise exception 'GREEK_SNAPSHOT_INPUT_INVALID';end if;
 teaching_sha:=public.adle_weak_vowel_json_sha256_v1(t);
 for i in 0..4 loop
  w:=l#>array['facts','words',i::text];lin:=l#>array['lineage',i::text];
  words:=words||jsonb_build_array(jsonb_build_object('wordSnapshotId',w->'canonicalWordId','order',i+1,'canonicalWordId',w->'canonicalWordId','displayWord',w->'spelling','learningItemId',lin->'learningItemId','lineageKind',case when lin->'learningItemId'='null'::jsonb then 'transfer' else 'authentic_target' end));
 end loop;
 select jsonb_agg(value->'canonicalWordId' order by ord) into ids from jsonb_array_elements(words) with ordinality q(value,ord);
 for d in select value from jsonb_array_elements(declarations) loop
  activity_index:=activity_index+1;
  if d->>0<>'reflection' then
   for j in 0..(case when d->>0='oracle' then 0 else 4 end) loop
    w:=case when d->>0='oracle' then null else l#>array['facts','words',j::text] end;
    lin:=case when d->>0='oracle' then null else l#>array['lineage',j::text] end;
    item_position:=item_position+1;
    item:=jsonb_build_object('childId',a->'childId','parentUserId',a->'parentUserId','domainModule','spelling','itemType','adle_'||(d->>2),'sourceType','adle_composer','sourceEntityId','adle:'||(a->>'childId')||':'||(a->>'date')||':greek:'||item_position,'templateKey',d->5,'targetWord',w->'spelling','position',item_position,'status','ready',
     'promptData',jsonb_build_object('greekRootActivityId',d->0,'canonical',jsonb_build_object('concept',d->5,'contractVersion',1)),
     'metadata',jsonb_build_object('planDate',a->'date','sectionKey',d->2,'provenance',case when w is null then 'lesson_intro' when lin->'learningItemId'='null'::jsonb then 'generated_dictionary_practice' else 'authentic_target' end,'microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS','canonicalWordId',w->'canonicalWordId','expectedEvidenceKind',case when d->>2 in ('lesson_production','lesson_dictation') then 'controlled_word' else null end,'adleLearningItemRef',lin->'learningItemId','composerPolicyVersion','greek_root_five_v1','schedulePolicyVersion','review_policy_v1_2026-07-04'));
    items:=items||jsonb_build_array(item);
   end loop;
  end if;
  activities:=activities||jsonb_build_array(jsonb_build_object('contractVersion',3,'activityId',d->0,'label',d->1,'order',activity_index,'sectionKey',d->2,'canonical',jsonb_build_object('concept',d->3,'mode',d->4,'contractVersion',1),'payload',jsonb_build_object('teachingFingerprint',teaching_sha,'wordIds',ids),'wordSnapshotIds',ids,'ownership',case when d->>0='reflection' then 'route_owned' else 'assignment_items' end,
   'itemBindings',coalesce((select jsonb_agg(jsonb_build_object('sourceEntityId',v->'sourceEntityId','position',v->'position','inputSource','assignment_items.prompt_data') order by ord) from jsonb_array_elements(items) with ordinality x(v,ord) where v#>>'{promptData,greekRootActivityId}'=d->>0),'[]'::jsonb)));
 end loop;
 authorities:=jsonb_build_array(jsonb_build_object('authorityType','release_manifest','authorityId',r->'releaseManifestId','version','2','sourceHash',r->'releaseManifestSha256'),jsonb_build_object('authorityType','activation_revision','authorityId',r->'activationRevisionId','version','2','sourceHash',public.adle_weak_vowel_json_sha256_v1(r)),jsonb_build_object('authorityType','dependency_set','authorityId',r->'releaseManifestId','version','2','sourceHash',r->'dependencyFingerprint'));
 for w in select value from jsonb_array_elements(l#>'{facts,words}') loop
  authorities:=authorities||jsonb_build_array(jsonb_build_object('authorityType','teaching_content','authorityId',(w->>'canonicalWordId')||':'||(w->>'senseId'),'version','1','sourceHash',w->'sourceFingerprint'));
 end loop;
 core:=jsonb_build_object('snapshotSchemaVersion',3,'compilerVersion','adle_specialist_snapshot_compiler_v3','validatorVersion','adle_specialist_snapshot_validator_v3','canonicalContractRegistryVersion','adle_specialist_canonical_contracts_v1',
  'route',jsonb_build_object('routeId','greek_root_word_lab','routeVersion','v1'),'recipe',jsonb_build_object('recipeKey','greek_root_word_lab','recipeVersion','v1'),
  'payload',jsonb_build_object('kind','greek_root_lesson_v1','version',1,'resolvedLesson',l,'teaching',t),'runtime',jsonb_build_object('adapterKey','greek_root_v1','rendererKey','greek_root_guided','sourceClass',l->'sourceClass'),
  'assignment',a||jsonb_build_object('assignmentKey',l->'assignmentKey','generationSource','adle_composer_v1','itemCount',jsonb_array_length(items)),'taxonomy',jsonb_build_object('microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS'),
  'words',words,'activities',activities,'segments',jsonb_build_array(jsonb_build_object('segmentId','lesson','wordSnapshotIds',ids,'activityIds',(select jsonb_agg(v->'activityId' order by ord) from jsonb_array_elements(activities) with ordinality q(v,ord)))),
  'contentVersions',authorities,'release',r,'provenance',jsonb_build_object('sourceKind','compiled_specialist_assignment','fingerprintAlgorithm','sha256','fingerprintVersion',1));
 return jsonb_build_object('snapshot',jsonb_set(core,'{provenance,sourceFingerprint}',to_jsonb(public.adle_weak_vowel_json_sha256_v1(core))),'items',items,'lessonRouteMetadata',jsonb_build_object('metadataSchemaVersion',2,'route',core->'route','recipe',core->'recipe','payload',jsonb_build_object('kind','greek_root_lesson_v1','version',1),'curriculumRelease',r));
end $$;
create function public.adle_greek_snapshot_valid_v3(p jsonb, expected_teaching jsonb, expected_release jsonb, expected_assignment jsonb, expected_items jsonb, expected_metadata jsonb, allow_synthetic boolean default false) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare expected jsonb;
begin
 expected:=public.adle_greek_compile_snapshot_v3(p#>'{payload,resolvedLesson}',expected_assignment,expected_release,expected_teaching,allow_synthetic);
 return coalesce(p=expected->'snapshot' and expected_items=expected->'items' and expected_metadata=expected->'lessonRouteMetadata',false);
exception when others then return false;
end $$;
revoke all on function public.adle_greek_compile_snapshot_v3(jsonb,jsonb,jsonb,jsonb,boolean),public.adle_greek_snapshot_valid_v3(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,boolean) from public;
commit;
