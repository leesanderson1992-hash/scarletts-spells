-- Capability only. No word, approval, assignment or activation writes.
begin;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.adle_degree_family_valid_v1(jsonb)'::regprocedure) into original;
  revised:=original;
  if position('when ''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'' then ''double_final_consonant'' end;' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'when ''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'' then ''double_final_consonant'' end;','when ''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'' then ''double_final_consonant'' when ''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'' then ''irregular'' end;');
  if position('or f#>''{lexicalVerification,adjective}'' is distinct from ''true''::jsonb' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'or f#>''{lexicalVerification,adjective}'' is distinct from ''true''::jsonb','or (expected_rule<>''irregular'' and f#>''{lexicalVerification,adjective}'' is distinct from ''true''::jsonb)');
  if position('or f#>''{lexicalVerification,acceptsErEst}'' is distinct from ''true''::jsonb' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'or f#>''{lexicalVerification,acceptsErEst}'' is distinct from ''true''::jsonb','or f#>''{lexicalVerification,acceptsErEst}'' is distinct from to_jsonb(expected_rule<>''irregular'')');
  if position('case i when 0 then b when 1 then stem||''er'' else stem||''est'' end' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'case i when 0 then b when 1 then stem||''er'' else stem||''est'' end','case when expected_rule=''irregular'' then (case b when ''good'' then array[''good'',''better'',''best''] when ''bad'' then array[''bad'',''worse'',''worst''] when ''many'' then array[''many'',''more'',''most''] when ''far'' then array[''far'',''farther'',''farthest''] else array[]::text[] end)[i+1] else case i when 0 then b when 1 then stem||''er'' else stem||''est'' end end');
  if position('t->>''stem'' is distinct from stem' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'t->>''stem'' is distinct from stem','t->>''stem'' is distinct from (case when expected_rule=''irregular'' then w->>''word'' else stem end)');
  if position('case i when 1 then ''er'' else ''est'' end' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'case i when 1 then ''er'' else ''est'' end','case when expected_rule=''irregular'' then '''' when i=1 then ''er'' else ''est'' end');
  if position('  return true;' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'  return true;','  if expected_rule=''irregular'' then
    if b not in (''good'',''bad'',''many'',''far'') or f->>''familyKey'' is distinct from ''comparison:en-GB:irregular:''||b
      or f#>>''{provenance,contentVersion}'' is distinct from ''canonical_comparison_v2''
      or exists(select 1 from jsonb_array_elements(f->''words'') checked(value) where jsonb_typeof(checked.value->''facts'') is distinct from ''object''
        or nullif(checked.value#>>''{facts,senseId}'','''') is null or nullif(checked.value#>>''{facts,meaning}'','''') is null
        or nullif(checked.value#>>''{facts,pronunciation,ipa}'','''') is null or nullif(checked.value#>>''{facts,pronunciation,stressPattern}'','''') is null
        or jsonb_typeof(checked.value#>''{facts,parts}'') is distinct from ''array'') then return false; end if;
    if b=''many'' then
      if jsonb_typeof(f->''supportingWords'') is distinct from ''array'' or jsonb_array_length(f->''supportingWords'')<>1
        or f#>>''{supportingWords,0,word}'' is distinct from ''much''
        or coalesce(f#>>''{supportingWords,0,canonicalWordId}'','''')!~''^[0-9a-fA-F-]{36}$''
        or jsonb_typeof(f#>''{supportingWords,0,facts}'') is distinct from ''object''
        or nullif(f#>>''{supportingWords,0,facts,meaning}'','''') is null then return false; end if;
    elsif b=''far'' then
      if jsonb_array_length(coalesce(f->''supportingWords'',''[]''::jsonb))<>2 or f#>>''{supportingWords,0,word}'' is distinct from ''further'' or f#>>''{supportingWords,1,word}'' is distinct from ''furthest'' or exists(select 1 from jsonb_array_elements(f->''supportingWords'') checked(value) where jsonb_typeof(checked.value->''facts'') is distinct from ''object'') then return false; end if;
    elsif jsonb_array_length(coalesce(f->''supportingWords'',''[]''::jsonb))<>0 then return false; end if;
  end if;
  return true;');
  execute revised;
end $migration$;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.publish_adle_comparative_package_v1(jsonb,text,text)'::regprocedure) into original;
  revised:=original;
  if position('jsonb_array_length(m->''microSkills'')<>4' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'jsonb_array_length(m->''microSkills'')<>4','(jsonb_array_length(m->''microSkills'') not in (1,4,5) or (jsonb_array_length(m->''microSkills'')=4 and exists(select 1 from jsonb_array_elements(m->''microSkills'') member where member->>''microSkillKey''=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'')) or (jsonb_array_length(m->''microSkills'')=1 and m#>>''{microSkills,0,microSkillKey}''<>''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS''))');
  if position('from jsonb_array_elements(m->''microSkills''))<>4' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'from jsonb_array_elements(m->''microSkills''))<>4','from jsonb_array_elements(m->''microSkills''))<>jsonb_array_length(m->''microSkills'')');
  if position('jsonb_array_length(p_package->''authorities'')<>12' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'jsonb_array_length(p_package->''authorities'')<>12','jsonb_array_length(p_package->''authorities'')<>3*jsonb_array_length(m->''microSkills'')');
  if position('from jsonb_array_elements(p_package->''authorities''))<>12' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'from jsonb_array_elements(p_package->''authorities''))<>12','from jsonb_array_elements(p_package->''authorities''))<>3*jsonb_array_length(m->''microSkills'')');
  if position('''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'')' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'')','''D4_INF_COMPARATIVE_SUPERLATIVE_DOUBLE_FINAL_CONSONANT'',''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'')');
  if position('  sha:=public.adle_canonical_json_sha256_v1(m);' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'  sha:=public.adle_canonical_json_sha256_v1(m);','  for a in select value from jsonb_array_elements(p_package->''authorities'') where value->>''authorityType''=''adjective_degree_families''
    and value#>>''{semanticProjection,microSkillKey}''=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'' loop
    select value->''semanticProjection'' into strict d from jsonb_array_elements(p_package->''authorities'') where value->>''authorityType''=''teaching_dictionary_closure'' and value#>>''{semanticProjection,microSkillKey}''=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'';
    if d->''supportingWords'' is distinct from (select coalesce(jsonb_agg(w.value order by f.ordinality,w.ordinality),''[]''::jsonb)
      from jsonb_array_elements(a#>''{semanticProjection,families}'') with ordinality f,
      jsonb_array_elements(coalesce(f.value->''supportingWords'',''[]''::jsonb)) with ordinality w) then raise exception ''comparative supporting closure mismatch''; end if;
    for w in select w.value from jsonb_array_elements(a#>''{semanticProjection,families}'') f,
      jsonb_array_elements(coalesce(f.value->''supportingWords'',''[]''::jsonb)) w loop
      if not exists(select 1 from public.canonical_teaching_dictionary_words where id=(w->>''canonicalWordId'')::uuid and display_word=w->>''word'' and dialect_code=''en-GB'' and row_status=''active'' and review_status=''approved_for_first_exposure'') then raise exception ''comparative support identity unavailable''; end if;
    end loop;
  end loop;
  sha:=public.adle_canonical_json_sha256_v1(m);');
  execute revised;
end $migration$;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.teaching_dictionary_package_required_member_ids(jsonb,text)'::regprocedure) into original;
  revised:=original;
  if position('jsonb_array_elements(f->''words'') w)' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'jsonb_array_elements(f->''words'') w)','jsonb_array_elements((f->''words'')||coalesce(f->''supportingWords'',''[]''::jsonb)) w)');
  execute revised;
end $migration$;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.adle_comparative_snapshot_valid_v3(jsonb)'::regprocedure) into original;
  revised:=original;
  if position('''WORD_ASSEMBLY.sentence_suffix@1''' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'''WORD_ASSEMBLY.sentence_suffix@1''','''WORD_ASSEMBLY.sentence_suffix@1'',''WORD_ASSEMBLY.sentence_whole_word@1'',''MEANING_MATCH.comparison_relationship@1''');
  execute revised;
end $migration$;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_governed_package_v1(text,text,uuid[],jsonb,text,uuid,text,text,uuid,jsonb)'::regprocedure) into original;
  revised:=original;
  if position('or p_expected_revision is null' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'or p_expected_revision is null','or (p_expected_revision is null and not (p_route_id=''comparative_superlative_word_lab'' and p_micro_skill_key=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS''))');
  if position('  select * into h from public.adle_route_activation_heads' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'  select * into h from public.adle_route_activation_heads','  perform pg_advisory_xact_lock(hashtextextended(p_environment||'':''||p_route_id||'':''||p_micro_skill_key,0));
  select * into h from public.adle_route_activation_heads');
  if position('if r.id is null or r.activation_status<>''enabled'' then' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'if r.id is null or r.activation_status<>''enabled'' then','if (r.id is null and not (p_route_id=''comparative_superlative_word_lab'' and p_micro_skill_key=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'' and p_expected_revision is null)) or (r.id is not null and r.activation_status<>''enabled'' and not (p_route_id=''comparative_superlative_word_lab'' and p_micro_skill_key=''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'' and r.activation_status=''paused'')) then');
  if position('  v_revision:=public.set_adle_route_activation_revision_v2' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'  v_revision:=public.set_adle_route_activation_revision_v2','  if r.id is null then
    v_revision:=public.set_adle_route_activation_revision_v2(v_sha,p_micro_skill_key,p_environment,''paused'',''allow_existing'',
      jsonb_build_object(''schemaVersion'',1,''scope'',jsonb_build_object(''kind'',''all_eligible''),''emergencyDisableAvailable'',true),
      null,p_actor::text,''Initial irregular comparison package; unavailable before reviewed launch'');
    select * into strict r from public.adle_route_activation_revisions where id=v_revision;
  end if;
  v_revision:=public.set_adle_route_activation_revision_v2');
  execute revised;
end $migration$;

do $migration$
declare original text; revised text;
begin
  select pg_get_functiondef('public.rollback_teaching_dictionary_launch_v2(uuid,uuid,text)'::regprocedure) into original;
  revised:=original;
  if position('l.environment_key,''enabled'',''allow_existing''' in revised)=0 then raise exception 'IRREGULAR_MIGRATION_SOURCE_CHANGED'; end if;
  revised:=replace(revised,'l.environment_key,''enabled'',''allow_existing''','l.environment_key,(select activation_status from public.adle_route_activation_revisions where id=l.previous_activation_revision_id),''allow_existing''');
  execute revised;
end $migration$;

notify pgrst, 'reload schema';
commit;
