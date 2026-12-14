begin;

-- An approved source may predate canonical intake. Keep it discoverable until
-- the normal seed/evaluator path has recorded either intake or learner linkage.
create view public.spelling_resolver_unseeded_sources with (security_invoker=true) as
select p.id as source_id,p.child_id,p.correct_spelling_normalized,p.micro_skill_key as original_skill,
  c.skill_cluster_key,m.id as mapping_id,m.micro_skill_key as mapped_skill,
  m.created_by_admin_user_id as mapping_actor,p.created_at
from public.parent_verified_spelling_candidate_mappings p
join public.spelling_canonical_mappings m on m.misspelling_normalized=p.misspelling_normalized
  and m.correct_spelling_normalized=p.correct_spelling_normalized
left join public.micro_skill_catalog c on c.micro_skill_key=p.micro_skill_key
where p.candidate_status in ('parent_local_promoted','global_canonical_promoted')
  and p.canonical_intake_handoff_state is distinct from 'awaiting_r8c_exact_id_handoff'
  and m.mapping_status='active' and m.resolver_visibility_status='visible'
  and m.dialect_code in ('en-GB','en_gb') and m.normalization_version='spelling_normalize_v1'
  and (m.micro_skill_key=p.micro_skill_key or (select count(*) from public.spelling_canonical_mappings other
    where other.misspelling_normalized=p.misspelling_normalized
      and other.correct_spelling_normalized=p.correct_spelling_normalized
      and other.mapping_status='active' and other.resolver_visibility_status='visible'
      and other.dialect_code in ('en-GB','en_gb')
      and other.normalization_version='spelling_normalize_v1')=1)
  and not exists(select 1 from public.adle_canonical_intake_candidates i where i.source_candidate_mapping_id=p.id)
  and not exists(select 1 from public.adle_learning_item_sources s
    join public.adle_learning_items i on i.id=s.learning_item_id
    where s.parent_verified_candidate_mapping_id=p.id and s.row_status='active' and i.row_status='active');
revoke all on public.spelling_resolver_unseeded_sources from public,anon,authenticated;
grant select on public.spelling_resolver_unseeded_sources to service_role;

