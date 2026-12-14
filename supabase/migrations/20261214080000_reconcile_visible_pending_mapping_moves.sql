begin;

-- Exact visible mapping approval may move an unactivated intake even while
-- the old skill stays active. Original retired-skill API remains restricted.
create function public.adle_reclassify_visible_pending_intake_v1(
  p_source_id uuid, p_new_skill text, p_resolver_mapping_id uuid,
  p_actor_user_id uuid, p_reason text, p_environment_key text default 'production'
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare
  source public.parent_verified_spelling_candidate_mappings%rowtype;
  candidate public.adle_canonical_intake_candidates%rowtype;
  word public.canonical_teaching_dictionary_words%rowtype;
  prior public.adle_pending_intake_skill_reclassifications%rowtype;
  receipt_id uuid;
  word_count integer;
  old_demand record;
begin
  if p_environment_key not in ('local','staging','production') then raise exception 'Invalid intake environment'; end if;
  if p_actor_user_id is null then raise exception 'Approved mapping actor is required'; end if;
  if length(btrim(coalesce(p_reason,'')))<12 then raise exception 'Reclassification requires an audit reason'; end if;
  select * into source from public.parent_verified_spelling_candidate_mappings where id=p_source_id for update;
  if source.id is null or source.candidate_status not in ('parent_local_promoted','global_canonical_promoted')
    then raise exception 'Source is not an approved pending spelling candidate'; end if;
  select * into prior from public.adle_pending_intake_skill_reclassifications
    where source_candidate_mapping_id=p_source_id;
  if prior.id is not null then
    if prior.new_micro_skill_key<>p_new_skill or prior.resolver_mapping_id<>p_resolver_mapping_id
      then raise exception 'Pending intake has a different reclassification receipt'; end if;
    return prior.id;
  end if;
  select * into candidate from public.adle_canonical_intake_candidates
    where source_candidate_mapping_id=p_source_id for update;
  if candidate.id is null or candidate.candidate_state not in ('queued','pending_mapping','pending_content','error_retryable')
    or candidate.learning_item_id is not null or candidate.activated_at is not null
    then raise exception 'Only unactivated pending intake can be reclassified'; end if;
  if source.micro_skill_key=p_new_skill then raise exception 'Source already uses this micro-skill'; end if;
  select count(*) into word_count from public.canonical_teaching_dictionary_words
    where normalised_word=source.correct_spelling_normalized and row_status='active';
  if word_count<>1 then raise exception 'Canonical word identity is not singular'; end if;
  select * into word from public.canonical_teaching_dictionary_words
    where normalised_word=source.correct_spelling_normalized and row_status='active'
      and review_status='approved_for_first_exposure';
  if word.id is null then raise exception 'Approved canonical word is missing'; end if;
  if exists(select 1 from public.teaching_dictionary_pair_latest_decisions
    where environment_key=p_environment_key and canonical_word_id=word.id
      and micro_skill_key=p_new_skill and action='deassign')
    then raise exception 'New word-skill relationship was deassigned'; end if;
  if not exists(select 1 from public.micro_skill_catalog
    where micro_skill_key=p_new_skill and is_active and is_assignable)
    then raise exception 'Replacement skill is not active and assignable'; end if;
  if (select count(*) from public.spelling_canonical_mappings m
    where m.mapping_status='active' and m.resolver_visibility_status='visible'
      and m.misspelling_normalized=source.misspelling_normalized
      and m.correct_spelling_normalized=source.correct_spelling_normalized
      and m.dialect_code in ('en-GB','en_gb')
      and m.normalization_version='spelling_normalize_v1')<>1
    then raise exception 'Visible exact mapping is ambiguous'; end if;
  if not exists(select 1 from public.spelling_canonical_mappings mapping
    where mapping.id=p_resolver_mapping_id and mapping.mapping_status='active'
      and mapping.resolver_visibility_status='visible' and mapping.micro_skill_key=p_new_skill
      and mapping.misspelling_normalized=source.misspelling_normalized
      and mapping.correct_spelling_normalized=source.correct_spelling_normalized
      and mapping.dialect_code in ('en-GB','en_gb') and mapping.normalization_version='spelling_normalize_v1'
      and exists(select 1 from public.spelling_canonical_mapping_events event
        where event.mapping_id=mapping.id and event.event_type='resolver_visibility_enabled'
          and event.new_resolver_visibility_status='visible'))
    then raise exception 'Exact approved resolver mapping is missing'; end if;
  select * into prior from public.adle_pending_intake_skill_reclassifications
    where source_candidate_mapping_id=p_source_id;
  if prior.id is not null then
    if prior.new_micro_skill_key<>p_new_skill or prior.resolver_mapping_id<>p_resolver_mapping_id
      then raise exception 'Pending intake has a different reclassification receipt'; end if;
    return prior.id;
  end if;
  insert into public.adle_pending_intake_skill_reclassifications
    (source_candidate_mapping_id,canonical_word_id,old_micro_skill_key,new_micro_skill_key,
      resolver_mapping_id,actor_user_id,reason)
  values (p_source_id,word.id,source.micro_skill_key,p_new_skill,p_resolver_mapping_id,
    p_actor_user_id,btrim(p_reason)) returning id into receipt_id;
  -- The candidate remains queued until the normal readiness evaluator names
  -- its current content blocker.  It retains its source and first-seen date.
  update public.adle_canonical_intake_candidates set micro_skill_key=p_new_skill,
    candidate_state='queued',blockers='[]'::jsonb,readiness_fingerprint='not_evaluated',
    updated_at=timezone('utc',now()),lock_version=lock_version+1 where id=candidate.id;
  update public.adle_canonical_intake_candidate_demands set link_status='superseded',
    resolved_at=timezone('utc',now()),updated_at=timezone('utc',now())
    where candidate_id=candidate.id and link_status='waiting';
  for old_demand in select demand.id from public.adle_canonical_intake_demands demand
    where demand.micro_skill_key=source.micro_skill_key
      and demand.normalized_target_token=source.correct_spelling_normalized
      and demand.lifecycle_status in ('pending','in_review','content_ready','reconciling')
      and not exists(select 1 from public.adle_canonical_intake_candidate_demands link
        where link.demand_id=demand.id and link.link_status='waiting') for update
  loop
    update public.adle_canonical_intake_demands set lifecycle_status='superseded',
      notification_status='resolved',notification_resolved_at=timezone('utc',now()),
      resolution_note='Pending intake moved to '||p_new_skill||' under receipt '||receipt_id::text,
      updated_at=timezone('utc',now()) where id=old_demand.id;
    insert into public.adle_canonical_intake_events(candidate_id,demand_id,event_type,actor_type,
      actor_user_id,event_payload)
    values(candidate.id,old_demand.id,'pending_mapping_demand_superseded','admin',p_actor_user_id,
      jsonb_build_object('receiptId',receipt_id,'newMicroSkillKey',p_new_skill));
  end loop;
  insert into public.adle_canonical_intake_events(candidate_id,event_type,actor_type,actor_user_id,event_payload)
    values(candidate.id,'pending_skill_reclassified','admin',p_actor_user_id,
      jsonb_build_object('receiptId',receipt_id,'oldMicroSkillKey',source.micro_skill_key,
        'newMicroSkillKey',p_new_skill,'resolverMappingId',p_resolver_mapping_id));
  perform public.adle_enqueue_canonical_intake_candidate(candidate.id,'visible_mapping_reclassification',
    'receipt:'||receipt_id::text);
  return receipt_id;
end $$;
revoke all on function public.adle_reclassify_visible_pending_intake_v1(uuid,text,uuid,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.adle_reclassify_visible_pending_intake_v1(uuid,text,uuid,uuid,text,text) to service_role;


-- Recover unactivated pending rows whose exact, reviewed resolver mapping moved
-- in place. Issued items, parent evidence, hidden mappings and conflicting
-- receipts are never rewritten. Existing content gates still decide admission.
create function public.adle_reconcile_visible_pending_mapping_moves_v1(p_limit integer default 20, p_environment_key text default 'production')
returns table(candidate_id uuid,outcome text) language plpgsql security definer
set search_path=public,pg_temp as $$
declare move record;
begin
  if p_limit not between 1 and 100 then raise exception 'Invalid pending move limit'; end if;
  for move in
    select c.id,c.source_candidate_mapping_id,m.id mapping_id,m.micro_skill_key,
      m.created_by_admin_user_id actor_id
    from public.adle_canonical_intake_candidates c
    join public.parent_verified_spelling_candidate_mappings p on p.id=c.source_candidate_mapping_id
    join public.spelling_canonical_mappings m on m.misspelling_normalized=p.misspelling_normalized
      and m.correct_spelling_normalized=p.correct_spelling_normalized
      and m.dialect_code in ('en-GB','en_gb') and m.normalization_version='spelling_normalize_v1'
    where c.candidate_state in ('queued','pending_mapping','pending_content','error_retryable')
      and c.learning_item_id is null and c.activated_at is null
      and m.mapping_status='active' and m.resolver_visibility_status='visible'
      and m.micro_skill_key<>c.micro_skill_key
      -- Multiple approved teaching routes for the same spelling pair do not
      -- authorise choosing a different one over the parent's original route.
      and (select count(*) from public.spelling_canonical_mappings other
        where other.mapping_status='active' and other.resolver_visibility_status='visible'
          and other.misspelling_normalized=p.misspelling_normalized
          and other.correct_spelling_normalized=p.correct_spelling_normalized
          and other.dialect_code in ('en-GB','en_gb')
          and other.normalization_version='spelling_normalize_v1')=1
      and not exists(select 1 from public.adle_pending_intake_skill_reclassifications r
        where r.source_candidate_mapping_id=p.id)
      and not exists(select 1 from public.adle_resolver_change_source_outcomes r
        where r.source_candidate_mapping_id=p.id)
      and exists(select 1 from public.canonical_teaching_dictionary_words w
        where w.normalised_word=p.correct_spelling_normalized and w.row_status='active'
          and w.review_status='approved_for_first_exposure')
    order by c.first_seen_at,c.id limit p_limit
  loop
    candidate_id:=move.id;
    begin
      perform public.adle_reclassify_visible_pending_intake_v1(move.source_candidate_mapping_id,
        move.micro_skill_key,move.mapping_id,move.actor_id,
        'Resume approved visible exact resolver assignment; retain immutable parent evidence',p_environment_key);
      outcome:='requeued';
    exception when others then outcome:='needs_review:'||sqlstate;
    end;
    return next;
  end loop;
end $$;
revoke all on function public.adle_reconcile_visible_pending_mapping_moves_v1(integer,text)
  from public,anon,authenticated;
grant execute on function public.adle_reconcile_visible_pending_mapping_moves_v1(integer,text) to service_role;
notify pgrst, 'reload schema';
commit;
