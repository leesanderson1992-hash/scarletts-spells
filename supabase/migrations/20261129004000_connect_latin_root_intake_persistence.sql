-- Complete the Latin route through the same immutable release guard used by
-- the other specialist routes. Existing candidate provenance stays pinned.
do $migration$
declare definition text; signature text; old_list text :=
  '''weak_vowel_word_lab'',''homophone_word_lab'',''ing_endings_word_lab'',''comparative_superlative_word_lab''';
 new_list text := old_list||',''latin_root_word_lab'''; branch text;
begin
 signature := 'public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)';
 select pg_get_functiondef(to_regprocedure(signature)) into definition;
 if definition is null or position('when ''ing_endings_word_lab'' then array[' in definition)=0
   or position('member_type:=case p_route_id' in definition)=0 then raise exception 'SPECIALIST_INTAKE_GUARD_PREDECESSOR_CHANGED'; end if;
 definition:=replace(definition,
   '''weak_vowel_word_lab'',''homophone_word_lab'','||E'\n      '||'''ing_endings_word_lab'',''comparative_superlative_word_lab''',
   new_list);
 definition:=replace(definition,
   'when ''ing_endings_word_lab'' then array[''ing_word_members'',''teaching_content'',''teaching_dictionary_closure'']',
   'when ''latin_root_word_lab'' then array[''family_membership'',''teaching_content'',''teaching_dictionary_closure'']'||E'\n    '||
   'when ''ing_endings_word_lab'' then array[''ing_word_members'',''teaching_content'',''teaching_dictionary_closure'']');
 definition:=replace(definition,
   'public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection)=d.semantic_fingerprint',
   '(case when p_route_id=''latin_root_word_lab'' then public.adle_weak_vowel_json_sha256_v1(a.semantic_projection) else public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection) end)=d.semantic_fingerprint');
 branch:=$branch$if p_route_id='latin_root_word_lab' then
    if p_skill<>'D4_MOR_ROOTS_COMMON_LATIN_ROOTS' then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='teaching_dictionary_closure';
    if member_projection->>'routeId' is distinct from 'latin_root_word_lab'
      or member_projection->>'schemaVersion' is distinct from '1'
      or member_projection->>'dictionaryFingerprint' is distinct from public.adle_weak_vowel_json_sha256_v1(member_projection->'dictionary')
      or exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,families}') f
        where f->>'origin' not in('Latin','Latin-derived') or f->>'reviewStatus'<>'approved')
      or not exists(select 1 from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='family_membership'
          and a.semantic_projection->'families'=member_projection#>'{dictionary,families}')
      then return false; end if;
    if member_projection->>'selectionMode'='reviewed_subset' then
      if member_projection->>'reviewEnvironment' is distinct from r.environment_key
        or not public.adle_latin_root_reviewed_subset_current_v1(member_projection) then return false; end if;
    elsif member_projection->'dictionary' is distinct from public.adle_latin_root_dictionary_v1(
      array(select f->>'familyKey' from jsonb_array_elements(member_projection#>'{dictionary,families}') f)) then return false;
    end if;
    return exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,words}') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'spelling'=w.display_word
        and v->>'partOfSpeech'<>'root');
  end if;

  member_type:=case p_route_id$branch$;
 definition:=replace(definition,'member_type:=case p_route_id',branch);
 if position('if p_route_id not in ('||new_list||')' in definition)=0
   or position('member_projection->>''dictionaryFingerprint''' in definition)=0
   then raise exception 'LATIN_INTAKE_GUARD_PATCH_NOT_EXACT'; end if;
 execute definition;

 signature := 'public.adle_persist_canonical_intake_r8b_delegate(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text)';
 select pg_get_functiondef(to_regprocedure(signature)) into definition;
 if definition is null or position('v_is_release_specialist boolean := p_route_id in ('||old_list||');' in definition)=0
   then raise exception 'SPECIALIST_INTAKE_DELEGATE_PREDECESSOR_CHANGED'; end if;
 definition:=replace(definition,old_list,new_list);
 execute definition;

 select pg_get_constraintdef(oid) into definition from pg_constraint
   where conrelid='public.adle_canonical_intake_candidates'::regclass
     and conname='adle_canonical_intake_candidates_release_authority_check';
 if definition is null or position('''comparative_superlative_word_lab''::text' in definition)=0
   then raise exception 'SPECIALIST_INTAKE_CONSTRAINT_PREDECESSOR_CHANGED'; end if;
 definition:=replace(definition,'''comparative_superlative_word_lab''::text',
   '''comparative_superlative_word_lab''::text, ''latin_root_word_lab''::text');
 alter table public.adle_canonical_intake_candidates drop constraint adle_canonical_intake_candidates_release_authority_check;
 execute 'alter table public.adle_canonical_intake_candidates add constraint adle_canonical_intake_candidates_release_authority_check '||definition;
end $migration$;