-- Serialize against the normal intake seed using the immutable source lock.
-- Returning null after a concurrent seed prevents rewriting an activated row.
create function public.adle_seed_missing_resolver_source_v1(
  p_source_id uuid,p_mapping_id uuid,p_route_id text,p_route_version text,p_original_skill text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare source public.parent_verified_spelling_candidate_mappings%rowtype; candidate_id uuid;
begin
  select * into source from public.parent_verified_spelling_candidate_mappings where id=p_source_id for update skip locked;
  if source.id is null then return null; end if;
  if source.micro_skill_key<>p_original_skill then
    raise exception 'Resolver recovery source changed'; end if;
  if exists(select 1 from public.adle_canonical_intake_candidates where source_candidate_mapping_id=p_source_id)
    then return null; end if;
  if not exists(select 1 from public.spelling_resolver_unseeded_sources
    where source_id=p_source_id and mapping_id=p_mapping_id) then return null; end if;
  candidate_id:=public.adle_seed_canonical_intake_candidate(p_source_id,source.correct_spelling_normalized,
    p_route_id,p_route_version,p_original_skill,'resolver_recovery:'||p_mapping_id::text);
  update public.adle_canonical_intake_candidates set first_seen_at=least(first_seen_at,source.created_at)
    where id=candidate_id;
  insert into public.adle_canonical_intake_events(candidate_id,event_type,actor_type,event_payload)
    values(candidate_id,'approved_resolver_source_recovered','system',
      jsonb_build_object('sourceId',p_source_id,'mappingId',p_mapping_id,'originalMicroSkillKey',p_original_skill));
  return candidate_id;
end $$;
revoke all on function public.adle_seed_missing_resolver_source_v1(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.adle_seed_missing_resolver_source_v1(uuid,uuid,text,text,text) to service_role;
-- Restore an observation omitted before an existing queue word was created.
-- This links evidence only: it cannot admit a new word, change mastery, or
-- certify missing current Dictionary facts. Normal intake still checks those.
create function public.adle_link_historical_resolver_observation_v1(
  p_source_id uuid,p_mapping_id uuid,p_environment_key text default 'production'
) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare source public.parent_verified_spelling_candidate_mappings%rowtype;
  mapping public.spelling_canonical_mappings%rowtype;
  candidate public.adle_canonical_intake_candidates%rowtype;
  item public.adle_learning_items%rowtype; added integer;
begin
  if p_environment_key not in ('local','staging','production') then raise exception 'Invalid recovery environment'; end if;
  select * into source from public.parent_verified_spelling_candidate_mappings where id=p_source_id for update skip locked;
  if source.id is null or source.candidate_status not in ('parent_local_promoted','global_canonical_promoted') then return false; end if;
  select * into mapping from public.spelling_canonical_mappings where id=p_mapping_id;
  if mapping.id is null or mapping.mapping_status<>'active' or mapping.resolver_visibility_status<>'visible'
    or mapping.misspelling_normalized<>source.misspelling_normalized
    or mapping.correct_spelling_normalized<>source.correct_spelling_normalized
    or not public.adle_effective_pending_intake_skill_v1(source.id,mapping.micro_skill_key)
    or not exists(select 1 from public.spelling_canonical_mapping_events e where e.mapping_id=mapping.id
      and e.event_type='resolver_visibility_enabled' and e.new_resolver_visibility_status='visible') then return false; end if;
  select * into candidate from public.adle_canonical_intake_candidates where source_candidate_mapping_id=source.id for update;
  if candidate.id is null or candidate.micro_skill_key<>mapping.micro_skill_key
    or candidate.candidate_state in ('rejected','superseded') then return false; end if;
  select i.* into item from public.adle_learning_items i join public.canonical_teaching_dictionary_words w on w.id=i.canonical_word_id
    where i.child_id=source.child_id and i.micro_skill_key=mapping.micro_skill_key and i.row_status='active'
      and w.normalised_word=source.correct_spelling_normalized and w.row_status='active' and w.review_status='approved_for_first_exposure'
      and source.created_at<=i.created_at and source.created_at::date<=i.intake_on
      and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d
        where d.environment_key=p_environment_key and d.canonical_word_id=w.id and d.micro_skill_key=mapping.micro_skill_key and d.action='deassign')
    order by i.id limit 1 for update of i;
  if item.id is null then return false; end if;
  insert into public.adle_learning_item_sources(learning_item_id,parent_verified_candidate_mapping_id,canonical_mapping_id,
    misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,row_status)
    values(item.id,source.id,mapping.id,source.misspelling_normalized,source.correct_spelling_normalized,mapping.micro_skill_key,
      'verified-correction:'||source.id::text,'active') on conflict(learning_item_id,source_ref) do nothing;
  get diagnostics added=row_count;
  if not exists(select 1 from public.adle_learning_item_sources s where s.learning_item_id=item.id
    and s.parent_verified_candidate_mapping_id=source.id and s.canonical_mapping_id=mapping.id
    and s.micro_skill_key=mapping.micro_skill_key and s.row_status='active') then raise exception 'Historical observation source conflicts'; end if;
  if added>0 then insert into public.adle_canonical_intake_events(candidate_id,event_type,actor_type,event_payload)
    values(candidate.id,'historical_resolver_observation_linked','system',jsonb_build_object('sourceId',source.id,
      'learningItemId',item.id,'mappingId',mapping.id,'currentDictionaryReadinessUnchanged',true)); end if;
  return true;
end $$;
revoke all on function public.adle_link_historical_resolver_observation_v1(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.adle_link_historical_resolver_observation_v1(uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
