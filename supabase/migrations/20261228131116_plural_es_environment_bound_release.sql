-- Owner-approved regular plural -es enablement and installation.
-- Existing common intake demand guards are restored before this atomic commit.
begin;
do $preimage$ declare body text;begin select pg_get_functiondef('public.adle_lesson_snapshot_is_structurally_valid'::regproc) into body;if md5(body) not in ('e2fa20b65717d9c9fbff84f9c9ed100e','2bcb5e82f7b1df468ac04a72e6bd7491','2bcb5e82f7b1df468ac04a72e6bd7491','2bcb5e82f7b1df468ac04a72e6bd7491') then raise exception 'PLURAL_ES_LIVE_PREIMAGE_CHANGED: adle_lesson_snapshot_is_structurally_valid';end if;end $preimage$;
CREATE OR REPLACE FUNCTION public.adle_lesson_snapshot_is_structurally_valid(p_snapshot jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select case p_snapshot->>'snapshotSchemaVersion' when '3' then case p_snapshot#>>'{route,routeId}'
  when 'generic_composer' then public.adle_generic_lesson_snapshot_is_structurally_valid_v3(p_snapshot)
  when 'compound_word_lab' then public.adle_specialist_lesson_snapshot_is_structurally_valid_v3(p_snapshot)
  when 'dynamic_affix_word_lab' then public.adle_dynamic_affix_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when 'dynamic_prefix_word_lab' then public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when 'base_word_lab' then public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when 'comparative_superlative_word_lab' then public.adle_comparative_snapshot_valid_v3(p_snapshot)
  when 'ing_endings_word_lab' then public.adle_ing_snapshot_valid_v3(p_snapshot)
 when 'irregular_past_word_lab' then public.adle_irregular_past_snapshot_valid_v3(p_snapshot)
 when 'plural_s_word_lab' then public.adle_plural_s_snapshot_valid_v3(p_snapshot)
  when 'ed_ending_sounds_word_lab' then public.adle_ed_sounds_snapshot_valid_v3(p_snapshot)
  when 'homophone_word_lab' then public.adle_homophone_snapshot_valid_v3(p_snapshot)
  when 'homophone_contextual_choice' then public.adle_homophone_contextual_snapshot_valid_v3(p_snapshot)
  when 'greek_root_word_lab' then public.adle_greek_snapshot_shape_valid_v3(p_snapshot) when 'latin_root_word_lab' then public.adle_latin_root_snapshot_valid_v3(p_snapshot) when 'weak_vowel_word_lab' then public.adle_weak_vowel_snapshot_valid_v3(p_snapshot)
  else false end else false end $function$
;
do $preimage$ declare body text;begin select pg_get_functiondef('public.adle_persist_canonical_intake_r8b_delegate'::regproc) into body;if md5(body) not in ('dee60a5cfbe9073802c0818cc0c66f0f','2a7fbc71dc155ac841c72d342e662522','2a7fbc71dc155ac841c72d342e662522','2a7fbc71dc155ac841c72d342e662522') then raise exception 'PLURAL_ES_LIVE_PREIMAGE_CHANGED: adle_persist_canonical_intake_r8b_delegate';end if;end $preimage$;
CREATE OR REPLACE FUNCTION public.adle_persist_canonical_intake_r8b_delegate(p_child_id uuid, p_canonical_word_id uuid, p_micro_skill_key text, p_candidate_mapping_id uuid, p_canonical_mapping_id uuid, p_misspelling_normalized text, p_correct_spelling_normalized text, p_source_ref text, p_verified_on date, p_route_id text, p_route_version text, p_route_activation_id uuid DEFAULT NULL::uuid, p_release_manifest_id uuid DEFAULT NULL::uuid, p_release_manifest_sha256 text DEFAULT NULL::text, p_dependency_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(learning_item_id uuid, inserted boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_learning_item_id uuid;
  v_inserted boolean := false;
  v_candidate public.adle_canonical_intake_candidates%rowtype;
  v_existing_candidate public.adle_canonical_intake_candidates%rowtype;
  v_source public.parent_verified_spelling_candidate_mappings%rowtype;
  v_route_id text;
  v_route_version text;
  v_is_affix boolean := p_micro_skill_key like 'D4_MOR_SUFFIXES_%';
  v_is_base_word boolean := public.adle_micro_skill_owns_base_word_lab_v2(p_micro_skill_key);
  v_is_compound_word boolean := public.adle_micro_skill_owns_compound_word_lab_v2(p_micro_skill_key);
  v_is_release_specialist boolean := p_route_id in ('weak_vowel_word_lab','homophone_word_lab','ing_endings_word_lab','comparative_superlative_word_lab','latin_root_word_lab','greek_root_word_lab','irregular_past_word_lab','plural_s_word_lab');
begin
  perform pg_advisory_xact_lock(hashtextextended(
    p_child_id::text || ':' || p_canonical_word_id::text || ':' || p_micro_skill_key, 0
  ));
  select * into v_source from public.parent_verified_spelling_candidate_mappings c
  where c.id = p_candidate_mapping_id and c.child_id = p_child_id
    and c.misspelling_normalized = p_misspelling_normalized
    and c.correct_spelling_normalized = p_correct_spelling_normalized
    and public.adle_effective_pending_intake_skill_v1(c.id,p_micro_skill_key)
    and c.candidate_status = any(array['parent_local_promoted','global_canonical_promoted'])
  for update;
  if not found or num_nonnulls(v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end) <> 1 then
    raise exception 'canonical intake candidate identity is no longer approved';
  end if;

  if v_is_release_specialist then
    if not public.adle_release_specialist_intake_ready_v1(
      p_child_id,p_canonical_word_id,p_micro_skill_key,p_correct_spelling_normalized,
      p_route_id,p_route_version,p_route_activation_id,p_release_manifest_id,
      p_release_manifest_sha256,p_dependency_fingerprint)
      then raise exception 'specialist canonical intake release or word is not current and eligible'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
      where source_candidate_mapping_id=p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is distinct from p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id<>p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256<>p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint<>p_dependency_fingerprint)
      then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id:=p_route_id; v_route_version:=p_route_version;
  elsif v_is_compound_word then
    if p_route_id <> 'compound_word_lab' or p_route_version <> 'v2' then
      raise exception 'Compound Word candidate must request compound_word_lab:v2';
    end if;
    if p_route_activation_id is not null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Compound Word candidate requires exact environment-neutral release authority without activation';
    end if;
    if not public.adle_compound_word_release_is_intake_ready_v2(
      p_release_manifest_id, p_release_manifest_sha256, p_dependency_fingerprint,
      p_micro_skill_key, p_canonical_word_id, p_correct_spelling_normalized
    ) then raise exception 'Compound Word candidate is outside its exact published release authority'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is not null
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'compound_word_lab'; v_route_version := 'v2';
  elsif v_is_base_word then
    if p_route_id <> 'base_word_lab' or p_route_version <> 'v2' then
      raise exception 'Base Word candidate must request base_word_lab:v2';
    end if;
    if p_route_activation_id is null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Base Word candidate requires exact release and activation-revision authority';
    end if;
    perform 1
    from public.adle_route_activation_heads head
    join public.adle_route_activation_revisions revision on revision.id = head.current_revision_id
    join public.adle_curriculum_release_manifests release on release.id = revision.release_manifest_id
    join public.micro_skill_catalog skill on skill.micro_skill_key = revision.micro_skill_key
    where revision.id = p_route_activation_id
      and release.id = p_release_manifest_id
      and revision.activation_status = 'enabled'
      and revision.route_id = 'base_word_lab' and revision.route_version = 'v2'
      and revision.activation_route_key = 'base_word_family_v1'
      and revision.micro_skill_key = p_micro_skill_key
      and revision.release_manifest_sha256 = p_release_manifest_sha256
      and revision.dependency_fingerprint = p_dependency_fingerprint
      and release.release_manifest_sha256 = p_release_manifest_sha256
      and release.dependency_fingerprint = p_dependency_fingerprint
      and release.payload_version = 1
      and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
    for share of head, revision, release, skill;
    if not found or not public.adle_route_activation_revision_is_current_v2(
      p_route_activation_id, p_release_manifest_id,
      p_release_manifest_sha256, p_dependency_fingerprint
    ) then raise exception 'Base Word release authority is no longer current for new intake'; end if;
    if not exists (
      select 1
      from public.adle_curriculum_release_dependencies family_dependency
      join public.adle_curriculum_dependency_authorities family_authority
        on family_authority.id = family_dependency.authority_id
      join public.adle_curriculum_release_dependencies closure_dependency
        on closure_dependency.release_manifest_id = family_dependency.release_manifest_id
       and closure_dependency.micro_skill_key = family_dependency.micro_skill_key
       and closure_dependency.authority_type = 'teaching_dictionary_closure'
      join public.adle_teaching_dictionary_closure_words closure_word
        on closure_word.authority_id = closure_dependency.authority_id
       and closure_word.canonical_word_id = p_canonical_word_id
      where family_dependency.release_manifest_id = p_release_manifest_id
        and family_dependency.micro_skill_key = p_micro_skill_key
        and family_dependency.authority_type = 'family_membership'
        and exists (
          select 1
          from jsonb_array_elements(family_authority.semantic_projection->'families') family,
               jsonb_array_elements(family->'members') member
          where (member->>'canonicalWordId')::uuid = p_canonical_word_id
            and (member->>'assignmentEligible')::boolean
            and (
              (family_authority.schema_version = 1
                and family_authority.semantic_projection->>'schemaVersion' = '1'
                and member->>'memberRole' = 'authentic_target')
              or
              (family_authority.schema_version = 2
                and family_authority.semantic_projection->>'schemaVersion' = '2'
                and family_authority.semantic_projection->>'skillClusterKey' = 'D4_MOR_BASE_WORDS'
                and member->>'structuralRole' in ('base','family_member')
                and member->'applicableMicroSkillKeys' ? p_micro_skill_key)
            )
        )
        and exists (
          select 1 from public.adle_curriculum_release_dependencies teaching_dependency
          where teaching_dependency.release_manifest_id = p_release_manifest_id
            and teaching_dependency.micro_skill_key = p_micro_skill_key
            and teaching_dependency.authority_type = 'teaching_content'
        )
    ) and not public.adle_published_base_word_intake_member_ready(p_canonical_word_id,p_micro_skill_key,p_route_activation_id) then raise exception 'Base Word candidate lacks an exact release-bound reviewed family relationship'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id <> p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'base_word_lab'; v_route_version := 'v2';
  else
    if not exists (
      select 1 from public.canonical_teaching_dictionary_words w
      where w.id = p_canonical_word_id and w.normalised_word = p_correct_spelling_normalized
        and w.row_status = 'active' and w.review_status = 'approved_for_first_exposure'
    ) then raise exception 'canonical intake target identity is no longer assignment-approved'; end if;
    if v_is_affix then
      if p_route_id <> 'dynamic_affix_word_lab' or p_route_version <> 'v3' then
        raise exception 'Dynamic Affix candidate must request dynamic_affix_word_lab:v3';
      end if;
      if not exists (
        select 1 from public.canonical_teaching_dictionary_suffix_profiles profile
        join public.canonical_teaching_dictionary_suffix_members member on member.suffix_profile_id = profile.id
        join public.micro_skill_catalog skill on skill.micro_skill_key = profile.micro_skill_key
        where profile.micro_skill_key = p_micro_skill_key and profile.production_enabled
          and profile.row_status = 'active' and profile.review_status = 'approved_for_first_exposure'
          and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
          and member.canonical_word_id = p_canonical_word_id and member.assignment_eligible
          and member.row_status = 'active' and member.review_status = 'approved_for_first_exposure'
      ) then raise exception 'Dynamic Affix candidate is not an exact production-ready profile member'; end if;
      v_route_id := 'dynamic_affix_word_lab'; v_route_version := 'v3';
    elsif p_micro_skill_key like 'D4_MOR_PREFIXES_%' then
      if p_route_id <> 'dynamic_prefix_word_lab' or p_route_version <> 'v2' then
        raise exception 'Dynamic Prefix candidate requested an invalid route';
      end if;
      v_route_id := 'dynamic_prefix_word_lab'; v_route_version := 'v2';
    else
      if p_route_id <> 'adle_word_level' or p_route_version <> 'v1' then
        raise exception 'generic candidate requested an invalid route';
      end if;
      v_route_id := 'adle_word_level'; v_route_version := 'v1';
    end if;
  end if;

  select item.id into v_learning_item_id from public.adle_learning_items item
  where item.child_id = p_child_id and item.canonical_word_id = p_canonical_word_id
    and item.micro_skill_key = p_micro_skill_key and item.row_status = 'active'
  order by item.intake_on desc, item.id limit 1;
  if v_learning_item_id is null then
    insert into public.adle_learning_items (
      child_id, canonical_word_id, micro_skill_key, item_status, source_kind,
      source_ref, source_attempt_text, reteach_priority, ejected_on, intake_on, row_status
    ) values (
      p_child_id, p_canonical_word_id, p_micro_skill_key, 'pending', 'verified_misspelling',
      p_source_ref, p_misspelling_normalized, false, null, p_verified_on, 'active'
    ) returning id into v_learning_item_id;
    v_inserted := true;
  end if;
  insert into public.adle_learning_item_sources (
    learning_item_id,parent_verified_candidate_mapping_id,canonical_mapping_id,
    misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,row_status
  ) values (
    v_learning_item_id,p_candidate_mapping_id,p_canonical_mapping_id,
    p_misspelling_normalized,p_correct_spelling_normalized,p_micro_skill_key,p_source_ref,'active'
  ) on conflict do nothing;

  insert into public.adle_canonical_intake_candidates (
    source_candidate_mapping_id, source_submission_id, source_adle_review_session_id, source_writing_sample_id, child_id,normalized_target_token,
    canonical_word_id,target_identity_status,route_id,route_version,micro_skill_key,
    candidate_state,blockers,readiness_fingerprint,last_evaluated_at,learning_item_id,
    activated_at,resolved_at,route_activation_revision_id,curriculum_release_manifest_id,
    curriculum_release_manifest_sha256,curriculum_dependency_fingerprint
  ) values (
    p_candidate_mapping_id, v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end, p_child_id,lower(btrim(p_correct_spelling_normalized)),
    p_canonical_word_id,'established',v_route_id,v_route_version,p_micro_skill_key,
    'activated','[]'::jsonb,
    encode(extensions.digest(concat_ws(E'\x1f',p_candidate_mapping_id::text,p_canonical_mapping_id::text,
      p_canonical_word_id::text,p_micro_skill_key,v_route_id,v_route_version,
      coalesce(p_route_activation_id::text,''),coalesce(p_release_manifest_sha256,''),
      coalesce(p_dependency_fingerprint,'')),'sha256'),'hex'),
    timezone('utc',now()),v_learning_item_id,timezone('utc',now()),timezone('utc',now()),
    case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_sha256 else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_dependency_fingerprint else null end
  ) on conflict (source_candidate_mapping_id) do update set
    canonical_word_id=excluded.canonical_word_id,target_identity_status='established',
    route_id=excluded.route_id,route_version=excluded.route_version,micro_skill_key=excluded.micro_skill_key,
    candidate_state='activated',blockers='[]'::jsonb,readiness_fingerprint=excluded.readiness_fingerprint,
    last_evaluated_at=excluded.last_evaluated_at,next_retry_at=null,learning_item_id=excluded.learning_item_id,
    activated_at=coalesce(public.adle_canonical_intake_candidates.activated_at,excluded.activated_at),
    resolved_at=excluded.resolved_at,
    route_activation_revision_id=coalesce(public.adle_canonical_intake_candidates.route_activation_revision_id,excluded.route_activation_revision_id),
    curriculum_release_manifest_id=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_id,excluded.curriculum_release_manifest_id),
    curriculum_release_manifest_sha256=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_sha256,excluded.curriculum_release_manifest_sha256),
    curriculum_dependency_fingerprint=coalesce(public.adle_canonical_intake_candidates.curriculum_dependency_fingerprint,excluded.curriculum_dependency_fingerprint),
    lock_version=public.adle_canonical_intake_candidates.lock_version+1,updated_at=timezone('utc',now())
  returning * into v_candidate;

  update public.adle_canonical_intake_candidate_demands set link_status='resolved',
    resolved_at=timezone('utc',now()),updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and link_status='waiting';
  update public.adle_canonical_intake_demands demand set lifecycle_status='activated',
    notification_status='resolved',activated_at=coalesce(demand.activated_at,timezone('utc',now())),
    notification_resolved_at=coalesce(demand.notification_resolved_at,timezone('utc',now())),
    last_reconciled_at=timezone('utc',now()),last_reconciliation_outcome='all_waiting_candidates_activated',
    updated_at=timezone('utc',now())
  where demand.micro_skill_key=p_micro_skill_key
    and demand.lifecycle_status<>'superseded'
    and exists (select 1 from public.adle_canonical_intake_candidate_demands link
      where link.demand_id=demand.id and link.candidate_id=v_candidate.id and link.link_status='resolved')
    and not exists (select 1 from public.adle_canonical_intake_candidate_demands waiting
      where waiting.demand_id=demand.id and waiting.link_status='waiting');
  update public.adle_canonical_intake_reconciliation_queue set job_status='completed',
    completed_at=timezone('utc',now()),lease_owner=null,lease_expires_at=null,updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and job_status in ('pending','leased','retry');
  insert into public.adle_canonical_intake_events (candidate_id,event_type,actor_type,readiness_fingerprint,event_payload)
  values (v_candidate.id,'candidate_activated','reconciler',v_candidate.readiness_fingerprint,
    jsonb_build_object('learningItemId',v_learning_item_id,'inserted',v_inserted,
      'activationRevisionId',case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
      'releaseManifestId',case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end));
  return query select v_learning_item_id,v_inserted;
