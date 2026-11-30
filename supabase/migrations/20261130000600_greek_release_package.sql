begin;
create function public.adle_greek_release_package_v1(release_key text,approval_refs jsonb,c jsonb) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare common jsonb:=jsonb_build_object('schemaVersion',1,'microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS','routeId','greek_root_word_lab');
 projections jsonb; entry jsonb; projection jsonb; authority jsonb; authorities jsonb:='[]'; dependencies jsonb:='[]'; manifest jsonb; body jsonb;
begin
 if nullif(btrim(release_key),'') is null or jsonb_typeof(approval_refs) is distinct from 'array' or jsonb_array_length(approval_refs)<1
  or exists(select 1 from jsonb_array_elements(approval_refs) v where jsonb_typeof(v)<>'string' or nullif(btrim(v#>>'{}'),'') is null)
  or (select count(distinct value) from jsonb_array_elements(approval_refs))<>jsonb_array_length(approval_refs)
  or not public.adle_greek_exact_keys_v1(c,array['sourceClass','families','words','roster','dictionaryFingerprint']) or c->>'sourceClass' is distinct from 'canonical_reviewed'
  or c->>'dictionaryFingerprint' is distinct from public.adle_weak_vowel_json_sha256_v1(c-'dictionaryFingerprint')
  or not public.adle_greek_dictionary_facts_valid_v1(jsonb_build_object('families',c->'families','words',c->'words','roster',c->'roster')) then raise exception 'GREEK_RELEASE_INPUT_INVALID';end if;
 projections:=jsonb_build_array(
  jsonb_build_object('type','family_membership','projection',common||jsonb_build_object('families',c->'families','roster',c->'roster')),
  jsonb_build_object('type','teaching_content','projection',common||jsonb_build_object('teaching',public.adle_greek_teaching_v1(jsonb_build_object('families',c->'families','words',c->'words','roster',c->'roster')))),
  jsonb_build_object('type','teaching_dictionary_closure','projection',common||jsonb_build_object('dictionary',c,'dictionaryFingerprint',c->'dictionaryFingerprint','selectionMode','explicit_fixed_five')));
 for entry in select value from jsonb_array_elements(projections) loop
  projection:=entry->'projection';authority:=jsonb_build_object('authorityKey',release_key||':D4_MOR_ROOTS_COMMON_GREEK_ROOTS:'||(entry->>'type'),'authorityType',entry->'type','schemaVersion',1,'semanticProjection',projection,'semanticFingerprint',public.adle_weak_vowel_json_sha256_v1(projection));
  authorities:=authorities||jsonb_build_array(authority);
  dependencies:=dependencies||jsonb_build_array(jsonb_build_object('authorityKey',authority->'authorityKey','authorityType',authority->'authorityType','authoritySchemaVersion',1,'semanticFingerprint',authority->'semanticFingerprint'));
 end loop;
 manifest:=jsonb_build_object('schemaVersion',2,'releaseKey',release_key,'route',jsonb_build_object('routeId','greek_root_word_lab','routeVersion','v1','activationRouteKey','greek_root_word_lab:v1','payloadVersion',1),'approvalRefs',(select jsonb_agg(v order by v#>>'{}' collate "C") from jsonb_array_elements(approval_refs) v),'microSkills',jsonb_build_array(jsonb_build_object('microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS','dependencies',dependencies)));
 body:=jsonb_build_object('schemaVersion',1,'activation','inactive','manifest',manifest,'authorities',authorities);
 return body||jsonb_build_object('packageSha256',public.adle_weak_vowel_json_sha256_v1(body));
end $$;
revoke all on function public.adle_greek_release_package_v1(text,jsonb,jsonb) from public;
commit;
