begin;
-- Keep the existing parent handoff and immutable release checks. Regular plural -s
-- has a staging-only native published route; it must not fall through to generic intake.
do $migration$
declare definition text; signature text;
  old_list text := '''weak_vowel_word_lab'',''homophone_word_lab'',''ing_endings_word_lab'',''comparative_superlative_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'',''irregular_past_word_lab''';
  branch text;
begin
  signature := 'public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)';
  select pg_get_functiondef(to_regprocedure(signature)) into strict definition;
  if position('if p_route_id not in ('||old_list||')' in definition)=0
    or position('required_types:=case p_route_id' in definition)=0
    or position('plural_s_word_lab' in definition)>0
    then raise exception 'PLURAL_S_INTAKE_GUARD_PREDECESSOR_CHANGED'; end if;
  definition := replace(definition, 'if p_route_id not in ('||old_list||')',
    'if p_route_id not in ('||old_list||',''plural_s_word_lab'')');
  branch := $branch$if p_route_id='plural_s_word_lab' then
    if r.environment_key is distinct from 'staging' or p_skill is distinct from 'D4_INF_PLURALS_S'
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key='D4_INF_PLURALS')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array['plural_s_word_members','teaching_content','teaching_dictionary_closure'];
    if (select count(*) from public.adle_curriculum_release_dependencies d
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill)<>3
      or exists(select 1 from unnest(required_types) expected(kind)
        where (select count(*) from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type=expected.kind and a.authority_type=d.authority_type
            and a.authority_key=d.authority_key and a.schema_version=d.authority_schema_version
            and a.semantic_fingerprint=d.semantic_fingerprint
            and public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection)=d.semantic_fingerprint
            and a.semantic_projection->>'microSkillKey'=p_skill)<>1)
      then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
        and d.authority_type='plural_s_word_members';
    return exists(select 1 from jsonb_array_elements(member_projection->'words') member
      where member->>'canonicalWordId'=p_word_id::text and member->>'word'=w.display_word
        and public.adle_plural_s_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->'words') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type='teaching_dictionary_closure'
            and closure->>'canonicalWordId'=p_word_id::text
            and closure->>'senseId'=member->>'senseId' and closure->'facts'=member->'facts'
            and closure->>'baseCanonicalWordId'=member->>'baseCanonicalWordId'
            and closure->'baseFacts'=member->'baseFacts' and closure->>'baseSenseId'=member->>'baseSenseId'));
  end if;
  required_types:=case p_route_id$branch$;
  execute replace(definition,'required_types:=case p_route_id',branch);

  signature := 'public.adle_persist_canonical_intake_r8b_delegate(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text)';
  select pg_get_functiondef(to_regprocedure(signature)) into strict definition;
  if position('v_is_release_specialist boolean := p_route_id in ('||old_list||');' in definition)=0
    then raise exception 'PLURAL_S_INTAKE_DELEGATE_PREDECESSOR_CHANGED'; end if;
  execute replace(definition,'v_is_release_specialist boolean := p_route_id in ('||old_list||');',
    'v_is_release_specialist boolean := p_route_id in ('||old_list||',''plural_s_word_lab'');');

  select pg_get_constraintdef(oid) into strict definition from pg_constraint
    where conrelid='public.adle_canonical_intake_candidates'::regclass
      and conname='adle_canonical_intake_candidates_release_authority_check';
  if position('''irregular_past_word_lab''::text' in definition)=0
    or position('plural_s_word_lab' in definition)>0
    then raise exception 'PLURAL_S_INTAKE_CONSTRAINT_PREDECESSOR_CHANGED'; end if;
  alter table public.adle_canonical_intake_candidates
    drop constraint adle_canonical_intake_candidates_release_authority_check;
  execute 'alter table public.adle_canonical_intake_candidates add constraint adle_canonical_intake_candidates_release_authority_check '
    ||replace(definition,'''irregular_past_word_lab''::text','''irregular_past_word_lab''::text, ''plural_s_word_lab''::text');
end $migration$;
notify pgrst,'reload schema';
commit;