end;
$function$
;
do $preimage$ declare body text;begin select pg_get_functiondef('public.adle_release_specialist_intake_ready_v1'::regproc) into body;if md5(body) not in ('d6cced8bccc972648582a5cbdb42fe65','470254738053a0411869d70da2e767b2','6a258af8b6260c84c0294aa05884b29b','6a258af8b6260c84c0294aa05884b29b') then raise exception 'PLURAL_ES_LIVE_PREIMAGE_CHANGED: adle_release_specialist_intake_ready_v1';end if;end $preimage$;
CREATE OR REPLACE FUNCTION public.adle_release_specialist_intake_ready_v1(p_child_id uuid, p_word_id uuid, p_skill text, p_word text, p_route_id text, p_route_version text, p_activation_id uuid, p_release_id uuid, p_release_sha text, p_dependency_sha text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  r public.adle_route_activation_revisions%rowtype;
  m public.adle_curriculum_release_manifests%rowtype;
  w public.canonical_teaching_dictionary_words%rowtype;
  required_types text[];
  member_type text;
  member_projection jsonb;
  c public.teaching_dictionary_route_content_versions%rowtype;
  publication public.adle_weak_vowel_content_publications%rowtype;
begin
  if p_route_id not in ('weak_vowel_word_lab','homophone_word_lab','ing_endings_word_lab','comparative_superlative_word_lab','latin_root_word_lab','greek_root_word_lab','irregular_past_word_lab','plural_s_word_lab')
    or p_route_version <> (case when p_route_id='homophone_word_lab' then 'v2' else 'v1' end)
    or p_activation_id is null or p_release_id is null
    or coalesce(p_release_sha,'') !~ '^[a-f0-9]{64}$'
    or coalesce(p_dependency_sha,'') !~ '^[a-f0-9]{64}$' then return false; end if;
  select * into r from public.adle_route_activation_revisions where id=p_activation_id;
  select * into m from public.adle_curriculum_release_manifests where id=p_release_id;
  if r.id is null or m.id is null or r.release_manifest_id<>m.id
    or r.route_id<>p_route_id or r.route_version<>p_route_version or r.micro_skill_key<>p_skill
    or r.activation_route_key<>p_route_id||':'||p_route_version
    or r.activation_status<>'enabled' or m.route_id<>p_route_id or m.route_version<>p_route_version
    or m.activation_route_key<>r.activation_route_key
    or m.payload_version<>(case when p_route_id='homophone_word_lab' then 2 else 1 end)
    or m.release_manifest_sha256<>p_release_sha or m.dependency_fingerprint<>p_dependency_sha
    or r.release_manifest_sha256<>p_release_sha or r.dependency_fingerprint<>p_dependency_sha
    or not public.adle_route_activation_revision_is_current_v2(
      p_activation_id,p_release_id,p_release_sha,p_dependency_sha)
    or not public.adle_release_activation_allows_child_v2(p_activation_id,p_child_id)
    then return false; end if;
  select * into w from public.canonical_teaching_dictionary_words where id=p_word_id;
  if w.id is null or w.normalised_word<>p_word or w.row_status<>'active'
    or w.review_status<>'approved_for_first_exposure' or w.dialect_code<>'en-GB'
    or exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
      where d.environment_key=r.environment_key and d.micro_skill_key=p_skill
        and d.canonical_word_id=p_word_id and d.action='deassign') then return false; end if;

  if p_route_id='greek_root_word_lab' then
    if p_skill<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=r.environment_key and e.micro_skill_key=p_skill and e.canonical_word_id=p_word_id) then return false;end if;
    return exists(select 1 from jsonb_array_elements(public.adle_greek_release_context_v1(p_release_id,true)#>'{closure,words}') word
      where word->>'canonicalWordId'=p_word_id::text and word->>'spelling'=w.display_word and word->>'partOfSpeech'<>'root');
  end if;
  if p_route_id='irregular_past_word_lab' then
    if p_skill is distinct from 'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST'
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key='D4_INF_PAST_TENSE_ED')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array['irregular_past_word_members','teaching_content','teaching_dictionary_closure'];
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
        and d.authority_type='irregular_past_word_members';
    return exists(select 1 from jsonb_array_elements(member_projection->'words') member
      where member->>'canonicalWordId'=p_word_id::text and member->>'word'=w.display_word
        and public.adle_irregular_past_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->'words') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type='teaching_dictionary_closure'
            and closure->>'canonicalWordId'=p_word_id::text
            and closure->>'senseId'=member->>'senseId' and closure->'facts'=member->'facts'
            and closure->>'baseCanonicalWordId'=member->>'baseCanonicalWordId'
            and closure->'baseFacts'=member->'baseFacts'));
  end if;
  if p_route_id='plural_s_word_lab' then
    if r.environment_key not in ('staging','production') or p_skill is distinct from 'D4_INF_PLURALS_S'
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
  required_types:=case p_route_id
    when 'weak_vowel_word_lab' then array['weak_vowel_lesson_content']
    when 'homophone_word_lab' then array['homophone_lesson_content']
    when 'latin_root_word_lab' then array['family_membership','teaching_content','teaching_dictionary_closure']
    when 'ing_endings_word_lab' then array['ing_word_members','teaching_content','teaching_dictionary_closure']
    else array['adjective_degree_families','teaching_content','teaching_dictionary_closure'] end;
  if (select count(*) from public.adle_curriculum_release_dependencies d
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill)<>array_length(required_types,1)
    or exists(select 1 from unnest(required_types) expected(kind)
      where (select count(*) from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
          and d.authority_type=expected.kind and a.authority_type=d.authority_type
          and a.authority_key=d.authority_key and a.schema_version=d.authority_schema_version
          and a.semantic_fingerprint=d.semantic_fingerprint
          and (case when p_route_id='latin_root_word_lab' then public.adle_weak_vowel_json_sha256_v1(a.semantic_projection) else public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection) end)=d.semantic_fingerprint
          and a.semantic_projection->>'microSkillKey'=p_skill)<>1)
    then return false; end if;

  if p_route_id='weak_vowel_word_lab' then
    select * into publication from public.adle_weak_vowel_content_publications p
      where p.canonical_word_id=p_word_id and p.micro_skill_key=p_skill
      order by p.published_at desc,p.content_version_id desc limit 1;
    if publication.content_version_id is null then return false; end if;
    select * into c from public.teaching_dictionary_route_content_versions
      where id=publication.content_version_id;
    return c.id is not null and c.canonical_word_id=p_word_id
      and c.micro_skill_key=p_skill and c.route_id=p_route_id and c.route_version=p_route_version
      and publication.content_sha256=encode(extensions.digest(convert_to(c.content::text,'UTF8'),'sha256'),'hex')
      and c.content->>'wordMeaning'= (select definition from public.teaching_dictionary_definition_versions
        where canonical_word_id=p_word_id and route_id is null order by published_at desc,id desc limit 1)
      and publication.dictionary_fingerprint=public.teaching_dictionary_route_dictionary_fingerprint(p_word_id)
      and publication.source_fingerprint=c.content#>>'{content,weakVowel,sourceFingerprint}'
      and publication.word_audio_sha256=c.content#>>'{content,weakVowel,wordRecording,sha256}'
      and publication.sentence_audio_sha256=c.content#>>'{content,weakVowel,sentenceRecording,sha256}'
      and c.content#>>'{content,weakVowel,activityEligibility,dinner,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,detective,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,memoryLock,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,dictation,status}'='ready';
  end if;

  if p_route_id='latin_root_word_lab' then
    if (p_skill is null or p_skill not in('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS')) then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='teaching_dictionary_closure';
    if member_projection->>'microSkillKey' is distinct from p_skill or not public.adle_root_projection_language_valid_v1(member_projection) or member_projection->>'routeId' is distinct from 'latin_root_word_lab'
      or member_projection->>'schemaVersion' is distinct from '1'
      or member_projection->>'dictionaryFingerprint' is distinct from public.adle_weak_vowel_json_sha256_v1(member_projection->'dictionary')
      or exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,families}') f
        where not public.adle_root_origin_matches_v1(f->>'origin',p_skill) or f->>'reviewStatus'<>'approved')
      or not exists(select 1 from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='family_membership'
          and a.semantic_projection->'families'=member_projection#>'{dictionary,families}')
      then return false; end if;
    if member_projection->>'selectionMode'='reviewed_subset' then
      if member_projection->>'reviewEnvironment' is distinct from r.environment_key
        or not public.adle_latin_root_reviewed_subset_content_current_v1(member_projection) then return false; end if;
    elsif member_projection->'dictionary' is distinct from public.adle_latin_root_dictionary_v1(
      array(select f->>'familyKey' from jsonb_array_elements(member_projection#>'{dictionary,families}') f)) then return false;
    end if;
    return exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,words}') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'spelling'=w.display_word
        and v->>'partOfSpeech'<>'root');
  end if;

  member_type:=case p_route_id when 'homophone_word_lab' then 'homophone_lesson_content'
    when 'ing_endings_word_lab' then 'ing_word_members' else 'adjective_degree_families' end;
  select a.semantic_projection into member_projection
    from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
    where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type=member_type;
  if p_route_id='homophone_word_lab' then
    return exists(select 1 from jsonb_array_elements(member_projection->'canonicalWords') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'word'=w.display_word);
  elsif p_route_id='ing_endings_word_lab' then
    return exists(select 1 from jsonb_array_elements(member_projection->'words') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'word'=w.display_word
        and v->>'microSkillKey'=p_skill);
  end if;
  return exists(select 1 from jsonb_array_elements(member_projection->'families') family,
    jsonb_array_elements(family->'words') v
    where family->>'microSkillKey'=p_skill and v->>'canonicalWordId'=p_word_id::text
      and v->>'word'=w.display_word);
exception when others then return false;
end $function$
;
do $preimage$ declare body text;begin select pg_get_functiondef('public.adopt_adle_specialist_only_session_r6'::regproc) into body;if md5(body) not in ('f4a5aa0e96a3a9db75c70eaeb184b906','bf5baa86adaa3916a8df203f103a52f6','bf5baa86adaa3916a8df203f103a52f6','bf5baa86adaa3916a8df203f103a52f6') then raise exception 'PLURAL_ES_LIVE_PREIMAGE_CHANGED: adopt_adle_specialist_only_session_r6';end if;end $preimage$;
CREATE OR REPLACE FUNCTION public.adopt_adle_specialist_only_session_r6(p_daily_assignment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_assignment public.daily_assignments%rowtype;
  v_rollout_state text;
  v_weak_vowel_lesson boolean;
begin
  select * into v_assignment from public.daily_assignments
  where id = p_daily_assignment_id for update;
  if not found then raise exception 'adle_specialist_only_assignment_not_found'; end if;

  if v_assignment.compiled_lesson_snapshot#>>'{route,routeId}'='greek_root_word_lab' then
    perform public.adle_greek_lock_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    perform public.adle_greek_stored_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    if v_assignment.status not in('pending','completed') then raise exception 'GREEK_CHECKPOINT_STAGE_CONFLICT';end if;
  end if;
  select rollout_state into v_rollout_state
  from public.adle_review_r6_child_rollouts
  where child_id = v_assignment.child_id;
  v_weak_vowel_lesson := v_assignment.compiled_lesson_snapshot#>>'{route,routeId}'
    in ('weak_vowel_word_lab','latin_root_word_lab','greek_root_word_lab','ed_ending_sounds_word_lab')
    and v_assignment.compiled_lesson_snapshot#>>'{route,routeVersion}' = 'v1';

  if v_assignment.compiled_lesson_snapshot#>>'{route,routeId}'='plural_s_word_lab' then
    if not public.adle_plural_s_snapshot_valid_v3(v_assignment.compiled_lesson_snapshot)
      or not public.adle_plural_s_issued_finish_authority_v1(v_assignment.lesson_route_metadata,v_assignment.child_id)
      or v_assignment.compiled_lesson_snapshot#>>'{payload,resolvedLesson,practiceDate}' is distinct from v_assignment.assignment_date::text
      or not exists(select 1 from public.children c where c.id=v_assignment.child_id
        and c.parent_user_id=v_assignment.parent_user_id and not c.is_archived)
      then raise exception 'PLURAL_SPECIALIST_ADOPTION_SCOPE_INVALID';end if;
    v_weak_vowel_lesson:=true;
  end if;
  if v_rollout_state is distinct from 'active' and v_weak_vowel_lesson is not true then
    return jsonb_build_object('ok', true, 'adopted', false, 'reason', 'scope_inactive');
  end if;
  if exists (select 1 from public.adle_review_sessions review
    where review.daily_assignment_id = p_daily_assignment_id)
  then raise exception 'adle_specialist_only_review_conflict'; end if;
  if not ((v_assignment.title = 'ADLE Daily Plan'
      and v_assignment.assignment_generation_source = 'adle_composer_v1')
    or (v_assignment.title = 'ADLE Base-word Family Pilot'
      and v_assignment.assignment_generation_source = 'adle_base_word_family_pilot_v1'))
  then raise exception 'adle_specialist_only_header_unrecognized'; end if;
  insert into public.adle_today_session_orchestrations(
    daily_assignment_id, child_id, parent_user_id, assignment_date,
    major_stage, review_generation_status, specialist_generation_status,
    specialist_started_at, session_completed_at
  ) values (
    v_assignment.id, v_assignment.child_id, v_assignment.parent_user_id,
    v_assignment.assignment_date,
    case when v_assignment.status = 'completed' then 'session_complete'
      else 'specialist_lesson' end,
    'not_required', 'ready',
    case when v_assignment.status <> 'completed' then clock_timestamp() else null end,
    case when v_assignment.status = 'completed' then clock_timestamp() else null end
  ) on conflict (daily_assignment_id) do nothing;
  return jsonb_build_object('ok', true, 'adopted', true,
    'nextMajorStage', case when v_assignment.status = 'completed'
      then 'session_complete' else 'specialist_lesson' end);
end;
$function$
;
-- Transaction-local predecessor for the exact previously rehearsed chain.
CREATE OR REPLACE FUNCTION public.adle_persist_canonical_intake_r8b_delegate(p_child_id uuid, p_canonical_word_id uuid, p_micro_skill_key text, p_candidate_mapping_id uuid, p_canonical_mapping_id uuid, p_misspelling_normalized text, p_correct_spelling_normalized text, p_source_ref text, p_verified_on date, p_route_id text, p_route_version text, p_route_activation_id uuid DEFAULT NULL::uuid, p_release_manifest_id uuid DEFAULT NULL::uuid, p_release_manifest_sha256 text DEFAULT NULL::text, p_dependency_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(learning_item_id uuid, inserted boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_learning_item_id uuid;
  v_inserted boolean := false;
  v_candidate public.adle_canonical_intake_candidates%rowtype;
  v_existing_candidate public.adle_canonical_intake_candidates%rowtype;
  v_source public.parent_verified_spelling_candidate_mappings%rowtype;
  v_route_id text;
  v_route_version text;
  v_is_affix boolean := p_micro_skill_key like 'D4_MOR_SUFFIXES_%';
  v_is_base_word boolean := public.adle_micro_skill_owns_base_word_lab_v2(p_micro_skill_key);
  v_is_compound_word boolean := public.adle_micro_skill_owns_compound_word_lab_v2(p_micro_skill_key);
  v_is_release_specialist boolean := p_route_id in ('weak_vowel_word_lab','homophone_word_lab','ing_endings_word_lab','comparative_superlative_word_lab','latin_root_word_lab','greek_root_word_lab','irregular_past_word_lab','plural_s_word_lab');
begin
  perform pg_advisory_xact_lock(hashtextextended(
    p_child_id::text || ':' || p_canonical_word_id::text || ':' || p_micro_skill_key, 0
  ));
  select * into v_source from public.parent_verified_spelling_candidate_mappings c
  where c.id = p_candidate_mapping_id and c.child_id = p_child_id
    and c.misspelling_normalized = p_misspelling_normalized
    and c.correct_spelling_normalized = p_correct_spelling_normalized
    and public.adle_effective_pending_intake_skill_v1(c.id,p_micro_skill_key)
    and c.candidate_status = any(array['parent_local_promoted','global_canonical_promoted'])
  for update;
  if not found or num_nonnulls(v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end) <> 1 then
    raise exception 'canonical intake candidate identity is no longer approved';
  end if;

  if v_is_release_specialist then
    if not public.adle_release_specialist_intake_ready_v1(
      p_child_id,p_canonical_word_id,p_micro_skill_key,p_correct_spelling_normalized,
      p_route_id,p_route_version,p_route_activation_id,p_release_manifest_id,
      p_release_manifest_sha256,p_dependency_fingerprint)
      then raise exception 'specialist canonical intake release or word is not current and eligible'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
      where source_candidate_mapping_id=p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is distinct from p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id<>p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256<>p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint<>p_dependency_fingerprint)
      then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id:=p_route_id; v_route_version:=p_route_version;
  elsif v_is_compound_word then
    if p_route_id <> 'compound_word_lab' or p_route_version <> 'v2' then
      raise exception 'Compound Word candidate must request compound_word_lab:v2';
    end if;
    if p_route_activation_id is not null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Compound Word candidate requires exact environment-neutral release authority without activation';
    end if;
    if not public.adle_compound_word_release_is_intake_ready_v2(
      p_release_manifest_id, p_release_manifest_sha256, p_dependency_fingerprint,
      p_micro_skill_key, p_canonical_word_id, p_correct_spelling_normalized
    ) then raise exception 'Compound Word candidate is outside its exact published release authority'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is not null
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'compound_word_lab'; v_route_version := 'v2';
  elsif v_is_base_word then
    if p_route_id <> 'base_word_lab' or p_route_version <> 'v2' then
      raise exception 'Base Word candidate must request base_word_lab:v2';
    end if;
    if p_route_activation_id is null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Base Word candidate requires exact release and activation-revision authority';
    end if;
    perform 1
    from public.adle_route_activation_heads head
    join public.adle_route_activation_revisions revision on revision.id = head.current_revision_id
    join public.adle_curriculum_release_manifests release on release.id = revision.release_manifest_id
    join public.micro_skill_catalog skill on skill.micro_skill_key = revision.micro_skill_key
    where revision.id = p_route_activation_id
      and release.id = p_release_manifest_id
      and revision.activation_status = 'enabled'
      and revision.route_id = 'base_word_lab' and revision.route_version = 'v2'
      and revision.activation_route_key = 'base_word_family_v1'
      and revision.micro_skill_key = p_micro_skill_key
      and revision.release_manifest_sha256 = p_release_manifest_sha256
      and revision.dependency_fingerprint = p_dependency_fingerprint
      and release.release_manifest_sha256 = p_release_manifest_sha256
      and release.dependency_fingerprint = p_dependency_fingerprint
      and release.payload_version = 1
      and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
    for share of head, revision, release, skill;
    if not found or not public.adle_route_activation_revision_is_current_v2(
      p_route_activation_id, p_release_manifest_id,
      p_release_manifest_sha256, p_dependency_fingerprint
    ) then raise exception 'Base Word release authority is no longer current for new intake'; end if;
    if not exists (
      select 1
      from public.adle_curriculum_release_dependencies family_dependency
      join public.adle_curriculum_dependency_authorities family_authority
        on family_authority.id = family_dependency.authority_id
      join public.adle_curriculum_release_dependencies closure_dependency
        on closure_dependency.release_manifest_id = family_dependency.release_manifest_id
       and closure_dependency.micro_skill_key = family_dependency.micro_skill_key
       and closure_dependency.authority_type = 'teaching_dictionary_closure'
      join public.adle_teaching_dictionary_closure_words closure_word
        on closure_word.authority_id = closure_dependency.authority_id
       and closure_word.canonical_word_id = p_canonical_word_id
      where family_dependency.release_manifest_id = p_release_manifest_id
        and family_dependency.micro_skill_key = p_micro_skill_key
        and family_dependency.authority_type = 'family_membership'
        and exists (
          select 1
          from jsonb_array_elements(family_authority.semantic_projection->'families') family,
               jsonb_array_elements(family->'members') member
          where (member->>'canonicalWordId')::uuid = p_canonical_word_id
            and (member->>'assignmentEligible')::boolean
            and (
              (family_authority.schema_version = 1
                and family_authority.semantic_projection->>'schemaVersion' = '1'
                and member->>'memberRole' = 'authentic_target')
              or
              (family_authority.schema_version = 2
                and family_authority.semantic_projection->>'schemaVersion' = '2'
                and family_authority.semantic_projection->>'skillClusterKey' = 'D4_MOR_BASE_WORDS'
                and member->>'structuralRole' in ('base','family_member')
                and member->'applicableMicroSkillKeys' ? p_micro_skill_key)
            )
        )
        and exists (
          select 1 from public.adle_curriculum_release_dependencies teaching_dependency
          where teaching_dependency.release_manifest_id = p_release_manifest_id
            and teaching_dependency.micro_skill_key = p_micro_skill_key
            and teaching_dependency.authority_type = 'teaching_content'
        )
    ) and not public.adle_published_base_word_intake_member_ready(p_canonical_word_id,p_micro_skill_key,p_route_activation_id) then raise exception 'Base Word candidate lacks an exact release-bound reviewed family relationship'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id <> p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'base_word_lab'; v_route_version := 'v2';
  else
    if not exists (
      select 1 from public.canonical_teaching_dictionary_words w
      where w.id = p_canonical_word_id and w.normalised_word = p_correct_spelling_normalized
        and w.row_status = 'active' and w.review_status = 'approved_for_first_exposure'
    ) then raise exception 'canonical intake target identity is no longer assignment-approved'; end if;
    if v_is_affix then
      if p_route_id <> 'dynamic_affix_word_lab' or p_route_version <> 'v3' then
        raise exception 'Dynamic Affix candidate must request dynamic_affix_word_lab:v3';
      end if;
      if not exists (
        select 1 from public.canonical_teaching_dictionary_suffix_profiles profile
        join public.canonical_teaching_dictionary_suffix_members member on member.suffix_profile_id = profile.id
        join public.micro_skill_catalog skill on skill.micro_skill_key = profile.micro_skill_key
        where profile.micro_skill_key = p_micro_skill_key and profile.production_enabled
          and profile.row_status = 'active' and profile.review_status = 'approved_for_first_exposure'
          and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
          and member.canonical_word_id = p_canonical_word_id and member.assignment_eligible
          and member.row_status = 'active' and member.review_status = 'approved_for_first_exposure'
      ) then raise exception 'Dynamic Affix candidate is not an exact production-ready profile member'; end if;
      v_route_id := 'dynamic_affix_word_lab'; v_route_version := 'v3';
    elsif p_micro_skill_key like 'D4_MOR_PREFIXES_%' then
      if p_route_id <> 'dynamic_prefix_word_lab' or p_route_version <> 'v2' then
        raise exception 'Dynamic Prefix candidate requested an invalid route';
      end if;
      v_route_id := 'dynamic_prefix_word_lab'; v_route_version := 'v2';
    else
      if p_route_id <> 'adle_word_level' or p_route_version <> 'v1' then
        raise exception 'generic candidate requested an invalid route';
      end if;
      v_route_id := 'adle_word_level'; v_route_version := 'v1';
    end if;
  end if;

  select item.id into v_learning_item_id from public.adle_learning_items item
  where item.child_id = p_child_id and item.canonical_word_id = p_canonical_word_id
    and item.micro_skill_key = p_micro_skill_key and item.row_status = 'active'
  order by item.intake_on desc, item.id limit 1;
  if v_learning_item_id is null then
    insert into public.adle_learning_items (
      child_id, canonical_word_id, micro_skill_key, item_status, source_kind,
      source_ref, source_attempt_text, reteach_priority, ejected_on, intake_on, row_status
    ) values (
      p_child_id, p_canonical_word_id, p_micro_skill_key, 'pending', 'verified_misspelling',
      p_source_ref, p_misspelling_normalized, false, null, p_verified_on, 'active'
    ) returning id into v_learning_item_id;
    v_inserted := true;
  end if;
  insert into public.adle_learning_item_sources (
    learning_item_id,parent_verified_candidate_mapping_id,canonical_mapping_id,
    misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,row_status
  ) values (
    v_learning_item_id,p_candidate_mapping_id,p_canonical_mapping_id,
    p_misspelling_normalized,p_correct_spelling_normalized,p_micro_skill_key,p_source_ref,'active'
  ) on conflict do nothing;

  insert into public.adle_canonical_intake_candidates (
    source_candidate_mapping_id, source_submission_id, source_adle_review_session_id, source_writing_sample_id, child_id,normalized_target_token,
    canonical_word_id,target_identity_status,route_id,route_version,micro_skill_key,
    candidate_state,blockers,readiness_fingerprint,last_evaluated_at,learning_item_id,
    activated_at,resolved_at,route_activation_revision_id,curriculum_release_manifest_id,
    curriculum_release_manifest_sha256,curriculum_dependency_fingerprint
  ) values (
    p_candidate_mapping_id, v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end, p_child_id,lower(btrim(p_correct_spelling_normalized)),
    p_canonical_word_id,'established',v_route_id,v_route_version,p_micro_skill_key,
    'activated','[]'::jsonb,
    encode(extensions.digest(concat_ws(E'\x1f',p_candidate_mapping_id::text,p_canonical_mapping_id::text,
      p_canonical_word_id::text,p_micro_skill_key,v_route_id,v_route_version,
      coalesce(p_route_activation_id::text,''),coalesce(p_release_manifest_sha256,''),
      coalesce(p_dependency_fingerprint,'')),'sha256'),'hex'),
    timezone('utc',now()),v_learning_item_id,timezone('utc',now()),timezone('utc',now()),
    case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_sha256 else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_dependency_fingerprint else null end
  ) on conflict (source_candidate_mapping_id) do update set
    canonical_word_id=excluded.canonical_word_id,target_identity_status='established',
    route_id=excluded.route_id,route_version=excluded.route_version,micro_skill_key=excluded.micro_skill_key,
    candidate_state='activated',blockers='[]'::jsonb,readiness_fingerprint=excluded.readiness_fingerprint,
    last_evaluated_at=excluded.last_evaluated_at,next_retry_at=null,learning_item_id=excluded.learning_item_id,
    activated_at=coalesce(public.adle_canonical_intake_candidates.activated_at,excluded.activated_at),
    resolved_at=excluded.resolved_at,
    route_activation_revision_id=coalesce(public.adle_canonical_intake_candidates.route_activation_revision_id,excluded.route_activation_revision_id),
    curriculum_release_manifest_id=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_id,excluded.curriculum_release_manifest_id),
    curriculum_release_manifest_sha256=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_sha256,excluded.curriculum_release_manifest_sha256),
    curriculum_dependency_fingerprint=coalesce(public.adle_canonical_intake_candidates.curriculum_dependency_fingerprint,excluded.curriculum_dependency_fingerprint),
    lock_version=public.adle_canonical_intake_candidates.lock_version+1,updated_at=timezone('utc',now())
  returning * into v_candidate;

  update public.adle_canonical_intake_candidate_demands set link_status='resolved',
    resolved_at=timezone('utc',now()),updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and link_status='waiting';
  update public.adle_canonical_intake_demands demand set lifecycle_status='activated',
    notification_status='resolved',activated_at=coalesce(demand.activated_at,timezone('utc',now())),
    notification_resolved_at=coalesce(demand.notification_resolved_at,timezone('utc',now())),
    last_reconciled_at=timezone('utc',now()),last_reconciliation_outcome='all_waiting_candidates_activated',
    updated_at=timezone('utc',now())
  where exists (select 1 from public.adle_canonical_intake_candidate_demands link where link.demand_id=demand.id and link.candidate_id=v_candidate.id)
    and not exists (select 1 from public.adle_canonical_intake_candidate_demands waiting where waiting.demand_id=demand.id and waiting.link_status='waiting');
  update public.adle_canonical_intake_reconciliation_queue set job_status='completed',
    completed_at=timezone('utc',now()),lease_owner=null,lease_expires_at=null,updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and job_status in ('pending','leased','retry');
  insert into public.adle_canonical_intake_events (candidate_id,event_type,actor_type,readiness_fingerprint,event_payload)
  values (v_candidate.id,'candidate_activated','reconciler',v_candidate.readiness_fingerprint,
    jsonb_build_object('learningItemId',v_learning_item_id,'inserted',v_inserted,
      'activationRevisionId',case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
      'releaseManifestId',case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end));
  return query select v_learning_item_id,v_inserted;
end;
$function$
;

-- Apply original staging chain: 20261228121459_plural_es_staging_native_route.sql
-- Additive staging-only plural -es route. Existing -s functions and records remain intact.

alter table public.adle_curriculum_dependency_authorities drop constraint adle_curriculum_dependency_authorities_type_check;
alter table public.adle_curriculum_dependency_authorities add constraint adle_curriculum_dependency_authorities_type_check CHECK ((authority_type = ANY (ARRAY['family_membership'::text, 'compound_structure'::text, 'adjective_degree_families'::text, 'ing_word_members'::text, 'irregular_past_word_members'::text, 'plural_s_word_members'::text, 'plural_es_word_members'::text, 'ed_sound_word_members'::text, 'teaching_content'::text, 'teaching_dictionary_closure'::text, 'homophone_lesson_content'::text, 'weak_vowel_lesson_content'::text, 'homophone_contextual_content'::text])));
alter table public.adle_curriculum_release_dependencies drop constraint adle_curriculum_release_dependencies_type_check;
alter table public.adle_curriculum_release_dependencies add constraint adle_curriculum_release_dependencies_type_check CHECK ((authority_type = ANY (ARRAY['family_membership'::text, 'compound_structure'::text, 'adjective_degree_families'::text, 'ing_word_members'::text, 'irregular_past_word_members'::text, 'plural_s_word_members'::text, 'plural_es_word_members'::text, 'ed_sound_word_members'::text, 'teaching_content'::text, 'teaching_dictionary_closure'::text, 'homophone_lesson_content'::text, 'weak_vowel_lesson_content'::text, 'homophone_contextual_content'::text])));
alter table public.adle_canonical_intake_candidates drop constraint adle_canonical_intake_candidates_release_authority_check;
alter table public.adle_canonical_intake_candidates add constraint adle_canonical_intake_candidates_release_authority_check CHECK ((((route_activation_revision_id IS NULL) AND (curriculum_release_manifest_id IS NULL) AND (curriculum_release_manifest_sha256 IS NULL) AND (curriculum_dependency_fingerprint IS NULL)) OR ((route_id = 'base_word_lab'::text) AND (route_version = 'v2'::text) AND (route_activation_revision_id IS NOT NULL) AND (curriculum_release_manifest_id IS NOT NULL) AND (curriculum_release_manifest_sha256 ~ '^[a-f0-9]{64}$'::text) AND (curriculum_dependency_fingerprint ~ '^[a-f0-9]{64}$'::text)) OR ((route_id = 'compound_word_lab'::text) AND (route_version = 'v2'::text) AND (route_activation_revision_id IS NULL) AND (curriculum_release_manifest_id IS NOT NULL) AND (curriculum_release_manifest_sha256 ~ '^[a-f0-9]{64}$'::text) AND (curriculum_dependency_fingerprint ~ '^[a-f0-9]{64}$'::text)) OR ((route_id = ANY (ARRAY['weak_vowel_word_lab'::text, 'homophone_word_lab'::text, 'ing_endings_word_lab'::text, 'comparative_superlative_word_lab'::text, 'latin_root_word_lab'::text, 'greek_root_word_lab'::text, 'irregular_past_word_lab'::text, 'plural_s_word_lab'::text, 'plural_es_word_lab'::text])) AND (route_activation_revision_id IS NOT NULL) AND (curriculum_release_manifest_id IS NOT NULL) AND (curriculum_release_manifest_sha256 ~ '^[a-f0-9]{64}$'::text) AND (curriculum_dependency_fingerprint ~ '^[a-f0-9]{64}$'::text))));
alter table public.teaching_dictionary_plural_form_versions drop constraint teaching_dictionary_plural_form_versions_grammatical_form_check;
alter table public.teaching_dictionary_plural_form_versions add constraint teaching_dictionary_plural_form_versions_grammatical_form_check check (grammatical_form in ('regular_s_plural','regular_es_plural'));
do $es_table$ begin if to_regclass('public.teaching_dictionary_plural_es_choices') is null then
create table public.teaching_dictionary_plural_es_choices(like public.teaching_dictionary_plural_s_choices including all);
alter table public.teaching_dictionary_plural_es_choices enable row level security;
alter table public.teaching_dictionary_plural_es_choices add constraint teaching_dictionary_plural_es_choices_staging_only check (environment_key='staging');
revoke all on public.teaching_dictionary_plural_es_choices from public,anon,authenticated;
grant select on public.teaching_dictionary_plural_es_choices to service_role;
alter table public.teaching_dictionary_plural_es_choices add FOREIGN KEY (relationship_id) REFERENCES teaching_dictionary_plural_form_versions(id);
alter table public.teaching_dictionary_plural_es_choices add FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);
end if;end $es_table$;
do $es_table$ begin if to_regclass('public.teaching_dictionary_plural_es_choice_heads') is null then
create table public.teaching_dictionary_plural_es_choice_heads(like public.teaching_dictionary_plural_s_choice_heads including all);
alter table public.teaching_dictionary_plural_es_choice_heads enable row level security;
alter table public.teaching_dictionary_plural_es_choice_heads add constraint teaching_dictionary_plural_es_choice_heads_staging_only check (environment_key='staging');
revoke all on public.teaching_dictionary_plural_es_choice_heads from public,anon,authenticated;
grant select on public.teaching_dictionary_plural_es_choice_heads to service_role;
alter table public.teaching_dictionary_plural_es_choice_heads add FOREIGN KEY (canonical_word_id) REFERENCES canonical_teaching_dictionary_words(id);
alter table public.teaching_dictionary_plural_es_choice_heads add FOREIGN KEY (choice_id) REFERENCES teaching_dictionary_plural_es_choices(id);
end if;end $es_table$;
create or replace view public.teaching_dictionary_current_plural_es_choices with(security_invoker=true) as  SELECT c.id,
    c.environment_key,
    c.relationship_id,
    c.meaning_activity,
    c.singular_sort_eligible,
    c.source_fingerprint,
    c.reviewed_by,
    c.reviewed_at,
    h.canonical_word_id,
    h.sense_id,
    h.revision
   FROM teaching_dictionary_plural_es_choice_heads h
     JOIN teaching_dictionary_plural_es_choices c ON c.id = h.choice_id;
revoke all on public.teaching_dictionary_current_plural_es_choices from public,anon,authenticated;
grant select on public.teaching_dictionary_current_plural_es_choices to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='save_reviewed_plural_s_choice';if md5(source_definition) is distinct from '09918822a17c714f150e685cc7518b92' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.save_reviewed_plural_s_choice';end if;end $es_source$;
-- Derived from installed public.save_reviewed_plural_s_choice.
CREATE OR REPLACE FUNCTION public.save_reviewed_plural_es_choice(p_word uuid, p_sense text, p_word_revision timestamp with time zone, p_base uuid, p_base_sense text, p_base_revision timestamp with time zone, p_family text, p_word_facts jsonb, p_base_facts jsonb, p_meaning_activity text, p_singular_sort boolean, p_environment text, p_actor uuid, p_source text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;
begin
 if (p_environment is null or p_environment <> 'staging') or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is distinct from 'match_only'
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_es_word_lab:v1:current-review',0));
 perform pg_advisory_xact_lock(hashtextextended('plural-review:'||p_word::text||':'||p_sense,0));
 select * into ws from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 select * into bs from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_base for share;
 if ws.canonical_word_id is null or bs.canonical_word_id is null
  or ws.reviewed_at is distinct from p_word_revision or bs.reviewed_at is distinct from p_base_revision
 then raise exception 'PLURAL_FACTS_CHANGED';end if;
 if not exists(select 1 from jsonb_array_elements(ws.sense_set->'senses') s where s->>'id'=p_sense and s->>'partOfSpeech'='noun')
  or not exists(select 1 from jsonb_array_elements(bs.sense_set->'senses') s where s->>'id'=p_base_sense and s->>'partOfSpeech'='noun')
 then raise exception 'PLURAL_SELECTED_NOUN_MEANINGS_REQUIRED';end if;
 select normalised_word into spelling from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select normalised_word into base_spelling from public.canonical_teaching_dictionary_words where id=p_base and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 if spelling is null or base_spelling is null or spelling is distinct from base_spelling||'es'
  or (base_spelling !~ '(s|sh|ch|x|z)$' or base_spelling in ('quiz','fez'))
  or p_word_facts->>'senseId' is distinct from p_sense or p_base_facts->>'senseId' is distinct from p_base_sense
  or not public.adle_ed_dictionary_facts_current_v1(p_word,spelling,p_word_facts)
  or not public.adle_ed_dictionary_facts_current_v1(p_base,base_spelling,p_base_facts)
 then raise exception 'PLURAL_COMPLETE_CANONICAL_BASE_AND_TARGET_REQUIRED';end if;
 -- A complete noun base may derive from a verb or a deeper noun family.
 -- Require actual selected-sense memberships, rather than guessing by spelling
 -- or imposing a noun-only family anchor on descendant/immigrant.
 if not exists(select 1 from public.teaching_dictionary_families_with_current_meaning where family_key=p_family and is_current_family and review_status='approved')
  or exists(select 1 from (values(p_word,p_sense),(p_base,p_base_sense)) required(word_id,sense)
   where not (required.word_id=p_base and exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=p_family and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=p_base and f.canonical_base_sense_id=p_base_sense))
   and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm
    join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=fm.canonical_word_id and ma.sense_id=fm.sense_id
    where fm.canonical_word_id=required.word_id and fm.sense_id=required.sense and fm.family_key=p_family))
 then raise exception 'PLURAL_REVIEWED_FAMILY_MEMBERSHIPS_REQUIRED';end if;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'base',p_base,'baseSense',p_base_sense,'family',p_family,'wordFacts',p_word_facts,'baseFacts',p_base_facts));
 insert into public.teaching_dictionary_plural_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,word_facts,base_facts,source_fingerprint,reviewed_by,source_reference)
 values(p_word,p_sense,p_base,p_base_sense,'regular_es_plural',p_family,p_word_facts,p_base_facts,fingerprint,p_actor,p_source) on conflict(source_fingerprint) do nothing;
 select id into relation from public.teaching_dictionary_plural_form_versions where source_fingerprint=fingerprint;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('relationship',relation,'environment',p_environment,'meaningActivity',p_meaning_activity,'singularSortEligible',p_singular_sort));
 insert into public.teaching_dictionary_plural_es_choices(environment_key,relationship_id,meaning_activity,singular_sort_eligible,source_fingerprint,reviewed_by)
 values(p_environment,relation,p_meaning_activity,p_singular_sort,fingerprint,p_actor) on conflict(source_fingerprint) do nothing;
 select id into choice from public.teaching_dictionary_plural_es_choices where source_fingerprint=fingerprint;
 insert into public.teaching_dictionary_plural_es_choice_heads(environment_key,canonical_word_id,sense_id,choice_id)
 values(p_environment,p_word,p_sense,choice) on conflict(environment_key,canonical_word_id,sense_id) do update
 set choice_id=excluded.choice_id,revision=teaching_dictionary_plural_es_choice_heads.revision+1
 where teaching_dictionary_plural_es_choice_heads.choice_id is distinct from excluded.choice_id;
 return choice;
