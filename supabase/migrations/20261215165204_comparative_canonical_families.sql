begin;
-- Keep the package, lexical review, canonical identity and closure guards. Only
-- replace the historical fixed pool size with a bounded variable family pool.
do $$
declare original text; revised text;
begin
  select pg_get_functiondef('public.publish_adle_comparative_package_v1(jsonb,text,text)'::regprocedure) into original;
  revised:=replace(original, 'jsonb_array_length(a#>''{semanticProjection,families}'')<>6', 'jsonb_array_length(a#>''{semanticProjection,families}'') not between 2 and 200');
  revised:=replace(revised, '(select count(distinct value->>''familyKey'') from jsonb_array_elements(a#>''{semanticProjection,families}''))<>6', '(select count(distinct value->>''familyKey'') from jsonb_array_elements(a#>''{semanticProjection,families}''))<>jsonb_array_length(a#>''{semanticProjection,families}'')');
  revised:=replace(revised, 'w)<>18', 'w)<>3*jsonb_array_length(a#>''{semanticProjection,families}'')');
  if original=revised or position('comparative six-family pool required' in revised)=0 or position('w)<>18' in revised)>0 then raise exception 'COMPARATIVE_POOL_MIGRATION_SOURCE_CHANGED'; end if;
  execute revised;
end $$;

create or replace function public.adle_comparative_snapshot_valid_v3(p jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=p#>'{payload,resolvedLesson}'; n integer; expected_count integer; a jsonb; single_target boolean;
begin
  if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(l) is distinct from 'object'
    or not (p ?& array['snapshotSchemaVersion','compilerVersion','validatorVersion','canonicalContractRegistryVersion','route','recipe','payload','runtime','assignment','taxonomy','words','activities','segments','contentVersions','provenance'])
    or not (l ?& array['schemaVersion','routeKey','microSkillKey','assignmentKey','authority','families','words','queuedTargets','sentenceTasks','cleaverTasks','dictationTasks','teaching','reflectionPrompt']) then return false; end if;
  n:=jsonb_array_length(l->'queuedTargets');
  single_target:=coalesce(l->>'practiceFamilyPolicy' in ('single_queued_target_reviewed_family_v1','one_queued_family_reviewed_practice_v1')
    and l->>'taskSequenceVersion'='2',false);
  if l ? 'practiceFamilyPolicy' and (not single_target or n not between 1 and 2 or (l->>'practiceFamilyPolicy'='single_queued_target_reviewed_family_v1' and n<>1)) then return false; end if;
  if l->>'taskSequenceVersion'='2' then
    expected_count:=22;
    if jsonb_array_length(l->'sentenceTasks')<>4 or jsonb_array_length(l->'cleaverTasks')<>4 then return false; end if;
  elsif not (l ? 'taskSequenceVersion') then
    expected_count:=20+n;
    if jsonb_array_length(l->'sentenceTasks')<>6 or jsonb_array_length(l->'cleaverTasks')<>n then return false; end if;
  else return false; end if;
  if p->>'snapshotSchemaVersion'<>'3' or p#>>'{route,routeId}'<>'comparative_superlative_word_lab' or p#>>'{route,routeVersion}'<>'v1'
    or p#>>'{payload,kind}'<>'comparative_superlative_lesson_v1' or p#>>'{payload,version}'<>'1' or p#>>'{runtime,adapterKey}'<>'comparative_superlative_v1'
    or l->>'authority'<>'reviewed_content' or l->>'routeKey'<>'comparative_superlative_word_lab:v1'
    or (n not between 2 and 4 and not (single_target and n=1)) or (p#>>'{assignment,itemCount}')::integer<>expected_count
    or jsonb_array_length(l->'families')<>2 or l#>>'{families,0,familyKey}'=l#>>'{families,1,familyKey}'
    or exists(select 1 from jsonb_array_elements(l->'families') f where not public.adle_degree_family_valid_v1(f.value) or f.value->>'microSkillKey'<>l->>'microSkillKey')
    or jsonb_array_length(l->'words')<>6 or jsonb_array_length(l->'dictationTasks')<>2
    or jsonb_array_length(p->'contentVersions')<>7
    or public.adle_generic_snapshot_json_sha256_v1(p#-'{provenance,sourceFingerprint}')<>p#>>'{provenance,sourceFingerprint}' then return false; end if;
  for a in select value from jsonb_array_elements(p->'activities') loop
    if concat(a#>>'{canonical,concept}','.',a#>>'{canonical,mode}','@',a#>>'{canonical,contractVersion}') not in ('INTRODUCTION.teaching_page@1','WORD_ASSEMBLY.sentence_suffix@1','MEANING_SORT.meaning@1','CLEAVER.transform_target@1','COVER_CHECK.whole_word@1','DICTATION.paired_word_gaps@1','LESSON_REFLECTION.standard_lesson_reflection@1') then return false; end if;
  end loop;
  return (select count(*)=expected_count and count(*)=count(distinct b.value->>'sourceEntityId') from jsonb_array_elements(p->'activities') a,jsonb_array_elements(a.value->'itemBindings') b);
exception when others then return false;
end $$;

commit;
