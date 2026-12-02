begin;
-- Keep the existing engine/RPC identities so immutable Latin lessons still replay.
-- Greek has its own micro-skill, origin policy, release head and dictionary closure.
create function public.adle_root_origin_matches_v1(origin text,skill text) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select coalesce(case skill when 'D4_MOR_ROOTS_COMMON_LATIN_ROOTS' then origin in('Latin','Latin-derived')
  when 'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' then origin in('Greek','Greek-derived') else false end,false)
$$;
create function public.adle_root_projection_language_valid_v1(p jsonb) returns boolean
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if p->>'microSkillKey' is null or p->>'microSkillKey' not in('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS')
  or jsonb_typeof(p#>'{dictionary,families}') is distinct from 'array' then return false;end if;
 return not exists(select 1 from jsonb_array_elements(p#>'{dictionary,families}') f
  where not public.adle_root_origin_matches_v1(f->>'origin',p->>'microSkillKey')
   or not exists(select 1 from public.teaching_dictionary_root_skill_families s
     where s.family_key=f->>'familyKey' and s.revision=(f->>'revision')::integer and s.micro_skill_key=p->>'microSkillKey'));
exception when others then return false;
end $$;
revoke all on function public.adle_root_origin_matches_v1(text,text),public.adle_root_projection_language_valid_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_root_origin_matches_v1(text,text),public.adle_root_projection_language_valid_v1(jsonb) to service_role;

-- Every replacement must match its predecessor. A drifted database rolls back.
create function pg_temp.patch_root_function(signature text,old_text text,new_text text) returns void
language plpgsql as $$ declare original text;begin
 select pg_get_functiondef(to_regprocedure(signature)) into original;
 if original is null or position(old_text in original)=0 then raise exception 'ROOT_WORKFLOW_PREDECESSOR_CHANGED: %',signature;end if;
 execute replace(original,old_text,new_text);
end $$;

select pg_temp.patch_root_function('public.adle_latin_root_dictionary_v1(text[])',
 's.micro_skill_key=''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 's.micro_skill_key in(''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',''D4_MOR_ROOTS_COMMON_GREEK_ROOTS'')');
select pg_temp.patch_root_function('public.adle_latin_root_reviewed_subset_current_v1(jsonb)',
 'if p->>''selectionMode''',
 'if not public.adle_root_projection_language_valid_v1(p) or p->>''selectionMode''');
select pg_temp.patch_root_function('public.adle_latin_root_reviewed_subset_current_v1(jsonb)',
 'micro_skill_key=''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''','micro_skill_key=p->>''microSkillKey''');

select pg_temp.patch_root_function('public.publish_adle_latin_root_package_v1(jsonb,text,text)',
 'declare m jsonb:=p_package->''manifest'';',
 'declare skill text:=p_package#>>''{manifest,microSkills,0,microSkillKey}''; m jsonb:=p_package->''manifest'';');
select pg_temp.patch_root_function('public.publish_adle_latin_root_package_v1(jsonb,text,text)',
 'm#>>''{microSkills,0,microSkillKey}'' is distinct from ''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 '(skill is null or skill not in(''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',''D4_MOR_ROOTS_COMMON_GREEK_ROOTS''))');
select pg_temp.patch_root_function('public.publish_adle_latin_root_package_v1(jsonb,text,text)',
 'a#>>''{semanticProjection,microSkillKey}'' is distinct from ''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 'a#>>''{semanticProjection,microSkillKey}'' is distinct from skill');
select pg_temp.patch_root_function('public.publish_adle_latin_root_package_v1(jsonb,text,text)',
 'values(rid,''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',','values(rid,skill,');
select pg_temp.patch_root_function('public.publish_adle_latin_root_package_v1(jsonb,text,text)',
 'if a->>''authorityType''=''teaching_dictionary_closure'' then',
 'if a->>''authorityType''=''teaching_dictionary_closure'' then
   if not public.adle_root_projection_language_valid_v1(a->''semanticProjection'') then raise exception ''ROOT_RELEASE_LANGUAGE_MISMATCH'';end if;');

select pg_temp.patch_root_function('public.adle_latin_root_snapshot_valid_v3(jsonb)',
 'l->>''microSkillKey'' is distinct from ''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 '(l->>''microSkillKey'' is null or l->>''microSkillKey'' not in(''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',''D4_MOR_ROOTS_COMMON_GREEK_ROOTS''))');
select pg_temp.patch_root_function('public.adle_latin_root_snapshot_valid_v3(jsonb)',
 'family->>''origin'' not in(''Latin'',''Latin-derived'')',
 'not public.adle_root_origin_matches_v1(family->>''origin'',l->>''microSkillKey'')');
select pg_temp.patch_root_function('public.assert_adle_latin_root_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid)',
 'r.micro_skill_key<>''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 'r.micro_skill_key is distinct from p_snapshot#>>''{taxonomy,microSkillKey}''');
select pg_temp.patch_root_function('public.assert_adle_latin_root_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid)',
 'closure:=closure_projection->''dictionary'';',
 'if closure_projection->>''microSkillKey'' is distinct from r.micro_skill_key or not public.adle_root_projection_language_valid_v1(closure_projection) then raise exception ''ROOT_ASSIGNMENT_LANGUAGE_MISMATCH'';end if; closure:=closure_projection->''dictionary'';');

select pg_temp.patch_root_function('public.publish_adle_latin_root_bulk_review_v1(jsonb,text,text,uuid,uuid)',
 'declare current_revision',
 'declare skill text:=p_package#>>''{manifest,microSkills,0,microSkillKey}''; current_revision');
select pg_temp.patch_root_function('public.publish_adle_latin_root_bulk_review_v1(jsonb,text,text,uuid,uuid)',
 '''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''','skill');
select pg_temp.patch_root_function('public.publish_adle_latin_root_bulk_review_v1(jsonb,text,text,uuid,uuid)',
 'if closure->>''reviewEnvironment''',
 'if closure->>''microSkillKey'' is distinct from skill or closure->>''reviewEnvironment''');

select pg_temp.patch_root_function('public.complete_adle_latin_root_lesson_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)',
 '''How did finding the Latin root help you understand or spell a word?''',
 '(case p_micro_skill_key when ''D4_MOR_ROOTS_COMMON_GREEK_ROOTS'' then ''How did finding the Greek root help you understand or spell a word?'' else ''How did finding the Latin root help you understand or spell a word?'' end)');
select pg_temp.patch_root_function('public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)',
 'p_skill<>''D4_MOR_ROOTS_COMMON_LATIN_ROOTS''',
 '(p_skill is null or p_skill not in(''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',''D4_MOR_ROOTS_COMMON_GREEK_ROOTS''))');
select pg_temp.patch_root_function('public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)',
 'f->>''origin'' not in(''Latin'',''Latin-derived'')',
 'not public.adle_root_origin_matches_v1(f->>''origin'',p_skill)');
select pg_temp.patch_root_function('public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)',
 'if member_projection->>''routeId'' is distinct from ''latin_root_word_lab''',
 'if member_projection->>''microSkillKey'' is distinct from p_skill or not public.adle_root_projection_language_valid_v1(member_projection) or member_projection->>''routeId'' is distinct from ''latin_root_word_lab''');
notify pgrst,'reload schema';
commit;