end $function$
;
revoke all on function public.save_reviewed_plural_es_choice(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone,text,jsonb,jsonb,text,boolean,text,uuid,text) from public,anon,authenticated;
grant execute on function public.save_reviewed_plural_es_choice(uuid,text,timestamp with time zone,uuid,text,timestamp with time zone,text,jsonb,jsonb,text,boolean,text,uuid,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='adle_plural_s_word_valid_v1';if md5(source_definition) is distinct from '8fe62e35f312a7a408038273b8ee0072' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.adle_plural_s_word_valid_v1';end if;end $es_source$;
-- Derived from installed public.adle_plural_s_word_valid_v1.
CREATE OR REPLACE FUNCTION public.adle_plural_es_word_valid_v1(w jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare f jsonb;spelling text;syllables integer;token text;
begin
 if jsonb_typeof(w) is distinct from 'object' or coalesce(w->>'canonicalWordId','')!~'^[a-f0-9-]{36}$' or coalesce(w->>'baseCanonicalWordId','')!~'^[a-f0-9-]{36}$'
  or nullif(w->>'senseId','') is null or nullif(w->>'baseSenseId','') is null or nullif(w->>'relationshipId','') is null or nullif(w->>'familyKey','') is null or nullif(w->>'approvalRef','') is null
  or w->>'partOfSpeech' is distinct from 'noun' or w->>'basePartOfSpeech' is distinct from 'noun'
  or w->>'meaningActivity' is distinct from 'match_only' or jsonb_typeof(w->'singularSortEligible') is distinct from 'boolean'
  or coalesce(w->>'word','')!~'^[a-z]+(-[a-z]+)*$' or coalesce(w->>'base','')!~'^[a-z]+(-[a-z]+)*$'
  or w->>'word' is distinct from (w->>'base')||'es' or w->>'base' !~ '(s|sh|ch|x|z)$' or w->>'base' in ('quiz','fez')
  or regexp_replace(coalesce(w#>>'{baseFacts,pronunciation,ipa}',''),'[/ˈˌ[:space:].]','','g') !~ '[szʃʒ]$'
  or w#>>'{facts,senseId}' is distinct from w->>'senseId' or w#>>'{baseFacts,senseId}' is distinct from w->>'baseSenseId' then return false;end if;
 for f,spelling in select w->'facts',w->>'word' union all select w->'baseFacts',w->>'base' loop
  syllables:=(f#>>'{pronunciation,spokenSyllableCount}')::integer;
  if nullif(f->>'meaning','') is null or nullif(f#>>'{pronunciation,id}','') is null or coalesce(f#>>'{pronunciation,ipa}','') not like '%ˈ%'
   or replace(f->>'spokenDivisions','·','') is distinct from spelling or syllables not between 1 and 20
   or cardinality(string_to_array(f->>'spokenDivisions','·'))<>syllables
   or cardinality(string_to_array(f#>>'{pronunciation,stressPattern}','-'))<>syllables
   or exists(select 1 from unnest(string_to_array(f#>>'{pronunciation,stressPattern}','-')) s where s not in ('primary','secondary','unstressed'))
   or jsonb_typeof(f->'parts') is distinct from 'array' or jsonb_array_length(f->'parts')<1
   or jsonb_typeof(f->'joins') is distinct from 'array' or jsonb_array_length(f->'joins')<>jsonb_array_length(f->'parts')-1
   or jsonb_typeof(f->'transformations') is distinct from 'array' or nullif(f->>'wordSum','') is null
   or exists(select 1 from jsonb_array_elements(f->'parts') part where nullif(part->>'id','') is null or nullif(part->>'sourceText','') is null or nullif(part->>'surfaceText','') is null or nullif(btrim(part->>'gloss'),'') is null or part->>'kind' not in ('base','root','prefix','suffix','connector')) then return false;end if;
  token:=(regexp_split_to_array(lower(f->>'dictationSentence'),'\s+'))[(f->>'dictationTargetTokenIndex')::integer+1];
  if regexp_replace(token,'^[^a-z]+|[^a-z]+$','','g') is distinct from spelling then return false;end if;
 end loop;
 return true;
exception when others then return false;end $function$
;
revoke all on function public.adle_plural_es_word_valid_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_es_word_valid_v1(jsonb) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='adle_plural_s_word_current_v1';if md5(source_definition) is distinct from '2e104426218389e8f4d7d4d8900b2493' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.adle_plural_s_word_current_v1';end if;end $es_source$;
-- Derived from installed public.adle_plural_s_word_current_v1.
CREATE OR REPLACE FUNCTION public.adle_plural_es_word_current_v1(w jsonb, p_environment text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_environment='staging' and w->>'meaningActivity'='match_only' and public.adle_plural_es_word_valid_v1(w)
 and public.adle_ed_dictionary_facts_current_v1((w->>'canonicalWordId')::uuid,w->>'word',w->'facts')
 and public.adle_ed_dictionary_facts_current_v1((w->>'baseCanonicalWordId')::uuid,w->>'base',w->'baseFacts')
 and exists(select 1 from public.teaching_dictionary_plural_form_versions r join public.teaching_dictionary_current_plural_es_choices c on c.relationship_id=r.id
  where r.id=(w->>'relationshipId')::uuid and r.canonical_word_id=(w->>'canonicalWordId')::uuid and r.sense_id=w->>'senseId'
   and r.base_word_id=(w->>'baseCanonicalWordId')::uuid and r.base_sense_id=w->>'baseSenseId' and r.family_key=w->>'familyKey'
   and r.word_facts=w->'facts' and r.base_facts=w->'baseFacts' and c.environment_key=p_environment
   and c.meaning_activity=w->>'meaningActivity' and c.singular_sort_eligible=(w->>'singularSortEligible')::boolean and 'plural-choice:'||c.id::text=w->>'approvalRef')
 and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'canonicalWordId')::uuid and ma.sense_id=w->>'senseId' where fm.canonical_word_id=(w->>'canonicalWordId')::uuid and fm.sense_id=w->>'senseId' and fm.family_key=w->>'familyKey')
 and (exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=w->>'familyKey' and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=(w->>'baseCanonicalWordId')::uuid and f.canonical_base_sense_id=w->>'baseSenseId') or exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and ma.sense_id=w->>'baseSenseId' where fm.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and fm.sense_id=w->>'baseSenseId' and fm.family_key=w->>'familyKey'))
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'canonicalWordId')::uuid and s->>'id'=w->>'senseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and s->>'id'=w->>'baseSenseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key=p_environment and b.canonical_word_id=(w->>'canonicalWordId')::uuid and b.micro_skill_key='D4_INF_PLURALS_ES' and b.sense_id=w->>'senseId')
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=p_environment and e.canonical_word_id=(w->>'canonicalWordId')::uuid and e.micro_skill_key='D4_INF_PLURALS_ES')
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.micro_skill_key='D4_INF_PLURALS_ES' and d.action='deassign');
$function$
;
revoke all on function public.adle_plural_es_word_current_v1(jsonb,text) from public,anon,authenticated;
grant execute on function public.adle_plural_es_word_current_v1(jsonb,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='adle_plural_s_snapshot_valid_v3';if md5(source_definition) is distinct from '0fe608a0af5ebb54c23a44da78322797' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.adle_plural_s_snapshot_valid_v3';end if;end $es_source$;
-- Derived from installed public.adle_plural_s_snapshot_valid_v3.
CREATE OR REPLACE FUNCTION public.adle_plural_es_snapshot_valid_v3(p jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare l jsonb:=p#>'{payload,resolvedLesson}';n integer;activity_row jsonb;q jsonb;w jsonb;pair jsonb;key text;
begin
 if jsonb_typeof(l) is distinct from 'object' or jsonb_typeof(l->'words') is distinct from 'array' or jsonb_typeof(l->'targets') is distinct from 'array' then return false;end if;
 n:=jsonb_array_length(l->'targets');
 if p->>'snapshotSchemaVersion' is distinct from '3' or p#>>'{route,routeId}' is distinct from 'plural_es_word_lab' or p#>>'{route,routeVersion}' is distinct from 'v1'
  or p#>>'{recipe,recipeKey}' is distinct from 'plural_es_word_lab' or p#>>'{recipe,recipeVersion}' is distinct from 'v1'
  or p#>>'{payload,kind}' is distinct from 'plural_es_lesson_v1' or p#>>'{payload,version}' is distinct from '1' or p#>>'{runtime,adapterKey}' is distinct from 'plural_es_v1' or p#>>'{runtime,rendererKey}' is distinct from 'plural_es_guided'
  or l->>'authority' is distinct from 'reviewed_content' or l->>'routeKey' is distinct from 'plural_es_word_lab:v1' or l->>'routeId' is distinct from 'plural_es_word_lab' or l->>'microSkillKey' is distinct from 'D4_INF_PLURALS_ES' or p#>>'{taxonomy,microSkillKey}' is distinct from l->>'microSkillKey'
  or l->>'teachingContentVersion' is distinct from 'plural_es_reading_v1' or coalesce(l->>'practiceDate','')!~'^\d{4}-\d{2}-\d{2}$' or nullif(l->>'assignmentKey','') is null or coalesce(l->>'contentFingerprint','')!~'^[a-f0-9]{64}$'
  or n not between 1 and 6 or jsonb_array_length(l->'words')<>6 or (select count(distinct x->>'canonicalWordId') from jsonb_array_elements(l->'words') x)<>6 or (select count(distinct x->>'word') from jsonb_array_elements(l->'words') x)<>6
  or (select count(distinct x->>'learningItemId') from jsonb_array_elements(l->'targets') x)<>n or (select count(*) from jsonb_array_elements(l->'words') x where x->>'learningItemId' is not null)<>n
  or exists(select 1 from jsonb_array_elements(l->'words') x where not public.adle_plural_es_word_valid_v1(x))
  or exists(select 1 from jsonb_array_elements(l->'targets') t where not exists(select 1 from jsonb_array_elements(l->'words') x where x->>'canonicalWordId'=t->>'canonicalWordId' and x->>'senseId'=t->>'senseId' and x->>'learningItemId'=t->>'learningItemId'))
  or p#>>'{assignment,itemCount}' is distinct from '23' or public.adle_ing_snapshot_json_sha256_v1(p#-'{provenance,sourceFingerprint}') is distinct from p#>>'{provenance,sourceFingerprint}'
  or jsonb_array_length(p->'activities')<>22 or jsonb_array_length(l#>'{teaching,pages}')<>4 or jsonb_array_length(l#>'{teaching,meetWords,words}')<>6
 then return false;end if;
 for activity_row in select value from jsonb_array_elements(p->'activities') loop
  if concat(activity_row#>>'{canonical,concept}','.',activity_row#>>'{canonical,mode}','@',activity_row#>>'{canonical,contractVersion}') not in ('INTRODUCTION.teaching_page@1','MEANING_SORT.meaning@1','MEANING_MATCH.singular_to_plural@1','BALLOON_POP.untimed_sentence_choice@1','COVER_CHECK.whole_word@1','DICTATION.whole_sentence@1','LESSON_REFLECTION.standard_lesson_reflection@1') then return false;end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='BALLOON_POP')<>6 or (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='COVER_CHECK')<>6 or (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='DICTATION')<>6 then return false;end if;
 for w in select value from jsonb_array_elements(l->'words') loop
  key:=(w->>'canonicalWordId')||':'||(w->>'senseId');
  select a#>'{payload,question}' into strict q from jsonb_array_elements(p->'activities') a where a->>'activityId'='archery:'||(w->>'canonicalWordId');
  if q->>'id' is distinct from key or q->>'answer' is distinct from w->>'word' or jsonb_array_length(q->'choices')<>3 or (select count(distinct x) from jsonb_array_elements_text(q->'choices') x)<>3
   or not (q->'choices')?&(array[w->>'word',(w->>'base')||'s',(w->>'base')||'iz'])
   or q->'choiceIds' is distinct from (select jsonb_agg(key||':'||x order by ordinality) from jsonb_array_elements_text(q->'choices') with ordinality t(x,ordinality)) then return false;end if;
  if not exists(select 1 from jsonb_array_elements(p->'activities') a where a->>'activityId'='cover:'||(w->>'canonicalWordId') and a#>>'{payload,word}'=w->>'word' and a#>>'{payload,canonicalWordId}'=w->>'canonicalWordId')
   or not exists(select 1 from jsonb_array_elements(p->'activities') a where a->>'activityId'='dictation:'||(w->>'canonicalWordId') and a#>>'{payload,senseId}'=w->>'senseId' and a#>>'{payload,sentence}'=w#>>'{facts,dictationSentence}' and a#>>'{payload,audioText}'=w#>>'{facts,dictationSentence}' and a#>>'{payload,targetTokenIndex}'=w#>>'{facts,dictationTargetTokenIndex}' and a#>>'{payload,pronunciationId}'=w#>>'{facts,pronunciation,id}')
  then return false;end if;
  select x into strict pair from jsonb_array_elements(p->'activities') a,lateral jsonb_array_elements(a#>'{payload,pairs}') x where a->>'activityId'='plural-match' and x->>'pairId'=key;
  if pair#>>'{singular,wordId}' is distinct from w->>'baseCanonicalWordId' or pair#>>'{singular,senseId}' is distinct from w->>'baseSenseId' or pair#>>'{singular,word}' is distinct from w->>'base' or pair#>>'{plural,wordId}' is distinct from w->>'canonicalWordId' or pair#>>'{plural,senseId}' is distinct from w->>'senseId' or pair#>>'{plural,word}' is distinct from w->>'word' then return false;end if;
 end loop;
 return (select count(*)=23 and count(*)=count(distinct b->>'sourceEntityId') from jsonb_array_elements(p->'activities') a,lateral jsonb_array_elements(a->'itemBindings') b);
exception when others then return false;end $function$
;
revoke all on function public.adle_plural_es_snapshot_valid_v3(jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_es_snapshot_valid_v3(jsonb) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='adle_plural_s_progress_valid_v1';if md5(source_definition) is distinct from '99d68fca5bf6e7a53191f26b6907f045' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.adle_plural_s_progress_valid_v1';end if;end $es_source$;
-- Derived from installed public.adle_plural_s_progress_valid_v1.
CREATE OR REPLACE FUNCTION public.adle_plural_es_progress_valid_v1(s jsonb, l jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare ids jsonb;destinations jsonb;expected jsonb;r jsonb;prior jsonb;answer jsonb;item jsonb;word jsonb;key text;value jsonb;choice text;correct boolean;sorted boolean;matched boolean;archery boolean;covered boolean;dictated boolean;stage integer;idx integer:=0;
begin
 select jsonb_agg((w->>'canonicalWordId')||':'||(w->>'senseId') order by ordinality) into ids from jsonb_array_elements(l->'words') with ordinality t(w,ordinality);
 if jsonb_typeof(s) is distinct from 'object' or s->>'version' is distinct from '1' or s->>'runId' is distinct from l->>'assignmentKey' or s->>'source' is distinct from l->>'contentFingerprint' or s->>'date' is distinct from l->>'practiceDate' or s->'ids' is distinct from ids
  or jsonb_typeof(s->'finished') is distinct from 'boolean' or s->>'finishCount' is distinct from (case when s->>'finished'='true' then '1' else '0' end)
  or coalesce(s->>'revision','')!~'^\d+$' or coalesce(s->>'page','')!~'^\d+$' or (s->>'page')::integer>4
  or coalesce(s->>'stage','') not in ('teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection')
  or coalesce(s->>'coverIndex','')!~'^[0-5]$' or coalesce(s->>'dictationIndex','')!~'^[0-5]$'
  or jsonb_typeof(s->'reflection') is distinct from 'string' or length(s->>'reflection')>2000
  or jsonb_typeof(s->'archery') is distinct from 'array' or jsonb_array_length(s->'archery') not between 1 and 1000
  or (s->>'archeryPass')::integer is distinct from jsonb_array_length(s->'archery')-1
  or jsonb_typeof(s#>'{sort,placements}') is distinct from 'object' or jsonb_typeof(s#>'{sort,firstChoices}') is distinct from 'object' or jsonb_typeof(s#>'{sort,misses}') is distinct from 'object'
  or jsonb_typeof(s#>'{match,connected}') is distinct from 'array' or jsonb_typeof(s#>'{match,misses}') is distinct from 'object'
  or jsonb_typeof(s->'coverAttempts') is distinct from 'object' or jsonb_typeof(s->'coverStates') is distinct from 'object' or jsonb_typeof(s->'dictationAttempts') is distinct from 'object' or jsonb_typeof(s->'drafts') is distinct from 'object' then return false;end if;
 select jsonb_object_agg('plural:'||(w->>'canonicalWordId')||':'||(w->>'senseId'),'plural') into destinations from jsonb_array_elements(l->'words') w;
 destinations:=destinations||coalesce((select jsonb_object_agg('singular:'||base_id||':'||base_sense,'singular') from (
  select base_id,base_sense,min(ordinality) ord from (
   select w->>'baseCanonicalWordId' base_id,w->>'baseSenseId' base_sense,ordinality from jsonb_array_elements(l->'words') with ordinality t(w,ordinality) where w->>'singularSortEligible'='true'
  ) candidates group by base_id,base_sense order by ord limit 3
 ) selected),'{}'::jsonb);
 for key,value in select * from jsonb_each(s#>'{sort,firstChoices}') loop
  if not destinations?key or value#>>'{}' not in ('singular','plural') then return false;end if;
 end loop;
 for key,value in select * from jsonb_each(s#>'{sort,placements}') loop
  if destinations->key is distinct from value or not(s#>'{sort,firstChoices}')?key then return false;end if;
 end loop;
 for key,value in select * from jsonb_each(s#>'{sort,misses}') loop if not destinations?key or (value#>>'{}')!~'^\d+$' then return false;end if;end loop;
 if (select count(*) from jsonb_array_elements(s#>'{match,connected}'))<>(select count(distinct x) from jsonb_array_elements(s#>'{match,connected}') x)
  or exists(select 1 from jsonb_array_elements_text(s#>'{match,connected}') x where not ids?x) then return false;end if;
 for key,value in select * from jsonb_each(s#>'{match,misses}') loop if not ids?key or (value#>>'{}')!~'^\d+$' then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'coverAttempts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(btrim(value#>>'{}')) not between 1 and 100 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'coverStates') loop if not ids?key or value->>'state' not in ('look','cover','write','check') or jsonb_typeof(value->'attempt') is distinct from 'string' or length(value->>'attempt')>100 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'dictationAttempts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(btrim(value#>>'{}')) not between 1 and 2000 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'drafts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(value#>>'{}')>2000 then return false;end if;end loop;
 expected:=ids;
 for r in select x from jsonb_array_elements(s->'archery') x loop
  if idx>0 and prior->>'phase' is distinct from 'complete' then return false;end if;
  if jsonb_array_length(expected)<1 or jsonb_typeof(r->'roundOrder') is distinct from 'array' or jsonb_typeof(r->'answers') is distinct from 'object' or coalesce(r->>'roundIndex','')!~'^\d+$' then return false;end if;
  if r->>'phase'='ready' then
   if r->>'roundIndex'<>'0' or r->'roundOrder'<>'[]'::jsonb or r->'answers'<>'{}'::jsonb then return false;end if;
  else
   if coalesce(r->>'phase','') not in ('active','complete') or not(r->'roundOrder')@>expected or not expected@>(r->'roundOrder')
    or jsonb_array_length(r->'roundOrder')<>jsonb_array_length(expected) or (select count(distinct x) from jsonb_array_elements(r->'roundOrder') x)<>jsonb_array_length(expected)
    or (r->>'roundIndex')::integer>jsonb_array_length(expected) or (select count(*) from jsonb_each(r->'answers'))<>(r->>'roundIndex')::integer
    or ((r->>'phase'='complete')<>((r->>'roundIndex')::integer=jsonb_array_length(expected))) then return false;end if;
   for item in select x from jsonb_array_elements(r->'roundOrder') with ordinality t(x,ordinality) where ordinality<=(r->>'roundIndex')::integer loop
    key:=item#>>'{}';answer:=r->'answers'->key;
    select w into strict word from jsonb_array_elements(l->'words') w where (w->>'canonicalWordId')||':'||(w->>'senseId')=key;
    choice:=answer->>'selectedChoiceId';correct:=choice=key||':'||(word->>'word');
    if jsonb_typeof(answer->'correct') is distinct from 'boolean' or (answer->>'correct')::boolean is distinct from correct
     or choice not in (key||':'||(word->>'word'),key||':'||(word->>'base')||'s',key||':'||(word->>'base')||'iz') then return false;end if;
   end loop;
  end if;
  select coalesce(jsonb_agg(x order by ordinality),'[]'::jsonb) into expected from jsonb_array_elements(r->'roundOrder') with ordinality t(x,ordinality) where r->'answers'->(x#>>'{}')->>'correct'='false';
  prior:=r;idx:=idx+1;
 end loop;
 sorted:=(select bool_and(s#>'{sort,placements}'->entry.key=entry.value) from jsonb_each(destinations) entry);
 matched:=jsonb_array_length(s#>'{match,connected}')=6;
 archery:=s#>>'{archery,0,phase}'='complete' and not exists(select 1 from jsonb_array_elements_text(ids) k where not(s#>'{archery,0,answers}') ? k);
 covered:=(select count(*) from jsonb_each(s->'coverAttempts'))=6;dictated:=(select count(*) from jsonb_each(s->'dictationAttempts'))=6;
 stage:=array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],s->>'stage');
 if stage>2 and sorted is distinct from true or stage>3 and not matched or stage>4 and archery is distinct from true or stage>5 and not covered or stage>6 and not dictated then return false;end if;
 return s->>'finished'='false' or (stage=7 and sorted and matched and archery and covered and dictated and length(btrim(s->>'reflection'))>0 and (s->>'date')::date<=(current_timestamp at time zone 'Europe/London')::date);
exception when others then return false;end $function$
;
revoke all on function public.adle_plural_es_progress_valid_v1(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_es_progress_valid_v1(jsonb,jsonb) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='guard_plural_s_checkpoint_v1';if md5(source_definition) is distinct from '118dd55b5d6c015492a044fd87097fde' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.guard_plural_s_checkpoint_v1';end if;end $es_source$;
-- Derived from installed public.guard_plural_s_checkpoint_v1.
CREATE OR REPLACE FUNCTION public.guard_plural_es_checkpoint_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare snapshot jsonb;l jsonb;s jsonb:=new.checkpoint_payload->'state';old_state jsonb;k text;v jsonb;prior_round jsonb;current_round jsonb;ordinal integer;status text;
begin
 select compiled_lesson_snapshot,daily_assignments.status into snapshot,status from public.daily_assignments where id=new.daily_assignment_id;
 if snapshot#>>'{route,routeId}' is distinct from 'plural_es_word_lab' then return new;end if;
 l:=snapshot#>'{payload,resolvedLesson}';
 if new.adapter_key is distinct from 'plural_es_v1' or new.checkpoint_schema_version is distinct from 'plural_es_progress_v1' or new.lesson_snapshot_fingerprint is distinct from snapshot#>>'{provenance,sourceFingerprint}' or not public.adle_plural_es_progress_valid_v1(s,l)
  or (s->>'finished'='true' and status<>'completed' and current_setting('app.adle_lesson_finish_timing',true) is distinct from 'ADLE_LESSON_FINISH_DAY_V1') then raise exception 'PLURAL_CHECKPOINT_CONTRACT_INVALID';end if;
 if tg_op='UPDATE' then
  old_state:=old.checkpoint_payload->'state';
  if old_state->>'finished'='true' and old.checkpoint_payload is distinct from new.checkpoint_payload then raise exception 'PLURAL_COMPLETED_CHECKPOINT_LOCKED';end if;
  for k,v in select * from jsonb_each(old_state->'coverAttempts') loop if s->'coverAttempts'->k is distinct from v then raise exception 'PLURAL_FIRST_COVER_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state->'dictationAttempts') loop if s->'dictationAttempts'->k is distinct from v then raise exception 'PLURAL_FIRST_DICTATION_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,firstChoices}') loop if s#>'{sort,firstChoices}'->k is distinct from v then raise exception 'PLURAL_FIRST_SORT_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,placements}') loop if s#>'{sort,placements}'->k is distinct from v then raise exception 'PLURAL_SORT_PLACEMENT_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,misses}') loop if coalesce((s#>'{sort,misses}'->>k)::integer,0)<(v#>>'{}')::integer then raise exception 'PLURAL_SORT_MISSES_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{match,misses}') loop if coalesce((s#>'{match,misses}'->>k)::integer,0)<(v#>>'{}')::integer then raise exception 'PLURAL_MATCH_MISSES_LOCKED';end if;end loop;
  if not(s#>'{match,connected}')@>(old_state#>'{match,connected}') or jsonb_array_length(s->'archery')<jsonb_array_length(old_state->'archery') or (s->>'coverIndex')::integer<(old_state->>'coverIndex')::integer or (s->>'dictationIndex')::integer<(old_state->>'dictationIndex')::integer
   or array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],s->>'stage')<array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],old_state->>'stage') then raise exception 'PLURAL_COMPLETED_GUIDED_ANSWERS_LOCKED';end if;
  for prior_round,ordinal in select x,ordinality::integer-1 from jsonb_array_elements(old_state->'archery') with ordinality t(x,ordinality) loop
   current_round:=s->'archery'->ordinal;
   if prior_round->>'phase'<>'ready' and current_round->'roundOrder' is distinct from prior_round->'roundOrder' or prior_round->>'phase'='complete' and current_round is distinct from prior_round then raise exception 'PLURAL_ARCHERY_ROUND_LOCKED';end if;
   for k,v in select * from jsonb_each(prior_round->'answers') loop if current_round->'answers'->k is distinct from v then raise exception 'PLURAL_FIRST_ARCHERY_ANSWER_LOCKED';end if;end loop;
  end loop;
 end if;
 return new;
end $function$
;
revoke all on function public.guard_plural_es_checkpoint_v1() from public,anon,authenticated;
grant execute on function public.guard_plural_es_checkpoint_v1() to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='lock_plural_s_review_mutation_v1';if md5(source_definition) is distinct from 'a19ff5b407659b622b6399210acaa5d1' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.lock_plural_s_review_mutation_v1';end if;end $es_source$;
-- Derived from installed public.lock_plural_s_review_mutation_v1.
CREATE OR REPLACE FUNCTION public.lock_plural_es_review_mutation_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
 if coalesce(to_jsonb(new),to_jsonb(old))->>'environment_key' in ('staging','production')
  and coalesce(to_jsonb(new),to_jsonb(old))->>'micro_skill_key'='D4_INF_PLURALS_ES'
 then perform pg_advisory_xact_lock(hashtextextended((coalesce(to_jsonb(new),to_jsonb(old))->>'environment_key')||':plural_es_word_lab:v1:current-review',0));end if;
 if tg_op='DELETE' then return old;end if;return new;
end $function$
;
revoke all on function public.lock_plural_es_review_mutation_v1() from public,anon,authenticated;
grant execute on function public.lock_plural_es_review_mutation_v1() to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='publish_adle_plural_s_package_v2';if md5(source_definition) is distinct from '8e4ee72789aba497f8065cc1eb7dc41d' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.publish_adle_plural_s_package_v2';end if;end $es_source$;
-- Derived from installed public.publish_adle_plural_s_package_v2.
CREATE OR REPLACE FUNCTION public.publish_adle_plural_es_package_v2(p_package jsonb, p_package_file_sha256 text, p_published_by text, p_environment text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
 if p_environment is null or p_environment <> 'staging' then raise exception 'PLURAL_PUBLICATION_ENVIRONMENT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_es_word_lab:v1:current-review',0));
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' or public.adle_generic_snapshot_json_sha256_v1(p_package) is distinct from p_package_file_sha256
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'plural_es_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'plural_es_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>1
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>1
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('plural_es_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='plural_es_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_plural_es_word_current_v1(w,p_environment) then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' and a->'semanticProjection' is distinct from '{"schemaVersion":1,"microSkillKey":"D4_INF_PLURALS_ES","teachingVersion":1,"readingContentVersion":"plural_es_reading_v1","stageSequence":["teaching","sort","match","archery","cover","dictation","reflection"],"reflectionPrompt":"What will help you remember how to make these nouns plural?"}'::jsonb then raise exception 'PLURAL_CODED_TEACHING_VERSION_REQUIRED';end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  select value into strict a from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
  select value into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='plural_es_word_members';
  select value into strict s from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_content';
  if a#>>'{semanticProjection,capability}' is distinct from 'plural_es_selected_noun_word_and_sentence_audio' or a#>'{semanticProjection,words}' is distinct from (select jsonb_agg(jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseSenseId',closure.member->'baseSenseId','baseFacts',closure.member->'baseFacts') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)) then raise exception 'past exact canonical closure required';end if;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'plural_es_word_lab','v1','plural_es_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' is distinct from 'D4_INF_PLURALS_ES'
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['plural_es_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $function$
;
revoke all on function public.publish_adle_plural_es_package_v2(jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_plural_es_package_v2(jsonb,text,text,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='adle_plural_s_issued_finish_authority_v1';if md5(source_definition) is distinct from 'b115e6ac2fd2e2841da855938d70faf6' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.adle_plural_s_issued_finish_authority_v1';end if;end $es_source$;
-- Derived from installed public.adle_plural_s_issued_finish_authority_v1.
CREATE OR REPLACE FUNCTION public.adle_plural_es_issued_finish_authority_v1(p_metadata jsonb, p_child uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_child is not null
 and public.adle_incomplete_assignment_runtime_policy_v2((p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid)='allow_existing'
 and exists(select 1 from public.adle_route_activation_revisions issued
   join public.adle_curriculum_release_manifests release on release.id=issued.release_manifest_id
   where issued.id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
    and issued.release_manifest_id=(p_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
    and issued.release_manifest_sha256=p_metadata#>>'{curriculumRelease,releaseManifestSha256}'
    and issued.dependency_fingerprint=p_metadata#>>'{curriculumRelease,dependencyFingerprint}'
    and release.release_manifest_sha256=issued.release_manifest_sha256 and release.dependency_fingerprint=issued.dependency_fingerprint
    and issued.environment_key='staging' and issued.route_id='plural_es_word_lab' and issued.route_version='v1'
    and issued.activation_route_key='plural_es_word_lab:v1' and issued.micro_skill_key='D4_INF_PLURALS_ES'
    and issued.activation_status='enabled' and issued.readiness_report->>'schemaVersion'='1'
    and issued.readiness_report->>'emergencyDisableAvailable'='true'
    and ((issued.environment_key='production' and issued.readiness_report->'scope'='{"kind":"all_eligible"}'::jsonb)
      or (issued.readiness_report#>>'{scope,kind}'='child_allowlist'
        and jsonb_typeof(issued.readiness_report#>'{scope,childIds}')='array'
        and issued.readiness_report#>'{scope,childIds}' ? p_child::text)));
$function$
;
revoke all on function public.adle_plural_es_issued_finish_authority_v1(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.adle_plural_es_issued_finish_authority_v1(jsonb,uuid) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='assert_adle_plural_s_assignment_v1';if md5(source_definition) is distinct from 'f90ccd8cc94e47fb6306fa9d22e835f2' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.assert_adle_plural_s_assignment_v1';end if;end $es_source$;
-- Derived from installed public.assert_adle_plural_s_assignment_v1.
CREATE OR REPLACE FUNCTION public.assert_adle_plural_es_assignment_v1(p_snapshot jsonb, p_metadata jsonb, p_items jsonb, p_child uuid, p_parent uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
 
  if not public.adle_plural_es_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'plural_es_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(r.environment_key||':plural_es_word_lab:v1:current-review',0));
  if r.route_id<>'plural_es_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='plural_es_word_members';
  if members is null then raise exception 'past published pool missing';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not public.adle_plural_es_word_current_v1(w,r.environment_key) then raise exception 'PLURAL_CURRENT_SELECTION_CHANGED';end if;
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  if r.environment_key is distinct from 'staging' or p_snapshot#>>'{payload,resolvedLesson,teachingContentVersion}' is distinct from 'plural_es_reading_v1' or not exists(select 1 from public.children c where c.id=p_child and c.parent_user_id=p_parent and not c.is_archived) then raise exception 'PLURAL_ASSIGNMENT_SCOPE_INVALID';end if;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_ES' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,pluralActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $function$
;
revoke all on function public.assert_adle_plural_es_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.assert_adle_plural_es_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='append_adle_plural_s_stage_r6';if md5(source_definition) is distinct from '15b074a516a293504aa802b473e63ac0' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.append_adle_plural_s_stage_r6';end if;end $es_source$;
-- Derived from installed public.append_adle_plural_s_stage_r6.
CREATE OR REPLACE FUNCTION public.append_adle_plural_es_stage_r6(p_daily_assignment_id uuid, p_snapshot jsonb, p_items jsonb, p_intakes jsonb, p_lesson_route_metadata jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.daily_assignments%rowtype;
begin
  select * into strict h from public.daily_assignments where id=p_daily_assignment_id for update;
  if p_intakes<>'[]'::jsonb then raise exception 'ed companion practice cannot create needs'; end if;
  if h.compiled_lesson_snapshot is null then perform public.assert_adle_plural_es_assignment_v1(p_snapshot,p_lesson_route_metadata,p_items,h.child_id,h.parent_user_id); end if;
  return public.append_adle_specialist_stage_r6(p_daily_assignment_id,p_snapshot,p_items,p_intakes,p_lesson_route_metadata);
end; $function$
;
revoke all on function public.append_adle_plural_es_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.append_adle_plural_es_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='persist_adle_plural_s_daily_plan_v3';if md5(source_definition) is distinct from 'f82b6bf7a3aea808eeff1344a74445eb' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.persist_adle_plural_s_daily_plan_v3';end if;end $es_source$;
-- Derived from installed public.persist_adle_plural_s_daily_plan_v3.
CREATE OR REPLACE FUNCTION public.persist_adle_plural_es_daily_plan_v3(p_parent_user_id uuid, p_child_id uuid, p_plan_date date, p_header jsonb, p_items jsonb, p_intakes jsonb, p_snapshot jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare id uuid; previous jsonb; i jsonb;
begin
  if p_intakes<>'[]'::jsonb or p_header->>'childId'<>p_child_id::text or p_header->>'parentUserId'<>p_parent_user_id::text or p_header->>'assignmentDate'<>p_plan_date::text
    or not exists(select 1 from public.children where children.id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false)) then raise exception 'ed ownership invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':'||p_plan_date::text||':ADLE Daily Plan',0));
  select daily_assignments.id,compiled_lesson_snapshot into id,previous from public.daily_assignments where child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date and title='ADLE Daily Plan';
  if id is not null then if previous#>>'{provenance,sourceFingerprint}' is distinct from p_snapshot#>>'{provenance,sourceFingerprint}' then raise exception 'ed idempotency conflict'; end if; return id; end if;
  perform public.assert_adle_plural_es_assignment_v1(p_snapshot,p_header->'lessonRouteMetadata',p_items,p_child_id,p_parent_user_id);
  insert into public.daily_assignments(child_id,parent_user_id,assignment_date,title,status,target_words,review_words,assignment_generation_source,lesson_route_metadata,compiled_lesson_snapshot)
  values(p_child_id,p_parent_user_id,p_plan_date,'ADLE Daily Plan','pending',array(select jsonb_array_elements_text(p_header->'targetWords')),array[]::text[],'adle_composer_v1',p_header->'lessonRouteMetadata',p_snapshot) returning daily_assignments.id into id;
  for i in select value from jsonb_array_elements(p_items) loop
    insert into public.assignment_items(daily_assignment_id,child_id,parent_user_id,domain_module,item_type,source_type,source_entity_id,template_key,target_word,position,status,prompt_data,metadata)
    values(id,p_child_id,p_parent_user_id,'spelling',i->>'itemType','adle_composer',i->>'sourceEntityId',i->>'templateKey',i->>'targetWord',(i->>'position')::integer,'ready',i->'promptData',i->'metadata');
  end loop;
  return id;
end; $function$
;
revoke all on function public.persist_adle_plural_es_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.persist_adle_plural_es_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='complete_adle_plural_s_finish_day_v1';if md5(source_definition) is distinct from 'f476a1232df9393892ab09e40beb79fe' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.complete_adle_plural_s_finish_day_v1';end if;end $es_source$;
-- Derived from installed public.complete_adle_plural_s_finish_day_v1.
CREATE OR REPLACE FUNCTION public.complete_adle_plural_es_finish_day_v1(p_parent_user_id uuid, p_child_id uuid, p_assignment_id uuid, p_plan_date date, p_source_ref text, p_assignment_item_ids uuid[], p_attempts jsonb, p_partitions jsonb, p_reflection jsonb, p_expected_completed_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.daily_assignments%rowtype; lesson jsonb; state jsonb; part jsonb; completion jsonb; target jsonb; word jsonb; row jsonb;
 skill text; skill_source text; word_id uuid; bundle_id uuid; schedule_id uuid; committed_at timestamptz:=timezone('utc',now());n integer; expected integer;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and parent_user_id=p_parent_user_id and child_id=p_child_id and assignment_date=p_plan_date for update;
 if not public.adle_plural_es_snapshot_valid_v3(h.compiled_lesson_snapshot) then raise exception 'ed Finish snapshot invalid';end if;
 lesson:=h.compiled_lesson_snapshot#>'{payload,resolvedLesson}';n:=(h.compiled_lesson_snapshot#>>'{assignment,itemCount}')::integer;
  select checkpoint_payload->'state' into strict state from public.adle_specialist_stage_checkpoints where daily_assignment_id=p_assignment_id for update;
 if not public.adle_plural_es_progress_valid_v1(jsonb_set(jsonb_set(state,'{finished}','true'),'{finishCount}','1'),lesson) then raise exception 'PLURAL_FINISH_TASKS_INCOMPLETE';end if;
 if p_plan_date>(clock_timestamp() at time zone 'Europe/London')::date then raise exception 'PLURAL_FUTURE_LESSON_CANNOT_FINISH';end if;
 -- Adapt frozen compound meaning keys to the common ledger's canonical IDs.
 state:=state||jsonb_build_object('stageId',state->'stage','sorted',true,
  'connected',(select jsonb_agg(member->'canonicalWordId') from jsonb_array_elements(lesson->'words') member),
  'dictationChecked',(select jsonb_agg(member->'canonicalWordId') from jsonb_array_elements(lesson->'words') member),
  'coverAttempts',(select jsonb_object_agg(member->>'canonicalWordId',state->'coverAttempts'->((member->>'canonicalWordId')||':'||(member->>'senseId'))) from jsonb_array_elements(lesson->'words') member),
  'dictationValues',(select jsonb_object_agg(member->>'canonicalWordId',state->'dictationAttempts'->((member->>'canonicalWordId')||':'||(member->>'senseId'))) from jsonb_array_elements(lesson->'words') member));
 if p_source_ref is distinct from 'lesson:'||p_child_id||':'||p_plan_date||':plural_es'
  or state->>'stageId' is distinct from 'reflection' or char_length(btrim(coalesce(state->>'reflection',''))) not between 1 and 2000
  or state->>'reflection' is distinct from p_reflection->>'reflectionText' or p_reflection->>'promptText' is distinct from lesson->>'reflectionPrompt'
  or jsonb_array_length(state->'connected')<>6 or (select count(distinct value) from jsonb_array_elements_text(state->'connected'))<>6 or state->>'sorted' is distinct from 'true' or (select count(*) from jsonb_each(state->'coverAttempts'))<>6
  or jsonb_array_length(state->'dictationChecked')<>6 or (select count(*) from jsonb_each(state->'dictationValues'))<>6
  or array_length(p_assignment_item_ids,1)<>n or (select count(distinct id) from unnest(p_assignment_item_ids) id)<>n
  or (select count(*) from public.assignment_items where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids))<>n
  or jsonb_array_length(p_attempts)<>n-1 or (select count(distinct value->>'assignmentItemId') from jsonb_array_elements(p_attempts))<>n-1
  or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(p_partitions))<>jsonb_array_length(p_partitions)
  or jsonb_array_length(p_partitions)<>1 then raise exception 'ed Finish incomplete';end if;
 if h.status='completed' then return jsonb_build_object('status','already_completed');end if;
 if p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 if not public.adle_plural_es_issued_finish_authority_v1(h.lesson_route_metadata,p_child_id) then raise exception 'ed Finish activation changed';end if;
 for word in select value from jsonb_array_elements(lesson->'words') loop
  if nullif(btrim(state->'coverAttempts'->>(word->>'canonicalWordId')),'') is null or nullif(btrim(state->'dictationValues'->>(word->>'canonicalWordId')),'') is null or not (state->'connected')?(word->>'canonicalWordId') or not (state->'dictationChecked')?(word->>'canonicalWordId') then raise exception 'past word tasks incomplete';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p_attempts) e left join public.assignment_items i on i.id=(e.value->>'assignmentItemId')::uuid
  where i.id is null or i.daily_assignment_id<>p_assignment_id or e.value->>'childId' is distinct from p_child_id::text
   or e.value->>'parentUserId' is distinct from p_parent_user_id::text or e.value->>'dailyAssignmentId' is distinct from p_assignment_id::text
   or e.value->>'canonicalWordId' is distinct from i.metadata->>'canonicalWordId' or e.value->>'microSkillKey' is distinct from i.metadata->>'microSkillKey'
   or e.value->>'sourceRef' not like p_source_ref||'%'
   or (e.value->>'attemptKind'='lesson_production' and e.value->>'attemptText' is distinct from state->'coverAttempts'->>(i.metadata->>'canonicalWordId'))
   or (e.value->>'attemptKind'='lesson_dictation' and e.value->>'attemptText' is distinct from state->'dictationValues'->>(i.metadata->>'canonicalWordId'))) then raise exception 'ed attempt lineage mismatch';end if;
 for target in select value from jsonb_array_elements(lesson->'targets') loop
  perform 1 from public.adle_learning_items where id=(target->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(target->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_ES' and row_status='active' and item_status in ('pending','pending_reteach','in_lesson') for update;
  if not found then raise exception 'ed target lineage changed';end if;
 end loop;
 for part in select value from jsonb_array_elements(p_partitions) loop
  skill:=part->>'microSkillKey';skill_source:=p_source_ref||':'||skill;completion:=part->'completion';
  select count(*) into expected from jsonb_array_elements(lesson->'targets') t where skill='D4_INF_PLURALS_ES';
  if expected=0 or part->>'sourceRef' is distinct from skill_source or jsonb_array_length(completion->'taughtEvents')<>expected
   or exists(select 1 from jsonb_array_elements(completion->'taughtEvents') e where e.value->>'sourceRef' is distinct from skill_source or not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_ES'))
   or exists(select 1 from jsonb_array_elements(completion->'itemTransitions') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'learningItemId'=e.value->>'learningItemId' and t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_ES'))
   or exists(select 1 from jsonb_array_elements(completion->'scheduleWords') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_ES')) then raise exception 'ed partition target mismatch';end if;
  if completion->'bundle'<>'null'::jsonb then
   bundle_id:=(completion#>>'{bundle,bundleId}')::uuid;
   insert into public.adle_review_bundles(id,child_id,source_ref,interval_index,next_due_on,schedule_policy_version,bundle_status,row_status)
    values(bundle_id,p_child_id,skill_source,(completion#>>'{bundle,intervalIndex}')::integer,(completion#>>'{bundle,nextDueOn}')::date,completion#>>'{bundle,schedulePolicyVersion}',completion#>>'{bundle,bundleStatus}','active');
  else bundle_id:=null;end if;
  for row in select value from jsonb_array_elements(completion->'scheduleWords') loop
   word_id:=(row->>'canonicalWordId')::uuid;
   if exists(select 1 from public.adle_review_schedule_words where child_id=p_child_id and canonical_word_id=word_id and row_status='active') then raise exception 'ed schedule changed; refresh and retry';end if;
   insert into public.adle_review_schedule_words(child_id,canonical_word_id,bundle_id,membership_status,catch_up_stage,next_retest_due_on,failed_review_on,pre_retirement_check_due_on,last_28_day_review_on,reteach_cycle_count,taught_on,row_status)
    values(p_child_id,word_id,bundle_id,row->>'membershipStatus',(row->>'catchUpStage')::integer,nullif(row->>'nextRetestDueOn','')::date,nullif(row->>'failedReviewOn','')::date,nullif(row->>'preRetirementCheckDueOn','')::date,nullif(row->>'last28DayReviewOn','')::date,(row->>'reteachCycleCount')::integer,(row->>'taughtOn')::date,'active') returning id into schedule_id;
   insert into public.adle_review_schedule_word_routes(schedule_word_id,learning_item_id,micro_skill_key,attached_on,attachment_ordinal,row_status)
    select schedule_id,item.id,item.micro_skill_key,(row->>'taughtOn')::date,1,'active' from public.adle_learning_items item join public.assignment_items ai on ai.daily_assignment_id=p_assignment_id and ai.metadata->>'sectionKey'='lesson_production' and ai.metadata->>'adleLearningItemRef'=item.id::text
     where item.child_id=p_child_id and item.canonical_word_id=word_id and item.micro_skill_key=skill and item.row_status='active';
   if not found then raise exception 'ed schedule lost learner lineage';end if;
  end loop;
  insert into public.adle_taught_word_history(child_id,canonical_word_id,event_kind,occurred_on,source_ref,row_status,attempt_text)
   select p_child_id,(value->>'canonicalWordId')::uuid,value->>'eventKind',(value->>'occurredOn')::date,skill_source,'active',value->>'attemptText' from jsonb_array_elements(completion->'taughtEvents') on conflict do nothing;
  for row in select value from jsonb_array_elements(completion->'itemTransitions') loop
   update public.adle_learning_items set item_status=row->>'itemStatus',reteach_priority=(row->>'reteachPriority')::boolean,ejected_on=nullif(row->>'ejectedOn','')::date,row_status=row->>'rowStatus',updated_at=committed_at
    where id=(row->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(row->>'canonicalWordId')::uuid and micro_skill_key=skill;
   if not found then raise exception 'ed learning-item identity changed';end if;
  end loop;
 end loop;
 insert into public.adle_assignment_attempt_events(child_id,parent_user_id,daily_assignment_id,assignment_item_id,canonical_word_id,micro_skill_key,section_key,template_key,target_word,attempt_text,is_correct,attempt_kind,evidence_class,source_ref)
  select (value->>'childId')::uuid,(value->>'parentUserId')::uuid,(value->>'dailyAssignmentId')::uuid,(value->>'assignmentItemId')::uuid,nullif(value->>'canonicalWordId','')::uuid,nullif(value->>'microSkillKey',''),value->>'sectionKey',nullif(value->>'templateKey',''),nullif(value->>'targetWord',''),value->>'attemptText',nullif(value->>'isCorrect','')::boolean,value->>'attemptKind',value->>'evidenceClass',value->>'sourceRef' from jsonb_array_elements(p_attempts) on conflict(assignment_item_id,attempt_kind,source_ref) do nothing;
 insert into public.adle_assignment_attempt_event_routes(attempt_event_id,learning_item_id,micro_skill_key)
  select event.id,(item.metadata->>'adleLearningItemRef')::uuid,item.metadata->>'microSkillKey' from public.adle_assignment_attempt_events event join public.assignment_items item on item.id=event.assignment_item_id
   where event.daily_assignment_id=p_assignment_id and item.daily_assignment_id=p_assignment_id and nullif(item.metadata->>'adleLearningItemRef','') is not null and event.attempt_kind in ('lesson_production','lesson_dictation') on conflict(attempt_event_id,learning_item_id) do nothing;
 insert into public.adle_child_learning_reflections(child_id,parent_user_id,daily_assignment_id,micro_skill_key,content_version,prompt_key,prompt_text,reflection_text,updated_at)
  values(p_child_id,p_parent_user_id,p_assignment_id,lesson->>'microSkillKey','plural_es_word_lab:v1','plural:shared:reflection:v1',lesson->>'reflectionPrompt',btrim(state->>'reflection'),committed_at) on conflict(daily_assignment_id,prompt_key) do nothing;
 update public.assignment_items set status='completed' where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids);
 update public.adle_specialist_stage_checkpoints set checkpoint_payload=jsonb_set(jsonb_set(checkpoint_payload,'{state,finished}','true'),'{state,finishCount}','1'),completed_at=committed_at where daily_assignment_id=p_assignment_id;
 update public.daily_assignments set status='completed' where id=p_assignment_id;
 return jsonb_build_object('status','completed','committedAt',committed_at);
end; $function$
;
revoke all on function public.complete_adle_plural_es_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_plural_es_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_plural_s_workbook_family_dependencies_v2';if md5(source_definition) is distinct from '6fde233a744b2a055ab091b9b1093bbe' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.record_plural_s_workbook_family_dependencies_v2';end if;end $es_source$;
-- Derived from installed public.record_plural_s_workbook_family_dependencies_v2.
CREATE OR REPLACE FUNCTION public.record_plural_es_workbook_family_dependencies_v2(p_word uuid, p_expected_reviewed_at timestamp with time zone, p_dependencies jsonb, p_file_hash text, p_actor uuid, p_environment text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare item jsonb;analysis record;part jsonb;revision timestamptz;dictionary_only boolean;n integer:=0;
begin
 if p_environment is null or p_environment <> 'staging' or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or coalesce(p_file_hash,'')!~'^[a-f0-9]{64}$' or jsonb_typeof(p_dependencies) is distinct from 'array'
  or jsonb_array_length(p_dependencies)>20
  or not exists(select 1 from public.micro_skill_catalog where micro_skill_key='D4_INF_PLURALS_ES' and is_active and is_assignable)
 then raise exception 'PLURAL_FAMILY_REQUEST_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('plural-family-dependencies:'||p_word::text,0));
 select reviewed_at into revision from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 if revision is null or revision is distinct from p_expected_reviewed_at then raise exception 'PLURAL_FAMILY_SOURCE_CHANGED';end if;
 for item in select value from jsonb_array_elements(p_dependencies) loop
  if jsonb_typeof(item#>'{context,dictionaryOnly}') is distinct from 'boolean' then raise exception 'PLURAL_FAMILY_ROLE_REQUIRED';end if;
  dictionary_only:=(item#>>'{context,dictionaryOnly}')::boolean;
  select * into analysis from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=item->>'senseId';
  select value into part from jsonb_array_elements(analysis.morphology_parts) where value->>'id'=item->>'componentPartId' and value->>'kind' in ('base','root');
  if analysis.id is null or part is null or (not dictionary_only and not exists(
   select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') sense
   where ss.canonical_word_id=p_word and sense->>'id'=item->>'senseId' and sense->>'partOfSpeech'='noun'))
   or (not dictionary_only and (nullif(item#>>'{context,pluralFacts,plural_teaching_base}','') is null
    or item#>>'{context,pluralFacts,plural_meaning_activity}' is distinct from 'match_only'
    or coalesce(item#>>'{context,pluralFacts,plural_esingular_sort}','') not in ('Yes','No')))
  then raise exception 'PLURAL_FAMILY_PART_OR_LESSON_CHOICE_INVALID';end if;
  insert into public.teaching_dictionary_family_dependencies(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id,base_form,base_kind,expected_meaning,expected_morphology_id,expected_reviewed_at,context,reviewed_by)
  values(p_environment,'D4_INF_PLURALS_ES',p_word,item->>'senseId',part->>'id',lower(part->>'sourceText'),case when part->>'kind'='root' then 'bound_root' else 'free_base' end,part->>'gloss',analysis.id,revision,
   (item->'context')||jsonb_build_object('nativeWorkbookFileHash',p_file_hash),p_actor)
  on conflict(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id) do update
   set expected_morphology_id=excluded.expected_morphology_id,expected_reviewed_at=excluded.expected_reviewed_at,base_form=excluded.base_form,base_kind=excluded.base_kind,expected_meaning=excluded.expected_meaning,
    context=excluded.context,reviewed_by=excluded.reviewed_by,
    confirmed_family_key=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.confirmed_family_key else null end,
    status=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.status else 'waiting' end,
    updated_at=clock_timestamp();
  n:=n+1;
 end loop;
 return n;
end $function$
;
revoke all on function public.record_plural_es_workbook_family_dependencies_v2(uuid,timestamp with time zone,jsonb,text,uuid,text) from public,anon,authenticated;
grant execute on function public.record_plural_es_workbook_family_dependencies_v2(uuid,timestamp with time zone,jsonb,text,uuid,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='record_plural_s_workbook_family_dependencies';if md5(source_definition) is distinct from '211201c42ed115b46e310d0726f8e3b8' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.record_plural_s_workbook_family_dependencies';end if;end $es_source$;
-- Derived from installed public.record_plural_s_workbook_family_dependencies.
CREATE OR REPLACE FUNCTION public.record_plural_es_workbook_family_dependencies(p_word uuid, p_expected_reviewed_at timestamp with time zone, p_dependencies jsonb, p_file_hash text, p_actor uuid)
 RETURNS integer
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ select public.record_plural_es_workbook_family_dependencies_v2(p_word,p_expected_reviewed_at,p_dependencies,p_file_hash,p_actor,'staging') $function$
;
revoke all on function public.record_plural_es_workbook_family_dependencies(uuid,timestamp with time zone,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.record_plural_es_workbook_family_dependencies(uuid,timestamp with time zone,jsonb,text,uuid) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='adle_governed_private' and p.proname='publish_activate_plural_s_checked';if md5(source_definition) is distinct from '621b99580bfbbd73d10816aa6517bae0' then raise exception 'PLURAL_ES_SOURCE_CHANGED: adle_governed_private.publish_activate_plural_s_checked';end if;end $es_source$;
-- Derived from installed adle_governed_private.publish_activate_plural_s_checked.
CREATE OR REPLACE FUNCTION adle_governed_private.publish_activate_plural_es_checked(p_package jsonb, p_package_file_sha256 text, p_expected_heads jsonb, p_readiness_report jsonb, p_actor uuid, p_environment_key text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare release_id uuid;release_sha text;skill text;head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'PLURAL_PUBLICATION_REQUIRES_SERVICE_ROLE';end if;
 if p_environment_key is null or p_environment_key <> 'staging' or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>1 or not p_expected_heads ?& array['D4_INF_PLURALS_ES']
  or p_readiness_report->>'schemaVersion' is distinct from '1' or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true'
  then raise exception 'PLURAL_PUBLICATION_SCOPE_INVALID';end if;
 if p_environment_key='production' then
  if p_readiness_report->'scope' is distinct from '{"kind":"all_eligible"}'::jsonb then raise exception 'PLURAL_PRODUCTION_SCOPE_INVALID';end if;
 else
  if p_readiness_report#>>'{scope,kind}' is distinct from 'child_allowlist' or jsonb_typeof(p_readiness_report#>'{scope,childIds}') is distinct from 'array'
    or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
    or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived))
    then raise exception 'PLURAL_STAGING_SCOPE_INVALID';end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment_key||':plural_es_word_lab:v1:shared',0));
 release_id:=public.publish_adle_plural_es_package_v2(p_package,p_package_file_sha256,p_actor::text,p_environment_key);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 foreach skill in array array['D4_INF_PLURALS_ES'] loop
  select current_revision_id into head from public.adle_route_activation_heads where environment_key=p_environment_key and route_id='plural_es_word_lab' and route_version='v1' and micro_skill_key=skill for update;
  if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
  if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'ed shared activation changed; review the current preview';end if;
  perform public.set_adle_route_activation_revision_v2(release_sha,skill,p_environment_key,'enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed regular plural lesson');
 end loop;
 return release_id;
end; $function$
;
revoke all on function adle_governed_private.publish_activate_plural_es_checked(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function adle_governed_private.publish_activate_plural_es_checked(jsonb,text,jsonb,jsonb,uuid,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='publish_activate_adle_plural_s_v2';if md5(source_definition) is distinct from '47909bdcef3bc537fd937d0a5c4e1cbb' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.publish_activate_adle_plural_s_v2';end if;end $es_source$;
-- Derived from installed public.publish_activate_adle_plural_s_v2.
CREATE OR REPLACE FUNCTION public.publish_activate_adle_plural_es_v2(p_package jsonb, p_package_file_sha256 text, p_expected_heads jsonb, p_readiness_report jsonb, p_actor uuid, p_environment_key text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select adle_governed_private.publish_activate_plural_es_checked(
  p_package,p_package_file_sha256,p_expected_heads,p_readiness_report,p_actor,p_environment_key);
$function$
;
revoke all on function public.publish_activate_adle_plural_es_v2(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_plural_es_v2(jsonb,text,jsonb,jsonb,uuid,text) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='publish_activate_adle_plural_s_staging_v1';if md5(source_definition) is distinct from 'ca499896ae793511419b99b160c7d5cf' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.publish_activate_adle_plural_s_staging_v1';end if;end $es_source$;
-- Derived from installed public.publish_activate_adle_plural_s_staging_v1.
CREATE OR REPLACE FUNCTION public.publish_activate_adle_plural_es_staging_v1(p_package jsonb, p_package_file_sha256 text, p_expected_heads jsonb, p_readiness_report jsonb, p_actor uuid)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ select public.publish_activate_adle_plural_es_v2(p_package,p_package_file_sha256,p_expected_heads,p_readiness_report,p_actor,'staging') $function$
;
revoke all on function public.publish_activate_adle_plural_es_staging_v1(jsonb,text,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_plural_es_staging_v1(jsonb,text,jsonb,jsonb,uuid) to service_role;

do $es_source$ declare source_definition text;begin select pg_get_functiondef(p.oid) into strict source_definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='publish_adle_plural_s_package_v1';if md5(source_definition) is distinct from '3d1673315da0ea7229f4feb831b82c92' then raise exception 'PLURAL_ES_SOURCE_CHANGED: public.publish_adle_plural_s_package_v1';end if;end $es_source$;
-- Derived from installed public.publish_adle_plural_s_package_v1.
CREATE OR REPLACE FUNCTION public.publish_adle_plural_es_package_v1(p_package jsonb, p_package_file_sha256 text, p_published_by text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$ select public.publish_adle_plural_es_package_v2(p_package,p_package_file_sha256,p_published_by,'staging') $function$
;
revoke all on function public.publish_adle_plural_es_package_v1(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_plural_es_package_v1(jsonb,text,text) to service_role;
drop trigger if exists plural_es_checkpoint_answer_lock on public.adle_specialist_stage_checkpoints;
CREATE TRIGGER plural_es_checkpoint_answer_lock BEFORE INSERT OR UPDATE ON public.adle_specialist_stage_checkpoints FOR EACH ROW EXECUTE FUNCTION guard_plural_es_checkpoint_v1();
drop trigger if exists plural_es_review_mutation_lock on public.teaching_dictionary_pair_decision_events;
CREATE TRIGGER plural_es_review_mutation_lock BEFORE INSERT OR DELETE OR UPDATE ON public.teaching_dictionary_pair_decision_events FOR EACH ROW EXECUTE FUNCTION lock_plural_es_review_mutation_v1();
drop trigger if exists plural_es_review_mutation_lock on public.teaching_dictionary_bulk_review_exclusions;
CREATE TRIGGER plural_es_review_mutation_lock BEFORE INSERT OR DELETE OR UPDATE ON public.teaching_dictionary_bulk_review_exclusions FOR EACH ROW EXECUTE FUNCTION lock_plural_es_review_mutation_v1();
drop trigger if exists plural_es_review_mutation_lock on public.teaching_dictionary_lesson_sense_bindings;
CREATE TRIGGER plural_es_review_mutation_lock BEFORE INSERT OR DELETE OR UPDATE ON public.teaching_dictionary_lesson_sense_bindings FOR EACH ROW EXECUTE FUNCTION lock_plural_es_review_mutation_v1();

do $es_dispatch$ declare body text;begin select pg_get_functiondef(p.oid) into strict body from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='adle_lesson_snapshot_is_structurally_valid';if md5(body) not in ('e2fa20b65717d9c9fbff84f9c9ed100e','2bcb5e82f7b1df468ac04a72e6bd7491') then raise exception 'PLURAL_ES_DISPATCH_PREIMAGE_CHANGED: adle_lesson_snapshot_is_structurally_valid';end if;if md5(body)='e2fa20b65717d9c9fbff84f9c9ed100e' then execute 'CREATE OR REPLACE FUNCTION public.adle_lesson_snapshot_is_structurally_valid(p_snapshot jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO ''public'', ''pg_temp''
AS $function$
 select case p_snapshot->>''snapshotSchemaVersion'' when ''3'' then case p_snapshot#>>''{route,routeId}''
  when ''generic_composer'' then public.adle_generic_lesson_snapshot_is_structurally_valid_v3(p_snapshot)
  when ''compound_word_lab'' then public.adle_specialist_lesson_snapshot_is_structurally_valid_v3(p_snapshot)
  when ''dynamic_affix_word_lab'' then public.adle_dynamic_affix_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when ''dynamic_prefix_word_lab'' then public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when ''base_word_lab'' then public.adle_prefix_base_specialist_snapshot_is_structurally_valid_v3(p_snapshot)
  when ''comparative_superlative_word_lab'' then public.adle_comparative_snapshot_valid_v3(p_snapshot)
  when ''ing_endings_word_lab'' then public.adle_ing_snapshot_valid_v3(p_snapshot)
 when ''irregular_past_word_lab'' then public.adle_irregular_past_snapshot_valid_v3(p_snapshot)
 when ''plural_s_word_lab'' then public.adle_plural_s_snapshot_valid_v3(p_snapshot)
 when ''plural_es_word_lab'' then public.adle_plural_es_snapshot_valid_v3(p_snapshot)
  when ''ed_ending_sounds_word_lab'' then public.adle_ed_sounds_snapshot_valid_v3(p_snapshot)
  when ''homophone_word_lab'' then public.adle_homophone_snapshot_valid_v3(p_snapshot)
  when ''homophone_contextual_choice'' then public.adle_homophone_contextual_snapshot_valid_v3(p_snapshot)
  when ''greek_root_word_lab'' then public.adle_greek_snapshot_shape_valid_v3(p_snapshot) when ''latin_root_word_lab'' then public.adle_latin_root_snapshot_valid_v3(p_snapshot) when ''weak_vowel_word_lab'' then public.adle_weak_vowel_snapshot_valid_v3(p_snapshot)
  else false end else false end $function$
';end if;end $es_dispatch$;

do $es_dispatch$ declare body text;begin select pg_get_functiondef(p.oid) into strict body from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='adle_persist_canonical_intake_r8b_delegate';if md5(body) not in ('608dc444023e0bbadb474a225b7bcaec','310256abffe5ed49d3fef36af7369fcb') then raise exception 'PLURAL_ES_DISPATCH_PREIMAGE_CHANGED: adle_persist_canonical_intake_r8b_delegate';end if;if md5(body)='608dc444023e0bbadb474a225b7bcaec' then execute 'CREATE OR REPLACE FUNCTION public.adle_persist_canonical_intake_r8b_delegate(p_child_id uuid, p_canonical_word_id uuid, p_micro_skill_key text, p_candidate_mapping_id uuid, p_canonical_mapping_id uuid, p_misspelling_normalized text, p_correct_spelling_normalized text, p_source_ref text, p_verified_on date, p_route_id text, p_route_version text, p_route_activation_id uuid DEFAULT NULL::uuid, p_release_manifest_id uuid DEFAULT NULL::uuid, p_release_manifest_sha256 text DEFAULT NULL::text, p_dependency_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(learning_item_id uuid, inserted boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''public''
AS $function$
declare
  v_learning_item_id uuid;
  v_inserted boolean := false;
  v_candidate public.adle_canonical_intake_candidates%rowtype;
  v_existing_candidate public.adle_canonical_intake_candidates%rowtype;
  v_source public.parent_verified_spelling_candidate_mappings%rowtype;
  v_route_id text;
  v_route_version text;
  v_is_affix boolean := p_micro_skill_key like ''D4_MOR_SUFFIXES_%'';
  v_is_base_word boolean := public.adle_micro_skill_owns_base_word_lab_v2(p_micro_skill_key);
  v_is_compound_word boolean := public.adle_micro_skill_owns_compound_word_lab_v2(p_micro_skill_key);
  v_is_release_specialist boolean := p_route_id in (''weak_vowel_word_lab'',''homophone_word_lab'',''ing_endings_word_lab'',''comparative_superlative_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'',''irregular_past_word_lab'',''plural_s_word_lab'',''plural_es_word_lab'');
begin
  perform pg_advisory_xact_lock(hashtextextended(
    p_child_id::text || '':'' || p_canonical_word_id::text || '':'' || p_micro_skill_key, 0
  ));
  select * into v_source from public.parent_verified_spelling_candidate_mappings c
  where c.id = p_candidate_mapping_id and c.child_id = p_child_id
    and c.misspelling_normalized = p_misspelling_normalized
    and c.correct_spelling_normalized = p_correct_spelling_normalized
    and public.adle_effective_pending_intake_skill_v1(c.id,p_micro_skill_key)
    and c.candidate_status = any(array[''parent_local_promoted'',''global_canonical_promoted''])
  for update;
  if not found or num_nonnulls(v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = ''manual_writing_sample_parent_verified'' then v_source.writing_sample_id end) <> 1 then
    raise exception ''canonical intake candidate identity is no longer approved'';
  end if;

  if v_is_release_specialist then
    if not public.adle_release_specialist_intake_ready_v1(
      p_child_id,p_canonical_word_id,p_micro_skill_key,p_correct_spelling_normalized,
      p_route_id,p_route_version,p_route_activation_id,p_release_manifest_id,
      p_release_manifest_sha256,p_dependency_fingerprint)
      then raise exception ''specialist canonical intake release or word is not current and eligible''; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
      where source_candidate_mapping_id=p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is distinct from p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id<>p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256<>p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint<>p_dependency_fingerprint)
      then raise exception ''canonical intake candidate already retains different immutable release provenance''; end if;
    v_route_id:=p_route_id; v_route_version:=p_route_version;
  elsif v_is_compound_word then
    if p_route_id <> ''compound_word_lab'' or p_route_version <> ''v2'' then
      raise exception ''Compound Word candidate must request compound_word_lab:v2'';
    end if;
    if p_route_activation_id is not null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ ''^[a-f0-9]{64}$''
       or p_dependency_fingerprint !~ ''^[a-f0-9]{64}$'' then
      raise exception ''Compound Word candidate requires exact environment-neutral release authority without activation'';
    end if;
    if not public.adle_compound_word_release_is_intake_ready_v2(
      p_release_manifest_id, p_release_manifest_sha256, p_dependency_fingerprint,
      p_micro_skill_key, p_canonical_word_id, p_correct_spelling_normalized
    ) then raise exception ''Compound Word candidate is outside its exact published release authority''; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is not null
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception ''canonical intake candidate already retains different immutable release provenance''; end if;
    v_route_id := ''compound_word_lab''; v_route_version := ''v2'';
  elsif v_is_base_word then
    if p_route_id <> ''base_word_lab'' or p_route_version <> ''v2'' then
      raise exception ''Base Word candidate must request base_word_lab:v2'';
    end if;
    if p_route_activation_id is null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ ''^[a-f0-9]{64}$''
       or p_dependency_fingerprint !~ ''^[a-f0-9]{64}$'' then
      raise exception ''Base Word candidate requires exact release and activation-revision authority'';
    end if;
    perform 1
    from public.adle_route_activation_heads head
    join public.adle_route_activation_revisions revision on revision.id = head.current_revision_id
    join public.adle_curriculum_release_manifests release on release.id = revision.release_manifest_id
    join public.micro_skill_catalog skill on skill.micro_skill_key = revision.micro_skill_key
    where revision.id = p_route_activation_id
      and release.id = p_release_manifest_id
      and revision.activation_status = ''enabled''
      and revision.route_id = ''base_word_lab'' and revision.route_version = ''v2''
      and revision.activation_route_key = ''base_word_family_v1''
      and revision.micro_skill_key = p_micro_skill_key
      and revision.release_manifest_sha256 = p_release_manifest_sha256
      and revision.dependency_fingerprint = p_dependency_fingerprint
      and release.release_manifest_sha256 = p_release_manifest_sha256
      and release.dependency_fingerprint = p_dependency_fingerprint
      and release.payload_version = 1
      and skill.mastery_domain_key = ''D4'' and skill.is_active and skill.is_assignable
    for share of head, revision, release, skill;
    if not found or not public.adle_route_activation_revision_is_current_v2(
      p_route_activation_id, p_release_manifest_id,
      p_release_manifest_sha256, p_dependency_fingerprint
    ) then raise exception ''Base Word release authority is no longer current for new intake''; end if;
    if not exists (
      select 1
      from public.adle_curriculum_release_dependencies family_dependency
      join public.adle_curriculum_dependency_authorities family_authority
        on family_authority.id = family_dependency.authority_id
      join public.adle_curriculum_release_dependencies closure_dependency
        on closure_dependency.release_manifest_id = family_dependency.release_manifest_id
       and closure_dependency.micro_skill_key = family_dependency.micro_skill_key
       and closure_dependency.authority_type = ''teaching_dictionary_closure''
      join public.adle_teaching_dictionary_closure_words closure_word
        on closure_word.authority_id = closure_dependency.authority_id
       and closure_word.canonical_word_id = p_canonical_word_id
      where family_dependency.release_manifest_id = p_release_manifest_id
        and family_dependency.micro_skill_key = p_micro_skill_key
        and family_dependency.authority_type = ''family_membership''
        and exists (
          select 1
          from jsonb_array_elements(family_authority.semantic_projection->''families'') family,
               jsonb_array_elements(family->''members'') member
          where (member->>''canonicalWordId'')::uuid = p_canonical_word_id
            and (member->>''assignmentEligible'')::boolean
            and (
              (family_authority.schema_version = 1
                and family_authority.semantic_projection->>''schemaVersion'' = ''1''
                and member->>''memberRole'' = ''authentic_target'')
              or
              (family_authority.schema_version = 2
                and family_authority.semantic_projection->>''schemaVersion'' = ''2''
                and family_authority.semantic_projection->>''skillClusterKey'' = ''D4_MOR_BASE_WORDS''
                and member->>''structuralRole'' in (''base'',''family_member'')
                and member->''applicableMicroSkillKeys'' ? p_micro_skill_key)
            )
        )
        and exists (
          select 1 from public.adle_curriculum_release_dependencies teaching_dependency
          where teaching_dependency.release_manifest_id = p_release_manifest_id
            and teaching_dependency.micro_skill_key = p_micro_skill_key
            and teaching_dependency.authority_type = ''teaching_content''
        )
    ) and not public.adle_published_base_word_intake_member_ready(p_canonical_word_id,p_micro_skill_key,p_route_activation_id) then raise exception ''Base Word candidate lacks an exact release-bound reviewed family relationship''; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id <> p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception ''canonical intake candidate already retains different immutable release provenance''; end if;
    v_route_id := ''base_word_lab''; v_route_version := ''v2'';
  else
    if not exists (
      select 1 from public.canonical_teaching_dictionary_words w
      where w.id = p_canonical_word_id and w.normalised_word = p_correct_spelling_normalized
        and w.row_status = ''active'' and w.review_status = ''approved_for_first_exposure''
    ) then raise exception ''canonical intake target identity is no longer assignment-approved''; end if;
    if v_is_affix then
      if p_route_id <> ''dynamic_affix_word_lab'' or p_route_version <> ''v3'' then
        raise exception ''Dynamic Affix candidate must request dynamic_affix_word_lab:v3'';
      end if;
      if not exists (
        select 1 from public.canonical_teaching_dictionary_suffix_profiles profile
        join public.canonical_teaching_dictionary_suffix_members member on member.suffix_profile_id = profile.id
        join public.micro_skill_catalog skill on skill.micro_skill_key = profile.micro_skill_key
        where profile.micro_skill_key = p_micro_skill_key and profile.production_enabled
          and profile.row_status = ''active'' and profile.review_status = ''approved_for_first_exposure''
          and skill.mastery_domain_key = ''D4'' and skill.is_active and skill.is_assignable
          and member.canonical_word_id = p_canonical_word_id and member.assignment_eligible
          and member.row_status = ''active'' and member.review_status = ''approved_for_first_exposure''
      ) then raise exception ''Dynamic Affix candidate is not an exact production-ready profile member''; end if;
      v_route_id := ''dynamic_affix_word_lab''; v_route_version := ''v3'';
    elsif p_micro_skill_key like ''D4_MOR_PREFIXES_%'' then
      if p_route_id <> ''dynamic_prefix_word_lab'' or p_route_version <> ''v2'' then
        raise exception ''Dynamic Prefix candidate requested an invalid route'';
      end if;
      v_route_id := ''dynamic_prefix_word_lab''; v_route_version := ''v2'';
    else
      if p_route_id <> ''adle_word_level'' or p_route_version <> ''v1'' then
        raise exception ''generic candidate requested an invalid route'';
      end if;
      v_route_id := ''adle_word_level''; v_route_version := ''v1'';
    end if;
  end if;

  select item.id into v_learning_item_id from public.adle_learning_items item
  where item.child_id = p_child_id and item.canonical_word_id = p_canonical_word_id
    and item.micro_skill_key = p_micro_skill_key and item.row_status = ''active''
  order by item.intake_on desc, item.id limit 1;
  if v_learning_item_id is null then
    insert into public.adle_learning_items (
      child_id, canonical_word_id, micro_skill_key, item_status, source_kind,
      source_ref, source_attempt_text, reteach_priority, ejected_on, intake_on, row_status
    ) values (
      p_child_id, p_canonical_word_id, p_micro_skill_key, ''pending'', ''verified_misspelling'',
      p_source_ref, p_misspelling_normalized, false, null, p_verified_on, ''active''
    ) returning id into v_learning_item_id;
    v_inserted := true;
  end if;
  insert into public.adle_learning_item_sources (
    learning_item_id,parent_verified_candidate_mapping_id,canonical_mapping_id,
    misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,row_status
  ) values (
    v_learning_item_id,p_candidate_mapping_id,p_canonical_mapping_id,
    p_misspelling_normalized,p_correct_spelling_normalized,p_micro_skill_key,p_source_ref,''active''
  ) on conflict do nothing;

  insert into public.adle_canonical_intake_candidates (
    source_candidate_mapping_id, source_submission_id, source_adle_review_session_id, source_writing_sample_id, child_id,normalized_target_token,
    canonical_word_id,target_identity_status,route_id,route_version,micro_skill_key,
    candidate_state,blockers,readiness_fingerprint,last_evaluated_at,learning_item_id,
    activated_at,resolved_at,route_activation_revision_id,curriculum_release_manifest_id,
    curriculum_release_manifest_sha256,curriculum_dependency_fingerprint
  ) values (
    p_candidate_mapping_id, v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = ''manual_writing_sample_parent_verified'' then v_source.writing_sample_id end, p_child_id,lower(btrim(p_correct_spelling_normalized)),
    p_canonical_word_id,''established'',v_route_id,v_route_version,p_micro_skill_key,
    ''activated'',''[]''::jsonb,
    encode(extensions.digest(concat_ws(E''\x1f'',p_candidate_mapping_id::text,p_canonical_mapping_id::text,
      p_canonical_word_id::text,p_micro_skill_key,v_route_id,v_route_version,
      coalesce(p_route_activation_id::text,''''),coalesce(p_release_manifest_sha256,''''),
      coalesce(p_dependency_fingerprint,'''')),''sha256''),''hex''),
    timezone(''utc'',now()),v_learning_item_id,timezone(''utc'',now()),timezone(''utc'',now()),
    case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_sha256 else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_dependency_fingerprint else null end
  ) on conflict (source_candidate_mapping_id) do update set
    canonical_word_id=excluded.canonical_word_id,target_identity_status=''established'',
    route_id=excluded.route_id,route_version=excluded.route_version,micro_skill_key=excluded.micro_skill_key,
    candidate_state=''activated'',blockers=''[]''::jsonb,readiness_fingerprint=excluded.readiness_fingerprint,
    last_evaluated_at=excluded.last_evaluated_at,next_retry_at=null,learning_item_id=excluded.learning_item_id,
    activated_at=coalesce(public.adle_canonical_intake_candidates.activated_at,excluded.activated_at),
    resolved_at=excluded.resolved_at,
    route_activation_revision_id=coalesce(public.adle_canonical_intake_candidates.route_activation_revision_id,excluded.route_activation_revision_id),
    curriculum_release_manifest_id=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_id,excluded.curriculum_release_manifest_id),
    curriculum_release_manifest_sha256=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_sha256,excluded.curriculum_release_manifest_sha256),
    curriculum_dependency_fingerprint=coalesce(public.adle_canonical_intake_candidates.curriculum_dependency_fingerprint,excluded.curriculum_dependency_fingerprint),
    lock_version=public.adle_canonical_intake_candidates.lock_version+1,updated_at=timezone(''utc'',now())
  returning * into v_candidate;

  update public.adle_canonical_intake_candidate_demands set link_status=''resolved'',
    resolved_at=timezone(''utc'',now()),updated_at=timezone(''utc'',now())
  where candidate_id=v_candidate.id and link_status=''waiting'';
  update public.adle_canonical_intake_demands demand set lifecycle_status=''activated'',
    notification_status=''resolved'',activated_at=coalesce(demand.activated_at,timezone(''utc'',now())),
    notification_resolved_at=coalesce(demand.notification_resolved_at,timezone(''utc'',now())),
    last_reconciled_at=timezone(''utc'',now()),last_reconciliation_outcome=''all_waiting_candidates_activated'',
    updated_at=timezone(''utc'',now())
  where exists (select 1 from public.adle_canonical_intake_candidate_demands link where link.demand_id=demand.id and link.candidate_id=v_candidate.id)
    and not exists (select 1 from public.adle_canonical_intake_candidate_demands waiting where waiting.demand_id=demand.id and waiting.link_status=''waiting'');
  update public.adle_canonical_intake_reconciliation_queue set job_status=''completed'',
    completed_at=timezone(''utc'',now()),lease_owner=null,lease_expires_at=null,updated_at=timezone(''utc'',now())
  where candidate_id=v_candidate.id and job_status in (''pending'',''leased'',''retry'');
  insert into public.adle_canonical_intake_events (candidate_id,event_type,actor_type,readiness_fingerprint,event_payload)
  values (v_candidate.id,''candidate_activated'',''reconciler'',v_candidate.readiness_fingerprint,
    jsonb_build_object(''learningItemId'',v_learning_item_id,''inserted'',v_inserted,
      ''activationRevisionId'',case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
      ''releaseManifestId'',case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end));
  return query select v_learning_item_id,v_inserted;
end;
$function$
';end if;end $es_dispatch$;

do $es_dispatch$ declare body text;begin select pg_get_functiondef(p.oid) into strict body from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='adle_release_specialist_intake_ready_v1';if md5(body) not in ('d6cced8bccc972648582a5cbdb42fe65','470254738053a0411869d70da2e767b2') then raise exception 'PLURAL_ES_DISPATCH_PREIMAGE_CHANGED: adle_release_specialist_intake_ready_v1';end if;if md5(body)='d6cced8bccc972648582a5cbdb42fe65' then execute 'CREATE OR REPLACE FUNCTION public.adle_release_specialist_intake_ready_v1(p_child_id uuid, p_word_id uuid, p_skill text, p_word text, p_route_id text, p_route_version text, p_activation_id uuid, p_release_id uuid, p_release_sha text, p_dependency_sha text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''public'', ''extensions'', ''pg_temp''
AS $function$
declare
  r public.adle_route_activation_revisions%rowtype;
  m public.adle_curriculum_release_manifests%rowtype;
  w public.canonical_teaching_dictionary_words%rowtype;
  required_types text[];
  member_type text;
  member_projection jsonb;
  c public.teaching_dictionary_route_content_versions%rowtype;
  publication public.adle_weak_vowel_content_publications%rowtype;
begin
  if p_route_id not in (''weak_vowel_word_lab'',''homophone_word_lab'',''ing_endings_word_lab'',''comparative_superlative_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'',''irregular_past_word_lab'',''plural_s_word_lab'',''plural_es_word_lab'')
    or p_route_version <> (case when p_route_id=''homophone_word_lab'' then ''v2'' else ''v1'' end)
    or p_activation_id is null or p_release_id is null
    or coalesce(p_release_sha,'''') !~ ''^[a-f0-9]{64}$''
    or coalesce(p_dependency_sha,'''') !~ ''^[a-f0-9]{64}$'' then return false; end if;
  select * into r from public.adle_route_activation_revisions where id=p_activation_id;
  select * into m from public.adle_curriculum_release_manifests where id=p_release_id;
  if r.id is null or m.id is null or r.release_manifest_id<>m.id
    or r.route_id<>p_route_id or r.route_version<>p_route_version or r.micro_skill_key<>p_skill
    or r.activation_route_key<>p_route_id||'':''||p_route_version
    or r.activation_status<>''enabled'' or m.route_id<>p_route_id or m.route_version<>p_route_version
    or m.activation_route_key<>r.activation_route_key
    or m.payload_version<>(case when p_route_id=''homophone_word_lab'' then 2 else 1 end)
    or m.release_manifest_sha256<>p_release_sha or m.dependency_fingerprint<>p_dependency_sha
    or r.release_manifest_sha256<>p_release_sha or r.dependency_fingerprint<>p_dependency_sha
    or not public.adle_route_activation_revision_is_current_v2(
      p_activation_id,p_release_id,p_release_sha,p_dependency_sha)
    or not public.adle_release_activation_allows_child_v2(p_activation_id,p_child_id)
    then return false; end if;
  select * into w from public.canonical_teaching_dictionary_words where id=p_word_id;
  if w.id is null or w.normalised_word<>p_word or w.row_status<>''active''
    or w.review_status<>''approved_for_first_exposure'' or w.dialect_code<>''en-GB''
    or exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
      where d.environment_key=r.environment_key and d.micro_skill_key=p_skill
        and d.canonical_word_id=p_word_id and d.action=''deassign'') then return false; end if;

  if p_route_id=''greek_root_word_lab'' then
    if p_skill<>''D4_MOR_ROOTS_COMMON_GREEK_ROOTS'' or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=r.environment_key and e.micro_skill_key=p_skill and e.canonical_word_id=p_word_id) then return false;end if;
    return exists(select 1 from jsonb_array_elements(public.adle_greek_release_context_v1(p_release_id,true)#>''{closure,words}'') word
      where word->>''canonicalWordId''=p_word_id::text and word->>''spelling''=w.display_word and word->>''partOfSpeech''<>''root'');
  end if;
  if p_route_id=''irregular_past_word_lab'' then
    if p_skill is distinct from ''D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST''
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key=''D4_INF_PAST_TENSE_ED'')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array[''irregular_past_word_members'',''teaching_content'',''teaching_dictionary_closure''];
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
            and a.semantic_projection->>''microSkillKey''=p_skill)<>1)
      then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
        and d.authority_type=''irregular_past_word_members'';
    return exists(select 1 from jsonb_array_elements(member_projection->''words'') member
      where member->>''canonicalWordId''=p_word_id::text and member->>''word''=w.display_word
        and public.adle_irregular_past_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->''words'') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type=''teaching_dictionary_closure''
            and closure->>''canonicalWordId''=p_word_id::text
            and closure->>''senseId''=member->>''senseId'' and closure->''facts''=member->''facts''
            and closure->>''baseCanonicalWordId''=member->>''baseCanonicalWordId''
            and closure->''baseFacts''=member->''baseFacts''));
  end if;
  if p_route_id=''plural_s_word_lab'' then
    if r.environment_key not in (''staging'',''production'') or p_skill is distinct from ''D4_INF_PLURALS_S''
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key=''D4_INF_PLURALS'')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array[''plural_s_word_members'',''teaching_content'',''teaching_dictionary_closure''];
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
            and a.semantic_projection->>''microSkillKey''=p_skill)<>1)
      then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
        and d.authority_type=''plural_s_word_members'';
    return exists(select 1 from jsonb_array_elements(member_projection->''words'') member
      where member->>''canonicalWordId''=p_word_id::text and member->>''word''=w.display_word
        and public.adle_plural_s_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->''words'') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type=''teaching_dictionary_closure''
            and closure->>''canonicalWordId''=p_word_id::text
            and closure->>''senseId''=member->>''senseId'' and closure->''facts''=member->''facts''
            and closure->>''baseCanonicalWordId''=member->>''baseCanonicalWordId''
            and closure->''baseFacts''=member->''baseFacts'' and closure->>''baseSenseId''=member->>''baseSenseId''));
  end if;
  if p_route_id=''plural_es_word_lab'' then
    if r.environment_key is distinct from ''staging'' or p_skill is distinct from ''D4_INF_PLURALS_ES''
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key=''D4_INF_PLURALS'')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array[''plural_es_word_members'',''teaching_content'',''teaching_dictionary_closure''];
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
            and a.semantic_projection->>''microSkillKey''=p_skill)<>1)
      then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
        and d.authority_type=''plural_es_word_members'';
    return exists(select 1 from jsonb_array_elements(member_projection->''words'') member
      where member->>''canonicalWordId''=p_word_id::text and member->>''word''=w.display_word
        and public.adle_plural_es_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->''words'') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type=''teaching_dictionary_closure''
            and closure->>''canonicalWordId''=p_word_id::text
            and closure->>''senseId''=member->>''senseId'' and closure->''facts''=member->''facts''
            and closure->>''baseCanonicalWordId''=member->>''baseCanonicalWordId''
            and closure->''baseFacts''=member->''baseFacts'' and closure->>''baseSenseId''=member->>''baseSenseId''));
  end if;
  required_types:=case p_route_id
    when ''weak_vowel_word_lab'' then array[''weak_vowel_lesson_content'']
    when ''homophone_word_lab'' then array[''homophone_lesson_content'']
    when ''latin_root_word_lab'' then array[''family_membership'',''teaching_content'',''teaching_dictionary_closure'']
    when ''ing_endings_word_lab'' then array[''ing_word_members'',''teaching_content'',''teaching_dictionary_closure'']
    else array[''adjective_degree_families'',''teaching_content'',''teaching_dictionary_closure''] end;
  if (select count(*) from public.adle_curriculum_release_dependencies d
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill)<>array_length(required_types,1)
    or exists(select 1 from unnest(required_types) expected(kind)
      where (select count(*) from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
          and d.authority_type=expected.kind and a.authority_type=d.authority_type
          and a.authority_key=d.authority_key and a.schema_version=d.authority_schema_version
          and a.semantic_fingerprint=d.semantic_fingerprint
          and (case when p_route_id=''latin_root_word_lab'' then public.adle_weak_vowel_json_sha256_v1(a.semantic_projection) else public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection) end)=d.semantic_fingerprint
          and a.semantic_projection->>''microSkillKey''=p_skill)<>1)
    then return false; end if;

  if p_route_id=''weak_vowel_word_lab'' then
    select * into publication from public.adle_weak_vowel_content_publications p
      where p.canonical_word_id=p_word_id and p.micro_skill_key=p_skill
      order by p.published_at desc,p.content_version_id desc limit 1;
    if publication.content_version_id is null then return false; end if;
    select * into c from public.teaching_dictionary_route_content_versions
      where id=publication.content_version_id;
    return c.id is not null and c.canonical_word_id=p_word_id
      and c.micro_skill_key=p_skill and c.route_id=p_route_id and c.route_version=p_route_version
      and publication.content_sha256=encode(extensions.digest(convert_to(c.content::text,''UTF8''),''sha256''),''hex'')
      and c.content->>''wordMeaning''= (select definition from public.teaching_dictionary_definition_versions
        where canonical_word_id=p_word_id and route_id is null order by published_at desc,id desc limit 1)
      and publication.dictionary_fingerprint=public.teaching_dictionary_route_dictionary_fingerprint(p_word_id)
      and publication.source_fingerprint=c.content#>>''{content,weakVowel,sourceFingerprint}''
      and publication.word_audio_sha256=c.content#>>''{content,weakVowel,wordRecording,sha256}''
      and publication.sentence_audio_sha256=c.content#>>''{content,weakVowel,sentenceRecording,sha256}''
      and c.content#>>''{content,weakVowel,activityEligibility,dinner,status}''=''ready''
      and c.content#>>''{content,weakVowel,activityEligibility,detective,status}''=''ready''
      and c.content#>>''{content,weakVowel,activityEligibility,memoryLock,status}''=''ready''
      and c.content#>>''{content,weakVowel,activityEligibility,dictation,status}''=''ready'';
  end if;

  if p_route_id=''latin_root_word_lab'' then
    if (p_skill is null or p_skill not in(''D4_MOR_ROOTS_COMMON_LATIN_ROOTS'',''D4_MOR_ROOTS_COMMON_GREEK_ROOTS'')) then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type=''teaching_dictionary_closure'';
    if member_projection->>''microSkillKey'' is distinct from p_skill or not public.adle_root_projection_language_valid_v1(member_projection) or member_projection->>''routeId'' is distinct from ''latin_root_word_lab''
      or member_projection->>''schemaVersion'' is distinct from ''1''
      or member_projection->>''dictionaryFingerprint'' is distinct from public.adle_weak_vowel_json_sha256_v1(member_projection->''dictionary'')
      or exists(select 1 from jsonb_array_elements(member_projection#>''{dictionary,families}'') f
        where not public.adle_root_origin_matches_v1(f->>''origin'',p_skill) or f->>''reviewStatus''<>''approved'')
      or not exists(select 1 from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type=''family_membership''
          and a.semantic_projection->''families''=member_projection#>''{dictionary,families}'')
      then return false; end if;
    if member_projection->>''selectionMode''=''reviewed_subset'' then
      if member_projection->>''reviewEnvironment'' is distinct from r.environment_key
        or not public.adle_latin_root_reviewed_subset_content_current_v1(member_projection) then return false; end if;
    elsif member_projection->''dictionary'' is distinct from public.adle_latin_root_dictionary_v1(
      array(select f->>''familyKey'' from jsonb_array_elements(member_projection#>''{dictionary,families}'') f)) then return false;
    end if;
    return exists(select 1 from jsonb_array_elements(member_projection#>''{dictionary,words}'') v
      where v->>''canonicalWordId''=p_word_id::text and v->>''spelling''=w.display_word
        and v->>''partOfSpeech''<>''root'');
  end if;

  member_type:=case p_route_id when ''homophone_word_lab'' then ''homophone_lesson_content''
    when ''ing_endings_word_lab'' then ''ing_word_members'' else ''adjective_degree_families'' end;
  select a.semantic_projection into member_projection
    from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
    where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type=member_type;
  if p_route_id=''homophone_word_lab'' then
    return exists(select 1 from jsonb_array_elements(member_projection->''canonicalWords'') v
      where v->>''canonicalWordId''=p_word_id::text and v->>''word''=w.display_word);
  elsif p_route_id=''ing_endings_word_lab'' then
    return exists(select 1 from jsonb_array_elements(member_projection->''words'') v
      where v->>''canonicalWordId''=p_word_id::text and v->>''word''=w.display_word
        and v->>''microSkillKey''=p_skill);
  end if;
  return exists(select 1 from jsonb_array_elements(member_projection->''families'') family,
    jsonb_array_elements(family->''words'') v
    where family->>''microSkillKey''=p_skill and v->>''canonicalWordId''=p_word_id::text
      and v->>''word''=w.display_word);
exception when others then return false;
end $function$
';end if;end $es_dispatch$;

do $es_dispatch$ declare body text;begin select pg_get_functiondef(p.oid) into strict body from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='adopt_adle_specialist_only_session_r6';if md5(body) not in ('f4a5aa0e96a3a9db75c70eaeb184b906','bf5baa86adaa3916a8df203f103a52f6') then raise exception 'PLURAL_ES_DISPATCH_PREIMAGE_CHANGED: adopt_adle_specialist_only_session_r6';end if;if md5(body)='f4a5aa0e96a3a9db75c70eaeb184b906' then execute 'CREATE OR REPLACE FUNCTION public.adopt_adle_specialist_only_session_r6(p_daily_assignment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''public'', ''pg_temp''
AS $function$
declare
  v_assignment public.daily_assignments%rowtype;
  v_rollout_state text;
  v_weak_vowel_lesson boolean;
begin
  select * into v_assignment from public.daily_assignments
  where id = p_daily_assignment_id for update;
  if not found then raise exception ''adle_specialist_only_assignment_not_found''; end if;

  if v_assignment.compiled_lesson_snapshot#>>''{route,routeId}''=''greek_root_word_lab'' then
    perform public.adle_greek_lock_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    perform public.adle_greek_stored_runtime_v1(v_assignment.id,v_assignment.child_id,v_assignment.parent_user_id);
    if v_assignment.status not in(''pending'',''completed'') then raise exception ''GREEK_CHECKPOINT_STAGE_CONFLICT'';end if;
  end if;
  select rollout_state into v_rollout_state
  from public.adle_review_r6_child_rollouts
  where child_id = v_assignment.child_id;
  v_weak_vowel_lesson := v_assignment.compiled_lesson_snapshot#>>''{route,routeId}''
    in (''weak_vowel_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'',''ed_ending_sounds_word_lab'')
    and v_assignment.compiled_lesson_snapshot#>>''{route,routeVersion}'' = ''v1'';

  if v_assignment.compiled_lesson_snapshot#>>''{route,routeId}''=''plural_s_word_lab'' then
    if not public.adle_plural_s_snapshot_valid_v3(v_assignment.compiled_lesson_snapshot)
      or not public.adle_plural_s_issued_finish_authority_v1(v_assignment.lesson_route_metadata,v_assignment.child_id)
      or v_assignment.compiled_lesson_snapshot#>>''{payload,resolvedLesson,practiceDate}'' is distinct from v_assignment.assignment_date::text
      or not exists(select 1 from public.children c where c.id=v_assignment.child_id
        and c.parent_user_id=v_assignment.parent_user_id and not c.is_archived)
      then raise exception ''PLURAL_SPECIALIST_ADOPTION_SCOPE_INVALID'';end if;
    v_weak_vowel_lesson:=true;
  end if;
  if v_assignment.compiled_lesson_snapshot#>>''{route,routeId}''=''plural_es_word_lab'' then
    if not public.adle_plural_es_snapshot_valid_v3(v_assignment.compiled_lesson_snapshot)
      or not public.adle_plural_es_issued_finish_authority_v1(v_assignment.lesson_route_metadata,v_assignment.child_id)
      or v_assignment.compiled_lesson_snapshot#>>''{payload,resolvedLesson,practiceDate}'' is distinct from v_assignment.assignment_date::text
      or not exists(select 1 from public.children c where c.id=v_assignment.child_id
        and c.parent_user_id=v_assignment.parent_user_id and not c.is_archived)
      then raise exception ''PLURAL_SPECIALIST_ADOPTION_SCOPE_INVALID'';end if;
    v_weak_vowel_lesson:=true;
  end if;
  if v_rollout_state is distinct from ''active'' and v_weak_vowel_lesson is not true then
    return jsonb_build_object(''ok'', true, ''adopted'', false, ''reason'', ''scope_inactive'');
  end if;
  if exists (select 1 from public.adle_review_sessions review
    where review.daily_assignment_id = p_daily_assignment_id)
  then raise exception ''adle_specialist_only_review_conflict''; end if;
  if not ((v_assignment.title = ''ADLE Daily Plan''
      and v_assignment.assignment_generation_source = ''adle_composer_v1'')
    or (v_assignment.title = ''ADLE Base-word Family Pilot''
      and v_assignment.assignment_generation_source = ''adle_base_word_family_pilot_v1''))
  then raise exception ''adle_specialist_only_header_unrecognized''; end if;
  insert into public.adle_today_session_orchestrations(
    daily_assignment_id, child_id, parent_user_id, assignment_date,
    major_stage, review_generation_status, specialist_generation_status,
    specialist_started_at, session_completed_at
  ) values (
    v_assignment.id, v_assignment.child_id, v_assignment.parent_user_id,
    v_assignment.assignment_date,
    case when v_assignment.status = ''completed'' then ''session_complete''
      else ''specialist_lesson'' end,
    ''not_required'', ''ready'',
    case when v_assignment.status <> ''completed'' then clock_timestamp() else null end,
    case when v_assignment.status = ''completed'' then clock_timestamp() else null end
  ) on conflict (daily_assignment_id) do nothing;
  return jsonb_build_object(''ok'', true, ''adopted'', true,
    ''nextMajorStage'', case when v_assignment.status = ''completed''
      then ''session_complete'' else ''specialist_lesson'' end);
end;
$function$
';end if;end $es_dispatch$;
notify pgrst,'reload schema';



-- Apply original staging chain: 20261228122136_plural_es_workbook_band_review_source.sql

-- Extend the existing reviewed workbook source allowlist; retain fingerprint,
-- overview-review, idempotence and narrow metadata-only publication guards.
do $migration$
declare definition text; witness text := '(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'' and d.source_reference not like ''Reviewed -s workbook metadata:%'')';
begin
 select pg_get_functiondef('public.publish_reviewed_dictionary_workbook_bands(uuid,uuid)'::regprocedure) into definition;
 if position('Reviewed -es workbook metadata:%' in definition)=0 then
  if position(witness in definition)=0 then raise exception 'Unexpected workbook band publisher definition';end if;
  execute replace(definition,witness,'(d.source_reference not like ''Reviewed -ing workbook metadata:%'' and d.source_reference not like ''Reviewed -ed workbook metadata:%'' and d.source_reference not like ''Reviewed -s workbook metadata:%'' and d.source_reference not like ''Reviewed -es workbook metadata:%'')');
 end if;
end $migration$;
notify pgrst,'reload schema';



-- Apply original staging chain: 20261228122349_plural_es_family_context_key.sql

do $repair$
declare definition text;
begin
 select pg_get_functiondef('public.record_plural_es_workbook_family_dependencies_v2(uuid,timestamptz,jsonb,text,uuid,text)'::regprocedure) into definition;
 if position('plural_esingular_sort' in definition)>0 then
  execute replace(definition,'plural_esingular_sort','plural_singular_sort');
 elsif position('plural_singular_sort' in definition)=0 then raise exception 'Unexpected plural family context definition';
 end if;
end $repair$;
notify pgrst,'reload schema';


-- Preserve the latest live demand/source protections plus the new route.
CREATE OR REPLACE FUNCTION public.adle_persist_canonical_intake_r8b_delegate(p_child_id uuid, p_canonical_word_id uuid, p_micro_skill_key text, p_candidate_mapping_id uuid, p_canonical_mapping_id uuid, p_misspelling_normalized text, p_correct_spelling_normalized text, p_source_ref text, p_verified_on date, p_route_id text, p_route_version text, p_route_activation_id uuid DEFAULT NULL::uuid, p_release_manifest_id uuid DEFAULT NULL::uuid, p_release_manifest_sha256 text DEFAULT NULL::text, p_dependency_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(learning_item_id uuid, inserted boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_learning_item_id uuid;
  v_inserted boolean := false;
  v_candidate public.adle_canonical_intake_candidates%rowtype;
  v_existing_candidate public.adle_canonical_intake_candidates%rowtype;
  v_source public.parent_verified_spelling_candidate_mappings%rowtype;
  v_route_id text;
  v_route_version text;
  v_is_affix boolean := p_micro_skill_key like 'D4_MOR_SUFFIXES_%';
  v_is_base_word boolean := public.adle_micro_skill_owns_base_word_lab_v2(p_micro_skill_key);
  v_is_compound_word boolean := public.adle_micro_skill_owns_compound_word_lab_v2(p_micro_skill_key);
  v_is_release_specialist boolean := p_route_id in ('weak_vowel_word_lab','homophone_word_lab','ing_endings_word_lab','comparative_superlative_word_lab','latin_root_word_lab','greek_root_word_lab','irregular_past_word_lab','plural_s_word_lab','plural_es_word_lab');
begin
  perform pg_advisory_xact_lock(hashtextextended(
    p_child_id::text || ':' || p_canonical_word_id::text || ':' || p_micro_skill_key, 0
  ));
  select * into v_source from public.parent_verified_spelling_candidate_mappings c
  where c.id = p_candidate_mapping_id and c.child_id = p_child_id
    and c.misspelling_normalized = p_misspelling_normalized
    and c.correct_spelling_normalized = p_correct_spelling_normalized
    and public.adle_effective_pending_intake_skill_v1(c.id,p_micro_skill_key)
    and c.candidate_status = any(array['parent_local_promoted','global_canonical_promoted'])
  for update;
  if not found or num_nonnulls(v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end) <> 1 then
    raise exception 'canonical intake candidate identity is no longer approved';
  end if;

  if v_is_release_specialist then
    if not public.adle_release_specialist_intake_ready_v1(
      p_child_id,p_canonical_word_id,p_micro_skill_key,p_correct_spelling_normalized,
      p_route_id,p_route_version,p_route_activation_id,p_release_manifest_id,
      p_release_manifest_sha256,p_dependency_fingerprint)
      then raise exception 'specialist canonical intake release or word is not current and eligible'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
      where source_candidate_mapping_id=p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is distinct from p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id<>p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256<>p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint<>p_dependency_fingerprint)
      then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id:=p_route_id; v_route_version:=p_route_version;
  elsif v_is_compound_word then
    if p_route_id <> 'compound_word_lab' or p_route_version <> 'v2' then
      raise exception 'Compound Word candidate must request compound_word_lab:v2';
    end if;
    if p_route_activation_id is not null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Compound Word candidate requires exact environment-neutral release authority without activation';
    end if;
    if not public.adle_compound_word_release_is_intake_ready_v2(
      p_release_manifest_id, p_release_manifest_sha256, p_dependency_fingerprint,
      p_micro_skill_key, p_canonical_word_id, p_correct_spelling_normalized
    ) then raise exception 'Compound Word candidate is outside its exact published release authority'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id is not null
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'compound_word_lab'; v_route_version := 'v2';
  elsif v_is_base_word then
    if p_route_id <> 'base_word_lab' or p_route_version <> 'v2' then
      raise exception 'Base Word candidate must request base_word_lab:v2';
    end if;
    if p_route_activation_id is null or p_release_manifest_id is null
       or p_release_manifest_sha256 !~ '^[a-f0-9]{64}$'
       or p_dependency_fingerprint !~ '^[a-f0-9]{64}$' then
      raise exception 'Base Word candidate requires exact release and activation-revision authority';
    end if;
    perform 1
    from public.adle_route_activation_heads head
    join public.adle_route_activation_revisions revision on revision.id = head.current_revision_id
    join public.adle_curriculum_release_manifests release on release.id = revision.release_manifest_id
    join public.micro_skill_catalog skill on skill.micro_skill_key = revision.micro_skill_key
    where revision.id = p_route_activation_id
      and release.id = p_release_manifest_id
      and revision.activation_status = 'enabled'
      and revision.route_id = 'base_word_lab' and revision.route_version = 'v2'
      and revision.activation_route_key = 'base_word_family_v1'
      and revision.micro_skill_key = p_micro_skill_key
      and revision.release_manifest_sha256 = p_release_manifest_sha256
      and revision.dependency_fingerprint = p_dependency_fingerprint
      and release.release_manifest_sha256 = p_release_manifest_sha256
      and release.dependency_fingerprint = p_dependency_fingerprint
      and release.payload_version = 1
      and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
    for share of head, revision, release, skill;
    if not found or not public.adle_route_activation_revision_is_current_v2(
      p_route_activation_id, p_release_manifest_id,
      p_release_manifest_sha256, p_dependency_fingerprint
    ) then raise exception 'Base Word release authority is no longer current for new intake'; end if;
    if not exists (
      select 1
      from public.adle_curriculum_release_dependencies family_dependency
      join public.adle_curriculum_dependency_authorities family_authority
        on family_authority.id = family_dependency.authority_id
      join public.adle_curriculum_release_dependencies closure_dependency
        on closure_dependency.release_manifest_id = family_dependency.release_manifest_id
       and closure_dependency.micro_skill_key = family_dependency.micro_skill_key
       and closure_dependency.authority_type = 'teaching_dictionary_closure'
      join public.adle_teaching_dictionary_closure_words closure_word
        on closure_word.authority_id = closure_dependency.authority_id
       and closure_word.canonical_word_id = p_canonical_word_id
      where family_dependency.release_manifest_id = p_release_manifest_id
        and family_dependency.micro_skill_key = p_micro_skill_key
        and family_dependency.authority_type = 'family_membership'
        and exists (
          select 1
          from jsonb_array_elements(family_authority.semantic_projection->'families') family,
               jsonb_array_elements(family->'members') member
          where (member->>'canonicalWordId')::uuid = p_canonical_word_id
            and (member->>'assignmentEligible')::boolean
            and (
              (family_authority.schema_version = 1
                and family_authority.semantic_projection->>'schemaVersion' = '1'
                and member->>'memberRole' = 'authentic_target')
              or
              (family_authority.schema_version = 2
                and family_authority.semantic_projection->>'schemaVersion' = '2'
                and family_authority.semantic_projection->>'skillClusterKey' = 'D4_MOR_BASE_WORDS'
                and member->>'structuralRole' in ('base','family_member')
                and member->'applicableMicroSkillKeys' ? p_micro_skill_key)
            )
        )
        and exists (
          select 1 from public.adle_curriculum_release_dependencies teaching_dependency
          where teaching_dependency.release_manifest_id = p_release_manifest_id
            and teaching_dependency.micro_skill_key = p_micro_skill_key
            and teaching_dependency.authority_type = 'teaching_content'
        )
    ) and not public.adle_published_base_word_intake_member_ready(p_canonical_word_id,p_micro_skill_key,p_route_activation_id) then raise exception 'Base Word candidate lacks an exact release-bound reviewed family relationship'; end if;
    select * into v_existing_candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id = p_candidate_mapping_id for update;
    if found and v_existing_candidate.curriculum_release_manifest_id is not null and (
      v_existing_candidate.route_activation_revision_id <> p_route_activation_id
      or v_existing_candidate.curriculum_release_manifest_id <> p_release_manifest_id
      or v_existing_candidate.curriculum_release_manifest_sha256 <> p_release_manifest_sha256
      or v_existing_candidate.curriculum_dependency_fingerprint <> p_dependency_fingerprint
    ) then raise exception 'canonical intake candidate already retains different immutable release provenance'; end if;
    v_route_id := 'base_word_lab'; v_route_version := 'v2';
  else
    if not exists (
      select 1 from public.canonical_teaching_dictionary_words w
      where w.id = p_canonical_word_id and w.normalised_word = p_correct_spelling_normalized
        and w.row_status = 'active' and w.review_status = 'approved_for_first_exposure'
    ) then raise exception 'canonical intake target identity is no longer assignment-approved'; end if;
    if v_is_affix then
      if p_route_id <> 'dynamic_affix_word_lab' or p_route_version <> 'v3' then
        raise exception 'Dynamic Affix candidate must request dynamic_affix_word_lab:v3';
      end if;
      if not exists (
        select 1 from public.canonical_teaching_dictionary_suffix_profiles profile
        join public.canonical_teaching_dictionary_suffix_members member on member.suffix_profile_id = profile.id
        join public.micro_skill_catalog skill on skill.micro_skill_key = profile.micro_skill_key
        where profile.micro_skill_key = p_micro_skill_key and profile.production_enabled
          and profile.row_status = 'active' and profile.review_status = 'approved_for_first_exposure'
          and skill.mastery_domain_key = 'D4' and skill.is_active and skill.is_assignable
          and member.canonical_word_id = p_canonical_word_id and member.assignment_eligible
          and member.row_status = 'active' and member.review_status = 'approved_for_first_exposure'
      ) then raise exception 'Dynamic Affix candidate is not an exact production-ready profile member'; end if;
      v_route_id := 'dynamic_affix_word_lab'; v_route_version := 'v3';
    elsif p_micro_skill_key like 'D4_MOR_PREFIXES_%' then
      if p_route_id <> 'dynamic_prefix_word_lab' or p_route_version <> 'v2' then
        raise exception 'Dynamic Prefix candidate requested an invalid route';
      end if;
      v_route_id := 'dynamic_prefix_word_lab'; v_route_version := 'v2';
    else
      if p_route_id <> 'adle_word_level' or p_route_version <> 'v1' then
        raise exception 'generic candidate requested an invalid route';
      end if;
      v_route_id := 'adle_word_level'; v_route_version := 'v1';
    end if;
  end if;

  select item.id into v_learning_item_id from public.adle_learning_items item
  where item.child_id = p_child_id and item.canonical_word_id = p_canonical_word_id
    and item.micro_skill_key = p_micro_skill_key and item.row_status = 'active'
  order by item.intake_on desc, item.id limit 1;
  if v_learning_item_id is null then
    insert into public.adle_learning_items (
      child_id, canonical_word_id, micro_skill_key, item_status, source_kind,
      source_ref, source_attempt_text, reteach_priority, ejected_on, intake_on, row_status
    ) values (
      p_child_id, p_canonical_word_id, p_micro_skill_key, 'pending', 'verified_misspelling',
      p_source_ref, p_misspelling_normalized, false, null, p_verified_on, 'active'
    ) returning id into v_learning_item_id;
    v_inserted := true;
  end if;
  insert into public.adle_learning_item_sources (
    learning_item_id,parent_verified_candidate_mapping_id,canonical_mapping_id,
    misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,row_status
  ) values (
    v_learning_item_id,p_candidate_mapping_id,p_canonical_mapping_id,
    p_misspelling_normalized,p_correct_spelling_normalized,p_micro_skill_key,p_source_ref,'active'
  ) on conflict do nothing;

  insert into public.adle_canonical_intake_candidates (
    source_candidate_mapping_id, source_submission_id, source_adle_review_session_id, source_writing_sample_id, child_id,normalized_target_token,
    canonical_word_id,target_identity_status,route_id,route_version,micro_skill_key,
    candidate_state,blockers,readiness_fingerprint,last_evaluated_at,learning_item_id,
    activated_at,resolved_at,route_activation_revision_id,curriculum_release_manifest_id,
    curriculum_release_manifest_sha256,curriculum_dependency_fingerprint
  ) values (
    p_candidate_mapping_id, v_source.task_submission_id, v_source.source_adle_review_session_id, case when v_source.source_provenance = 'manual_writing_sample_parent_verified' then v_source.writing_sample_id end, p_child_id,lower(btrim(p_correct_spelling_normalized)),
    p_canonical_word_id,'established',v_route_id,v_route_version,p_micro_skill_key,
    'activated','[]'::jsonb,
    encode(extensions.digest(concat_ws(E'\x1f',p_candidate_mapping_id::text,p_canonical_mapping_id::text,
      p_canonical_word_id::text,p_micro_skill_key,v_route_id,v_route_version,
      coalesce(p_route_activation_id::text,''),coalesce(p_release_manifest_sha256,''),
      coalesce(p_dependency_fingerprint,'')),'sha256'),'hex'),
    timezone('utc',now()),v_learning_item_id,timezone('utc',now()),timezone('utc',now()),
    case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_sha256 else null end,
    case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_dependency_fingerprint else null end
  ) on conflict (source_candidate_mapping_id) do update set
    canonical_word_id=excluded.canonical_word_id,target_identity_status='established',
    route_id=excluded.route_id,route_version=excluded.route_version,micro_skill_key=excluded.micro_skill_key,
    candidate_state='activated',blockers='[]'::jsonb,readiness_fingerprint=excluded.readiness_fingerprint,
    last_evaluated_at=excluded.last_evaluated_at,next_retry_at=null,learning_item_id=excluded.learning_item_id,
    activated_at=coalesce(public.adle_canonical_intake_candidates.activated_at,excluded.activated_at),
    resolved_at=excluded.resolved_at,
    route_activation_revision_id=coalesce(public.adle_canonical_intake_candidates.route_activation_revision_id,excluded.route_activation_revision_id),
    curriculum_release_manifest_id=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_id,excluded.curriculum_release_manifest_id),
    curriculum_release_manifest_sha256=coalesce(public.adle_canonical_intake_candidates.curriculum_release_manifest_sha256,excluded.curriculum_release_manifest_sha256),
    curriculum_dependency_fingerprint=coalesce(public.adle_canonical_intake_candidates.curriculum_dependency_fingerprint,excluded.curriculum_dependency_fingerprint),
    lock_version=public.adle_canonical_intake_candidates.lock_version+1,updated_at=timezone('utc',now())
  returning * into v_candidate;

  update public.adle_canonical_intake_candidate_demands set link_status='resolved',
    resolved_at=timezone('utc',now()),updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and link_status='waiting';
  update public.adle_canonical_intake_demands demand set lifecycle_status='activated',
    notification_status='resolved',activated_at=coalesce(demand.activated_at,timezone('utc',now())),
    notification_resolved_at=coalesce(demand.notification_resolved_at,timezone('utc',now())),
    last_reconciled_at=timezone('utc',now()),last_reconciliation_outcome='all_waiting_candidates_activated',
    updated_at=timezone('utc',now())
  where demand.micro_skill_key=p_micro_skill_key
    and demand.lifecycle_status<>'superseded'
    and exists (select 1 from public.adle_canonical_intake_candidate_demands link
      where link.demand_id=demand.id and link.candidate_id=v_candidate.id and link.link_status='resolved')
    and not exists (select 1 from public.adle_canonical_intake_candidate_demands waiting
      where waiting.demand_id=demand.id and waiting.link_status='waiting');
  update public.adle_canonical_intake_reconciliation_queue set job_status='completed',
    completed_at=timezone('utc',now()),lease_owner=null,lease_expires_at=null,updated_at=timezone('utc',now())
  where candidate_id=v_candidate.id and job_status in ('pending','leased','retry');
  insert into public.adle_canonical_intake_events (candidate_id,event_type,actor_type,readiness_fingerprint,event_payload)
  values (v_candidate.id,'candidate_activated','reconciler',v_candidate.readiness_fingerprint,
    jsonb_build_object('learningItemId',v_learning_item_id,'inserted',v_inserted,
      'activationRevisionId',case when v_is_base_word or v_is_release_specialist then p_route_activation_id else null end,
      'releaseManifestId',case when v_is_base_word or v_is_compound_word or v_is_release_specialist then p_release_manifest_id else null end));
  return query select v_learning_item_id,v_inserted;
end;
$function$
;
alter table public.teaching_dictionary_plural_es_choices drop constraint if exists teaching_dictionary_plural_es_choices_staging_only;
alter table public.teaching_dictionary_plural_es_choices drop constraint if exists teaching_dictionary_plural_es_choices_environment_bound;
alter table public.teaching_dictionary_plural_es_choices add constraint teaching_dictionary_plural_es_choices_environment_bound check(environment_key in ('staging','production'));
alter table public.teaching_dictionary_plural_es_choice_heads drop constraint if exists teaching_dictionary_plural_es_choice_heads_staging_only;
alter table public.teaching_dictionary_plural_es_choice_heads drop constraint if exists teaching_dictionary_plural_es_choice_heads_environment_bound;
alter table public.teaching_dictionary_plural_es_choice_heads add constraint teaching_dictionary_plural_es_choice_heads_environment_bound check(environment_key in ('staging','production'));
CREATE OR REPLACE FUNCTION public.save_reviewed_plural_es_choice(p_word uuid, p_sense text, p_word_revision timestamp with time zone, p_base uuid, p_base_sense text, p_base_revision timestamp with time zone, p_family text, p_word_facts jsonb, p_base_facts jsonb, p_meaning_activity text, p_singular_sort boolean, p_environment text, p_actor uuid, p_source text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare ws record;bs record;spelling text;base_spelling text;fingerprint text;relation uuid;choice uuid;
begin
 if (p_environment is null or p_environment not in ('staging','production')) or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  or nullif(btrim(p_source),'') is null or p_singular_sort is null
  or p_meaning_activity is distinct from 'match_only'
 then raise exception 'PLURAL_REVIEW_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_es_word_lab:v1:current-review',0));
 perform pg_advisory_xact_lock(hashtextextended('plural-review:'||p_word::text||':'||p_sense,0));
 select * into ws from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 select * into bs from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_base for share;
 if ws.canonical_word_id is null or bs.canonical_word_id is null
  or ws.reviewed_at is distinct from p_word_revision or bs.reviewed_at is distinct from p_base_revision
 then raise exception 'PLURAL_FACTS_CHANGED';end if;
 if not exists(select 1 from jsonb_array_elements(ws.sense_set->'senses') s where s->>'id'=p_sense and s->>'partOfSpeech'='noun')
  or not exists(select 1 from jsonb_array_elements(bs.sense_set->'senses') s where s->>'id'=p_base_sense and s->>'partOfSpeech'='noun')
 then raise exception 'PLURAL_SELECTED_NOUN_MEANINGS_REQUIRED';end if;
 select normalised_word into spelling from public.canonical_teaching_dictionary_words where id=p_word and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 select normalised_word into base_spelling from public.canonical_teaching_dictionary_words where id=p_base and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure';
 if spelling is null or base_spelling is null or spelling is distinct from base_spelling||'es'
  or (base_spelling !~ '(s|sh|ch|x|z)$' or base_spelling in ('quiz','fez'))
  or p_word_facts->>'senseId' is distinct from p_sense or p_base_facts->>'senseId' is distinct from p_base_sense
  or not public.adle_ed_dictionary_facts_current_v1(p_word,spelling,p_word_facts)
  or not public.adle_ed_dictionary_facts_current_v1(p_base,base_spelling,p_base_facts)
 then raise exception 'PLURAL_COMPLETE_CANONICAL_BASE_AND_TARGET_REQUIRED';end if;
 -- A complete noun base may derive from a verb or a deeper noun family.
 -- Require actual selected-sense memberships, rather than guessing by spelling
 -- or imposing a noun-only family anchor on descendant/immigrant.
 if not exists(select 1 from public.teaching_dictionary_families_with_current_meaning where family_key=p_family and is_current_family and review_status='approved')
  or exists(select 1 from (values(p_word,p_sense),(p_base,p_base_sense)) required(word_id,sense)
   where not (required.word_id=p_base and exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=p_family and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=p_base and f.canonical_base_sense_id=p_base_sense))
   and not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm
    join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=fm.canonical_word_id and ma.sense_id=fm.sense_id
    where fm.canonical_word_id=required.word_id and fm.sense_id=required.sense and fm.family_key=p_family))
 then raise exception 'PLURAL_REVIEWED_FAMILY_MEMBERSHIPS_REQUIRED';end if;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',p_word,'sense',p_sense,'base',p_base,'baseSense',p_base_sense,'family',p_family,'wordFacts',p_word_facts,'baseFacts',p_base_facts));
 insert into public.teaching_dictionary_plural_form_versions(canonical_word_id,sense_id,base_word_id,base_sense_id,grammatical_form,family_key,word_facts,base_facts,source_fingerprint,reviewed_by,source_reference)
 values(p_word,p_sense,p_base,p_base_sense,'regular_es_plural',p_family,p_word_facts,p_base_facts,fingerprint,p_actor,p_source) on conflict(source_fingerprint) do nothing;
 select id into relation from public.teaching_dictionary_plural_form_versions where source_fingerprint=fingerprint;
 fingerprint:=public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('relationship',relation,'environment',p_environment,'meaningActivity',p_meaning_activity,'singularSortEligible',p_singular_sort));
 insert into public.teaching_dictionary_plural_es_choices(environment_key,relationship_id,meaning_activity,singular_sort_eligible,source_fingerprint,reviewed_by)
 values(p_environment,relation,p_meaning_activity,p_singular_sort,fingerprint,p_actor) on conflict(source_fingerprint) do nothing;
 select id into choice from public.teaching_dictionary_plural_es_choices where source_fingerprint=fingerprint;
 insert into public.teaching_dictionary_plural_es_choice_heads(environment_key,canonical_word_id,sense_id,choice_id)
 values(p_environment,p_word,p_sense,choice) on conflict(environment_key,canonical_word_id,sense_id) do update
 set choice_id=excluded.choice_id,revision=teaching_dictionary_plural_es_choice_heads.revision+1
 where teaching_dictionary_plural_es_choice_heads.choice_id is distinct from excluded.choice_id;
 return choice;
end $function$
;
CREATE OR REPLACE FUNCTION public.adle_plural_es_word_current_v1(w jsonb, p_environment text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_environment in ('staging','production') and w->>'meaningActivity'='match_only' and public.adle_plural_es_word_valid_v1(w)
 and public.adle_ed_dictionary_facts_current_v1((w->>'canonicalWordId')::uuid,w->>'word',w->'facts')
 and public.adle_ed_dictionary_facts_current_v1((w->>'baseCanonicalWordId')::uuid,w->>'base',w->'baseFacts')
 and exists(select 1 from public.teaching_dictionary_plural_form_versions r join public.teaching_dictionary_current_plural_es_choices c on c.relationship_id=r.id
  where r.id=(w->>'relationshipId')::uuid and r.canonical_word_id=(w->>'canonicalWordId')::uuid and r.sense_id=w->>'senseId'
   and r.base_word_id=(w->>'baseCanonicalWordId')::uuid and r.base_sense_id=w->>'baseSenseId' and r.family_key=w->>'familyKey'
   and r.word_facts=w->'facts' and r.base_facts=w->'baseFacts' and c.environment_key=p_environment
   and c.meaning_activity=w->>'meaningActivity' and c.singular_sort_eligible=(w->>'singularSortEligible')::boolean and 'plural-choice:'||c.id::text=w->>'approvalRef')
 and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'canonicalWordId')::uuid and ma.sense_id=w->>'senseId' where fm.canonical_word_id=(w->>'canonicalWordId')::uuid and fm.sense_id=w->>'senseId' and fm.family_key=w->>'familyKey')
 and (exists(select 1 from public.teaching_dictionary_families_with_current_meaning f where f.family_key=w->>'familyKey' and f.is_current_family and f.review_status='approved' and f.canonical_base_word_id=(w->>'baseCanonicalWordId')::uuid and f.canonical_base_sense_id=w->>'baseSenseId') or exists(select 1 from public.teaching_dictionary_current_sense_family_memberships fm join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and ma.sense_id=w->>'baseSenseId' where fm.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and fm.sense_id=w->>'baseSenseId' and fm.family_key=w->>'familyKey'))
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'canonicalWordId')::uuid and s->>'id'=w->>'senseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and s->>'id'=w->>'baseSenseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key=p_environment and b.canonical_word_id=(w->>'canonicalWordId')::uuid and b.micro_skill_key='D4_INF_PLURALS_ES' and b.sense_id=w->>'senseId')
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=p_environment and e.canonical_word_id=(w->>'canonicalWordId')::uuid and e.micro_skill_key='D4_INF_PLURALS_ES')
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.micro_skill_key='D4_INF_PLURALS_ES' and d.action='deassign');
$function$
;
CREATE OR REPLACE FUNCTION public.publish_adle_plural_es_package_v2(p_package jsonb, p_package_file_sha256 text, p_published_by text, p_environment text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
 if p_environment is null or p_environment not in ('staging','production') then raise exception 'PLURAL_PUBLICATION_ENVIRONMENT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment||':plural_es_word_lab:v1:current-review',0));
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' or public.adle_generic_snapshot_json_sha256_v1(p_package) is distinct from p_package_file_sha256
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'plural_es_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'plural_es_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>1
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>1
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('plural_es_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='plural_es_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_plural_es_word_current_v1(w,p_environment) then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' and a->'semanticProjection' is distinct from '{"schemaVersion":1,"microSkillKey":"D4_INF_PLURALS_ES","teachingVersion":1,"readingContentVersion":"plural_es_reading_v1","stageSequence":["teaching","sort","match","archery","cover","dictation","reflection"],"reflectionPrompt":"What will help you remember how to make these nouns plural?"}'::jsonb then raise exception 'PLURAL_CODED_TEACHING_VERSION_REQUIRED';end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  select value into strict a from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
  select value into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='plural_es_word_members';
  select value into strict s from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_content';
  if a#>>'{semanticProjection,capability}' is distinct from 'plural_es_selected_noun_word_and_sentence_audio' or a#>'{semanticProjection,words}' is distinct from (select jsonb_agg(jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseSenseId',closure.member->'baseSenseId','baseFacts',closure.member->'baseFacts') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)) then raise exception 'past exact canonical closure required';end if;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'plural_es_word_lab','v1','plural_es_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' is distinct from 'D4_INF_PLURALS_ES'
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['plural_es_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $function$
;
CREATE OR REPLACE FUNCTION public.adle_plural_es_issued_finish_authority_v1(p_metadata jsonb, p_child uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select p_child is not null
 and public.adle_incomplete_assignment_runtime_policy_v2((p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid)='allow_existing'
 and exists(select 1 from public.adle_route_activation_revisions issued
   join public.adle_curriculum_release_manifests release on release.id=issued.release_manifest_id
   where issued.id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
    and issued.release_manifest_id=(p_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
    and issued.release_manifest_sha256=p_metadata#>>'{curriculumRelease,releaseManifestSha256}'
    and issued.dependency_fingerprint=p_metadata#>>'{curriculumRelease,dependencyFingerprint}'
    and release.release_manifest_sha256=issued.release_manifest_sha256 and release.dependency_fingerprint=issued.dependency_fingerprint
    and issued.environment_key in ('staging','production') and issued.route_id='plural_es_word_lab' and issued.route_version='v1'
    and issued.activation_route_key='plural_es_word_lab:v1' and issued.micro_skill_key='D4_INF_PLURALS_ES'
    and issued.activation_status='enabled' and issued.readiness_report->>'schemaVersion'='1'
    and issued.readiness_report->>'emergencyDisableAvailable'='true'
    and ((issued.environment_key='production' and issued.readiness_report->'scope'='{"kind":"all_eligible"}'::jsonb)
      or (issued.readiness_report#>>'{scope,kind}'='child_allowlist'
        and jsonb_typeof(issued.readiness_report#>'{scope,childIds}')='array'
        and issued.readiness_report#>'{scope,childIds}' ? p_child::text)));
$function$
;
CREATE OR REPLACE FUNCTION public.assert_adle_plural_es_assignment_v1(p_snapshot jsonb, p_metadata jsonb, p_items jsonb, p_child uuid, p_parent uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
 
  if not public.adle_plural_es_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'plural_es_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(r.environment_key||':plural_es_word_lab:v1:current-review',0));
  if r.route_id<>'plural_es_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='plural_es_word_members';
  if members is null then raise exception 'past published pool missing';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not public.adle_plural_es_word_current_v1(w,r.environment_key) then raise exception 'PLURAL_CURRENT_SELECTION_CHANGED';end if;
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  if r.environment_key not in ('staging','production') or p_snapshot#>>'{payload,resolvedLesson,teachingContentVersion}' is distinct from 'plural_es_reading_v1' or not exists(select 1 from public.children c where c.id=p_child and c.parent_user_id=p_parent and not c.is_archived) then raise exception 'PLURAL_ASSIGNMENT_SCOPE_INVALID';end if;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_ES' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,pluralActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $function$
;
CREATE OR REPLACE FUNCTION public.record_plural_es_workbook_family_dependencies_v2(p_word uuid, p_expected_reviewed_at timestamp with time zone, p_dependencies jsonb, p_file_hash text, p_actor uuid, p_environment text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare item jsonb;analysis record;part jsonb;revision timestamptz;dictionary_only boolean;n integer:=0;
begin
 if p_environment is null or p_environment not in ('staging','production') or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or coalesce(p_file_hash,'')!~'^[a-f0-9]{64}$' or jsonb_typeof(p_dependencies) is distinct from 'array'
  or jsonb_array_length(p_dependencies)>20
  or not exists(select 1 from public.micro_skill_catalog where micro_skill_key='D4_INF_PLURALS_ES' and is_active and is_assignable)
 then raise exception 'PLURAL_FAMILY_REQUEST_SCOPE_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended('plural-family-dependencies:'||p_word::text,0));
 select reviewed_at into revision from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word for share;
 if revision is null or revision is distinct from p_expected_reviewed_at then raise exception 'PLURAL_FAMILY_SOURCE_CHANGED';end if;
 for item in select value from jsonb_array_elements(p_dependencies) loop
  if jsonb_typeof(item#>'{context,dictionaryOnly}') is distinct from 'boolean' then raise exception 'PLURAL_FAMILY_ROLE_REQUIRED';end if;
  dictionary_only:=(item#>>'{context,dictionaryOnly}')::boolean;
  select * into analysis from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=item->>'senseId';
  select value into part from jsonb_array_elements(analysis.morphology_parts) where value->>'id'=item->>'componentPartId' and value->>'kind' in ('base','root');
  if analysis.id is null or part is null or (not dictionary_only and not exists(
   select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') sense
   where ss.canonical_word_id=p_word and sense->>'id'=item->>'senseId' and sense->>'partOfSpeech'='noun'))
   or (not dictionary_only and (nullif(item#>>'{context,pluralFacts,plural_teaching_base}','') is null
    or item#>>'{context,pluralFacts,plural_meaning_activity}' is distinct from 'match_only'
    or coalesce(item#>>'{context,pluralFacts,plural_singular_sort}','') not in ('Yes','No')))
  then raise exception 'PLURAL_FAMILY_PART_OR_LESSON_CHOICE_INVALID';end if;
  insert into public.teaching_dictionary_family_dependencies(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id,base_form,base_kind,expected_meaning,expected_morphology_id,expected_reviewed_at,context,reviewed_by)
  values(p_environment,'D4_INF_PLURALS_ES',p_word,item->>'senseId',part->>'id',lower(part->>'sourceText'),case when part->>'kind'='root' then 'bound_root' else 'free_base' end,part->>'gloss',analysis.id,revision,
   (item->'context')||jsonb_build_object('nativeWorkbookFileHash',p_file_hash),p_actor)
  on conflict(environment_key,micro_skill_key,canonical_word_id,sense_id,component_part_id) do update
   set expected_morphology_id=excluded.expected_morphology_id,expected_reviewed_at=excluded.expected_reviewed_at,base_form=excluded.base_form,base_kind=excluded.base_kind,expected_meaning=excluded.expected_meaning,
    context=excluded.context,reviewed_by=excluded.reviewed_by,
    confirmed_family_key=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.confirmed_family_key else null end,
    status=case when teaching_dictionary_family_dependencies.expected_morphology_id=excluded.expected_morphology_id and teaching_dictionary_family_dependencies.expected_meaning=excluded.expected_meaning then teaching_dictionary_family_dependencies.status else 'waiting' end,
    updated_at=clock_timestamp();
  n:=n+1;
 end loop;
 return n;
end $function$
;
CREATE OR REPLACE FUNCTION adle_governed_private.publish_activate_plural_es_checked(p_package jsonb, p_package_file_sha256 text, p_expected_heads jsonb, p_readiness_report jsonb, p_actor uuid, p_environment_key text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare release_id uuid;release_sha text;skill text;head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'PLURAL_PUBLICATION_REQUIRES_SERVICE_ROLE';end if;
 if p_environment_key is null or p_environment_key not in ('staging','production') or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>1 or not p_expected_heads ?& array['D4_INF_PLURALS_ES']
  or p_readiness_report->>'schemaVersion' is distinct from '1' or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true'
  then raise exception 'PLURAL_PUBLICATION_SCOPE_INVALID';end if;
 if p_environment_key='production' then
  if p_readiness_report->'scope' is distinct from '{"kind":"all_eligible"}'::jsonb then raise exception 'PLURAL_PRODUCTION_SCOPE_INVALID';end if;
 else
  if p_readiness_report#>>'{scope,kind}' is distinct from 'child_allowlist' or jsonb_typeof(p_readiness_report#>'{scope,childIds}') is distinct from 'array'
    or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
    or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived))
    then raise exception 'PLURAL_STAGING_SCOPE_INVALID';end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_environment_key||':plural_es_word_lab:v1:shared',0));
 release_id:=public.publish_adle_plural_es_package_v2(p_package,p_package_file_sha256,p_actor::text,p_environment_key);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 foreach skill in array array['D4_INF_PLURALS_ES'] loop
  select current_revision_id into head from public.adle_route_activation_heads where environment_key=p_environment_key and route_id='plural_es_word_lab' and route_version='v1' and micro_skill_key=skill for update;
  if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
  if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'ed shared activation changed; review the current preview';end if;
  perform public.set_adle_route_activation_revision_v2(release_sha,skill,p_environment_key,'enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed regular plural lesson');
 end loop;
 return release_id;
end; $function$
;
CREATE OR REPLACE FUNCTION public.adle_release_specialist_intake_ready_v1(p_child_id uuid, p_word_id uuid, p_skill text, p_word text, p_route_id text, p_route_version text, p_activation_id uuid, p_release_id uuid, p_release_sha text, p_dependency_sha text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  r public.adle_route_activation_revisions%rowtype;
  m public.adle_curriculum_release_manifests%rowtype;
  w public.canonical_teaching_dictionary_words%rowtype;
  required_types text[];
  member_type text;
  member_projection jsonb;
  c public.teaching_dictionary_route_content_versions%rowtype;
  publication public.adle_weak_vowel_content_publications%rowtype;
begin
  if p_route_id not in ('weak_vowel_word_lab','homophone_word_lab','ing_endings_word_lab','comparative_superlative_word_lab','latin_root_word_lab','greek_root_word_lab','irregular_past_word_lab','plural_s_word_lab','plural_es_word_lab')
    or p_route_version <> (case when p_route_id='homophone_word_lab' then 'v2' else 'v1' end)
    or p_activation_id is null or p_release_id is null
    or coalesce(p_release_sha,'') !~ '^[a-f0-9]{64}$'
    or coalesce(p_dependency_sha,'') !~ '^[a-f0-9]{64}$' then return false; end if;
  select * into r from public.adle_route_activation_revisions where id=p_activation_id;
  select * into m from public.adle_curriculum_release_manifests where id=p_release_id;
  if r.id is null or m.id is null or r.release_manifest_id<>m.id
    or r.route_id<>p_route_id or r.route_version<>p_route_version or r.micro_skill_key<>p_skill
    or r.activation_route_key<>p_route_id||':'||p_route_version
    or r.activation_status<>'enabled' or m.route_id<>p_route_id or m.route_version<>p_route_version
    or m.activation_route_key<>r.activation_route_key
    or m.payload_version<>(case when p_route_id='homophone_word_lab' then 2 else 1 end)
    or m.release_manifest_sha256<>p_release_sha or m.dependency_fingerprint<>p_dependency_sha
    or r.release_manifest_sha256<>p_release_sha or r.dependency_fingerprint<>p_dependency_sha
    or not public.adle_route_activation_revision_is_current_v2(
      p_activation_id,p_release_id,p_release_sha,p_dependency_sha)
    or not public.adle_release_activation_allows_child_v2(p_activation_id,p_child_id)
    then return false; end if;
  select * into w from public.canonical_teaching_dictionary_words where id=p_word_id;
  if w.id is null or w.normalised_word<>p_word or w.row_status<>'active'
    or w.review_status<>'approved_for_first_exposure' or w.dialect_code<>'en-GB'
    or exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
      where d.environment_key=r.environment_key and d.micro_skill_key=p_skill
        and d.canonical_word_id=p_word_id and d.action='deassign') then return false; end if;

  if p_route_id='greek_root_word_lab' then
    if p_skill<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=r.environment_key and e.micro_skill_key=p_skill and e.canonical_word_id=p_word_id) then return false;end if;
    return exists(select 1 from jsonb_array_elements(public.adle_greek_release_context_v1(p_release_id,true)#>'{closure,words}') word
      where word->>'canonicalWordId'=p_word_id::text and word->>'spelling'=w.display_word and word->>'partOfSpeech'<>'root');
  end if;
  if p_route_id='irregular_past_word_lab' then
    if p_skill is distinct from 'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST'
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key='D4_INF_PAST_TENSE_ED')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array['irregular_past_word_members','teaching_content','teaching_dictionary_closure'];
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
        and d.authority_type='irregular_past_word_members';
    return exists(select 1 from jsonb_array_elements(member_projection->'words') member
      where member->>'canonicalWordId'=p_word_id::text and member->>'word'=w.display_word
        and public.adle_irregular_past_word_current_v1(member,r.environment_key)
        and exists(select 1 from public.adle_curriculum_release_dependencies d
          join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
          lateral jsonb_array_elements(a.semantic_projection->'words') closure
          where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
            and d.authority_type='teaching_dictionary_closure'
            and closure->>'canonicalWordId'=p_word_id::text
            and closure->>'senseId'=member->>'senseId' and closure->'facts'=member->'facts'
            and closure->>'baseCanonicalWordId'=member->>'baseCanonicalWordId'
            and closure->'baseFacts'=member->'baseFacts'));
  end if;
  if p_route_id='plural_s_word_lab' then
    if r.environment_key not in ('staging','production') or p_skill is distinct from 'D4_INF_PLURALS_S'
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
  if p_route_id='plural_es_word_lab' then
    if r.environment_key not in ('staging','production') or p_skill is distinct from 'D4_INF_PLURALS_ES'
      or not exists(select 1 from public.micro_skill_catalog skill
        where skill.micro_skill_key=p_skill and skill.is_active and skill.is_assignable
          and skill.skill_cluster_key='D4_INF_PLURALS')
      or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e
        where e.environment_key=r.environment_key and e.micro_skill_key=p_skill
          and e.canonical_word_id=p_word_id)
      then return false; end if;
    required_types := array['plural_es_word_members','teaching_content','teaching_dictionary_closure'];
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
        and d.authority_type='plural_es_word_members';
    return exists(select 1 from jsonb_array_elements(member_projection->'words') member
      where member->>'canonicalWordId'=p_word_id::text and member->>'word'=w.display_word
        and public.adle_plural_es_word_current_v1(member,r.environment_key)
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
  required_types:=case p_route_id
    when 'weak_vowel_word_lab' then array['weak_vowel_lesson_content']
    when 'homophone_word_lab' then array['homophone_lesson_content']
    when 'latin_root_word_lab' then array['family_membership','teaching_content','teaching_dictionary_closure']
    when 'ing_endings_word_lab' then array['ing_word_members','teaching_content','teaching_dictionary_closure']
    else array['adjective_degree_families','teaching_content','teaching_dictionary_closure'] end;
  if (select count(*) from public.adle_curriculum_release_dependencies d
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill)<>array_length(required_types,1)
    or exists(select 1 from unnest(required_types) expected(kind)
      where (select count(*) from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill
          and d.authority_type=expected.kind and a.authority_type=d.authority_type
          and a.authority_key=d.authority_key and a.schema_version=d.authority_schema_version
          and a.semantic_fingerprint=d.semantic_fingerprint
          and (case when p_route_id='latin_root_word_lab' then public.adle_weak_vowel_json_sha256_v1(a.semantic_projection) else public.adle_generic_snapshot_json_sha256_v1(a.semantic_projection) end)=d.semantic_fingerprint
          and a.semantic_projection->>'microSkillKey'=p_skill)<>1)
    then return false; end if;

  if p_route_id='weak_vowel_word_lab' then
    select * into publication from public.adle_weak_vowel_content_publications p
      where p.canonical_word_id=p_word_id and p.micro_skill_key=p_skill
      order by p.published_at desc,p.content_version_id desc limit 1;
    if publication.content_version_id is null then return false; end if;
    select * into c from public.teaching_dictionary_route_content_versions
      where id=publication.content_version_id;
    return c.id is not null and c.canonical_word_id=p_word_id
      and c.micro_skill_key=p_skill and c.route_id=p_route_id and c.route_version=p_route_version
      and publication.content_sha256=encode(extensions.digest(convert_to(c.content::text,'UTF8'),'sha256'),'hex')
      and c.content->>'wordMeaning'= (select definition from public.teaching_dictionary_definition_versions
        where canonical_word_id=p_word_id and route_id is null order by published_at desc,id desc limit 1)
      and publication.dictionary_fingerprint=public.teaching_dictionary_route_dictionary_fingerprint(p_word_id)
      and publication.source_fingerprint=c.content#>>'{content,weakVowel,sourceFingerprint}'
      and publication.word_audio_sha256=c.content#>>'{content,weakVowel,wordRecording,sha256}'
      and publication.sentence_audio_sha256=c.content#>>'{content,weakVowel,sentenceRecording,sha256}'
      and c.content#>>'{content,weakVowel,activityEligibility,dinner,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,detective,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,memoryLock,status}'='ready'
      and c.content#>>'{content,weakVowel,activityEligibility,dictation,status}'='ready';
  end if;

  if p_route_id='latin_root_word_lab' then
    if (p_skill is null or p_skill not in('D4_MOR_ROOTS_COMMON_LATIN_ROOTS','D4_MOR_ROOTS_COMMON_GREEK_ROOTS')) then return false; end if;
    select a.semantic_projection into member_projection
      from public.adle_curriculum_release_dependencies d
      join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
      where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='teaching_dictionary_closure';
    if member_projection->>'microSkillKey' is distinct from p_skill or not public.adle_root_projection_language_valid_v1(member_projection) or member_projection->>'routeId' is distinct from 'latin_root_word_lab'
      or member_projection->>'schemaVersion' is distinct from '1'
      or member_projection->>'dictionaryFingerprint' is distinct from public.adle_weak_vowel_json_sha256_v1(member_projection->'dictionary')
      or exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,families}') f
        where not public.adle_root_origin_matches_v1(f->>'origin',p_skill) or f->>'reviewStatus'<>'approved')
      or not exists(select 1 from public.adle_curriculum_release_dependencies d
        join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
        where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type='family_membership'
          and a.semantic_projection->'families'=member_projection#>'{dictionary,families}')
      then return false; end if;
    if member_projection->>'selectionMode'='reviewed_subset' then
      if member_projection->>'reviewEnvironment' is distinct from r.environment_key
        or not public.adle_latin_root_reviewed_subset_content_current_v1(member_projection) then return false; end if;
    elsif member_projection->'dictionary' is distinct from public.adle_latin_root_dictionary_v1(
      array(select f->>'familyKey' from jsonb_array_elements(member_projection#>'{dictionary,families}') f)) then return false;
    end if;
    return exists(select 1 from jsonb_array_elements(member_projection#>'{dictionary,words}') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'spelling'=w.display_word
        and v->>'partOfSpeech'<>'root');
  end if;

  member_type:=case p_route_id when 'homophone_word_lab' then 'homophone_lesson_content'
    when 'ing_endings_word_lab' then 'ing_word_members' else 'adjective_degree_families' end;
  select a.semantic_projection into member_projection
    from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id
    where d.release_manifest_id=p_release_id and d.micro_skill_key=p_skill and d.authority_type=member_type;
  if p_route_id='homophone_word_lab' then
    return exists(select 1 from jsonb_array_elements(member_projection->'canonicalWords') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'word'=w.display_word);
  elsif p_route_id='ing_endings_word_lab' then
    return exists(select 1 from jsonb_array_elements(member_projection->'words') v
      where v->>'canonicalWordId'=p_word_id::text and v->>'word'=w.display_word
        and v->>'microSkillKey'=p_skill);
  end if;
  return exists(select 1 from jsonb_array_elements(member_projection->'families') family,
    jsonb_array_elements(family->'words') v
    where family->>'microSkillKey'=p_skill and v->>'canonicalWordId'=p_word_id::text
      and v->>'word'=w.display_word);
exception when others then return false;
end $function$
;
insert into supabase_migrations.schema_migrations(version,name,statements) values('20261228121459','plural_es_staging_native_route',array['-- Original chain executed atomically: 20261228121459_plural_es_staging_native_route.sql; sha256=6cbd87393fafae287eee9251aa74dccd3f87a5ef4b921582ce5704beda53078b']) on conflict(version) do nothing;
insert into supabase_migrations.schema_migrations(version,name,statements) values('20261228122136','plural_es_workbook_band_review_source',array['-- Original chain executed atomically: 20261228122136_plural_es_workbook_band_review_source.sql; sha256=de81d6bc28fc32f5c5e449b71e8c2c5a984a6629406eba9c858c810037c8aba3']) on conflict(version) do nothing;
insert into supabase_migrations.schema_migrations(version,name,statements) values('20261228122349','plural_es_family_context_key',array['-- Original chain executed atomically: 20261228122349_plural_es_family_context_key.sql; sha256=94b4a4767a1b0f749eca3ddf5697e47140a121b3775dcf954d6873feab3844df']) on conflict(version) do nothing;
notify pgrst,'reload schema';
commit;
