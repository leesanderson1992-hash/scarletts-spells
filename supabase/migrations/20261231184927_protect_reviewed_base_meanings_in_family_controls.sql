begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $patch$
declare body text; marker text; guard text;
begin
 select pg_get_functiondef('public.save_admin_family_review_v1(uuid,text,text,jsonb,text,uuid,text,text)'::regprocedure) into body;
 marker:='  -- Existing core meanings and all existing History destinations stay accepted.';
 guard:=$guard$  -- Retain approved self-meaning links even when this older family has no core review yet.
  for entry in select distinct l.sense_id from teaching_dictionary_reviewed_family_relationships_v1(array[f.canonical_base_word_id]) l
   where l.spelling_projection_member and l.relationship_kind='free_base'
    and l.family_key=any(array(select jsonb_array_elements_text(snapshot->'scopeKeys'))) loop
   if not entry=any(senses) then raise exception 'FAMILY_REVIEW_KEEP_APPROVED_BASE_MEANINGS';end if;
  end loop;
$guard$;
 if position(marker in body)=0 then raise exception 'ADMIN_FAMILY_REVIEW_GUARD_PREIMAGE_CHANGED';end if;
 execute replace(body,marker,guard||marker);
end $patch$;

-- Validate the chosen core in the preview as well as at commit. The snapshot
-- fingerprint and all existing write-time checks remain mandatory.
create or replace function public.preview_admin_family_review_v1(p_family text,p_action text,p_payload jsonb,p_environment text default 'staging')
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp set jit=off as $$
declare facts jsonb; target_key text; member_id uuid; blocked text[]:='{}'; f jsonb; t jsonb; ids text[]; primary_id text; source_id text; required_id text;
begin
 if coalesce(p_action,'') not in('keep','merge','retire','member') or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'FAMILY_REVIEW_ACTION_REQUIRED';end if;
 target_key:=case when p_action='merge' then nullif(p_payload->>'targetFamilyKey','') else null end;
 member_id:=case when p_action='member' then (p_payload->>'wordId')::uuid else null end;
 facts:=admin_family_review_snapshot_v1(p_family,target_key,member_id,p_environment);f:=facts->'family';t:=facts->'target';
 if not (f->>'is_current_family')::boolean or f->>'review_status'<>'approved' then blocked:=array_append(blocked,'Choose a current approved family.');end if;
 if f->>'base_kind'<>'free_base' then blocked:=array_append(blocked,'Root families need their existing Dictionary root review; they cannot be merged as free bases.');end if;
 if p_action='merge' and (target_key is null or target_key=p_family or t->>'canonical_base_word_id' is distinct from f->>'canonical_base_word_id' or t->>'base_kind'<>'free_base' or t->>'review_status'<>'approved' or not coalesce((t->>'is_current_family')::boolean,false)) then blocked:=array_append(blocked,'Merge only current approved free-base families for the same written base.');end if;
 if p_action='merge' and (exists(select 1 from teaching_dictionary_lexical_family_successions where canonical_family_key=p_family) or exists(select 1 from reviewed_retired_family_history_v1(array[p_family]))) then blocked:=array_append(blocked,'This family already retains older keys. Keep it as the retained family and merge the other record into it.');end if;
 if p_action='retire' and (jsonb_array_length(facts->'events')>0 or jsonb_array_length(facts->'legacy')>0 or jsonb_array_length(facts->'bindings')>0 or (facts->>'savedSnapshotCount')::int>0 or jsonb_array_length(facts->'aliases')>0 or jsonb_array_length(facts->'cores')>0) then blocked:=array_append(blocked,'This family still has references. Use a reviewed merge, or review retained relationship mappings in History before retirement.');end if;
 if p_action in('keep','merge') then
  source_id:=coalesce(f->>'canonical_base_sense_id',nullif(p_payload->>'primarySense',''));
  primary_id:=case when p_action='merge' then coalesce(t->>'canonical_base_sense_id',nullif(p_payload->>'targetPrimarySense','')) else source_id end;
  select array_agg(distinct v) into ids from jsonb_array_elements_text(p_payload->'senseIds') v;
  if coalesce(cardinality(ids),0) not between 1 and 32 or source_id is null or primary_id is null or not source_id=any(ids) or not primary_id=any(ids) or coalesce(length(btrim(p_payload->>'coreMeaning')),0) not between 1 and 500 then
   blocked:=array_append(blocked,'Describe the shared core and choose its primary reference and reviewed meanings.');
  else
   for required_id in
    select e#>>'{sense,id}' from teaching_dictionary_current_core_families c cross join lateral jsonb_array_elements(c.meanings)e where c.family_key=any(array[p_family,target_key])
    union select l.sense_id from teaching_dictionary_reviewed_family_relationships_v1(array[(f->>'canonical_base_word_id')::uuid]) l where l.spelling_projection_member and l.relationship_kind='free_base' and l.family_key=any(array(select jsonb_array_elements_text(facts->'scopeKeys')))
   loop
    if not required_id=any(ids) then blocked:=array_append(blocked,'Keep the already-reviewed base meanings so existing approvals and older keys remain usable.');exit;end if;
   end loop;
   if exists(select 1 from unnest(ids) id where reviewed_core_family_meaning_snapshot_v1((f->>'canonical_base_word_id')::uuid,id) is null) then blocked:=array_append(blocked,'Review missing Dictionary meanings, pronunciation or word parts before confirming this core.');end if;
   if exists(select 1 from teaching_dictionary_current_core_families c cross join lateral jsonb_array_elements(c.meanings)e join teaching_dictionary_families_with_current_meaning cf on cf.family_key=c.family_key and cf.revision=c.family_revision where c.canonical_base_word_id=(f->>'canonical_base_word_id')::uuid and cf.is_current_family and c.family_key<>all(array_remove(array[p_family,target_key],null)) and e#>>'{sense,id}'=any(ids)) then blocked:=array_append(blocked,'Another current core already accepts a selected meaning. Compare the records and use a reviewed merge.');end if;
  end if;
 end if;
 return jsonb_build_object('fingerprint',md5(facts::text),'blocked',to_jsonb(blocked),
 'impact',jsonb_build_object('sourceKeys',facts->'scopeKeys','memberWords',jsonb_array_length(facts->'wordIds'),'approvalEvents',jsonb_array_length(facts->'events'),'legacyReferences',jsonb_array_length(facts->'legacy'),'lessonBindings',jsonb_array_length(facts->'bindings'),'savedSnapshots',facts->'savedSnapshotCount','workbookKeysRetained',true,'levellingGroupsChanged',false,'savedLessonsRewritten',false));
end $$;
notify pgrst,'reload schema';
commit;
