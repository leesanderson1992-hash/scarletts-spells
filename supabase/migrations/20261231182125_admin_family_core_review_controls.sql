begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create table public.teaching_dictionary_family_admin_reviews (
 request_id uuid primary key, family_key text not null, action text not null check(action in('keep','merge','retire','member')),
 payload jsonb not null, expected_fingerprint text not null, source_snapshot jsonb not null,
 reviewed_by uuid not null references auth.users(id), reason text not null check(length(btrim(reason)) between 8 and 2000),
 result jsonb not null, reviewed_at timestamptz not null default clock_timestamp()
);
alter table public.teaching_dictionary_family_admin_reviews enable row level security;
revoke all on public.teaching_dictionary_family_admin_reviews from public,anon,authenticated;
grant select on public.teaching_dictionary_family_admin_reviews to service_role;
create trigger family_admin_review_immutable before update or delete on public.teaching_dictionary_family_admin_reviews
 for each row execute function public.reject_writing_fact_update();

create function public.admin_family_review_snapshot_v1(p_family text,p_target text default null,p_member uuid default null,p_environment text default 'staging')
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp set jit=off as $$
declare f record; target record; ids uuid[]; keys text[]; facts jsonb;
begin
 if p_environment not in('staging','production') or p_family !~ '^[a-z0-9_]{1,240}$' or (p_target is not null and p_target !~ '^[a-z0-9_]{1,240}$') then raise exception 'FAMILY_REVIEW_SCOPE_REQUIRED';end if;
 select * into f from teaching_dictionary_families_with_current_meaning where family_key=p_family order by revision desc limit 1;
 if f.family_key is null then raise exception 'FAMILY_REVIEW_NOT_FOUND';end if;
 select * into target from teaching_dictionary_families_with_current_meaning where family_key=p_target order by revision desc limit 1;
 if p_target is not null and target.family_key is null then raise exception 'FAMILY_REVIEW_TARGET_REQUIRED';end if;
 keys:=array_remove(array[p_family,p_target],null);
 select array_agg(distinct key order by key) into keys from (
  select unnest(keys) key union select old_family_key from teaching_dictionary_lexical_family_successions where canonical_family_key=any(keys)
  union select family_key from reviewed_retired_family_history_v1(keys)
 ) all_keys;
 select array_agg(distinct id order by id) into ids from (
  select f.canonical_base_word_id id union select p_member
  union select canonical_word_id from canonical_teaching_dictionary_lexical_base_family_members where family_key=any(keys)
  union select canonical_word_id from teaching_dictionary_sense_family_membership_events where family_key=any(keys)
 ) w where id is not null;
 ids:=coalesce(ids,array[]::uuid[]);
 if coalesce(cardinality(ids),0)>500 then raise exception 'FAMILY_REVIEW_NARROW_SCOPE_REQUIRED';end if;
 select jsonb_build_object(
 'family',to_jsonb(f),'target',case when p_target is null then null else to_jsonb(target) end,
 'rawFamilies',(select coalesce(jsonb_agg(to_jsonb(r) order by family_key,revision),'[]') from canonical_teaching_dictionary_lexical_base_families r where family_key=any(keys)),
 'cores',(select coalesce(jsonb_agg(to_jsonb(r) order by family_key),'[]') from teaching_dictionary_current_core_families r where family_key=any(keys)),
 'words',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from canonical_teaching_dictionary_words r where id=any(ids)),
 'senses',(select coalesce(jsonb_agg(to_jsonb(r) order by canonical_word_id),'[]') from teaching_dictionary_reviewed_sense_sets r where canonical_word_id=any(ids)),
 'analyses',(select coalesce(jsonb_agg(to_jsonb(r) order by canonical_word_id,sense_id),'[]') from teaching_dictionary_current_sense_morphology r where canonical_word_id=any(ids)),
 'events',(select coalesce(jsonb_agg(to_jsonb(r) order by event_sequence),'[]') from teaching_dictionary_sense_family_membership_events r where family_key=any(keys) or canonical_word_id=p_member),
 'legacy',(select coalesce(jsonb_agg(to_jsonb(r) order by family_key,revision,canonical_word_id),'[]') from canonical_teaching_dictionary_lexical_base_family_members r where family_key=any(keys)),
 'aliases',(select coalesce(jsonb_agg(to_jsonb(r) order by old_family_key),'[]') from teaching_dictionary_lexical_family_successions r where old_family_key=any(keys) or canonical_family_key=any(keys)),
 'retirements',(select coalesce(jsonb_agg(to_jsonb(r) order by family_key),'[]') from teaching_dictionary_lexical_family_retirements r where family_key=any(keys)),
 'bindings',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') from teaching_dictionary_effective_lesson_sense_bindings r where canonical_word_id=any(ids) and environment_key=p_environment),
 'savedSnapshotCount',(select count(*) from daily_assignments where exists(select 1 from unnest(keys) k where strpos(coalesce(compiled_lesson_snapshot::text,''),k)>0)),
 'scopeKeys',to_jsonb(keys),'wordIds',to_jsonb(ids)
 ) into facts;
 return facts;
end $$;

create function public.preview_admin_family_review_v1(p_family text,p_action text,p_payload jsonb,p_environment text default 'staging')
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp set jit=off as $$
declare facts jsonb; target_key text; member_id uuid; blocked text[]:='{}'; f jsonb; t jsonb;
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
 return jsonb_build_object('fingerprint',md5(facts::text),'blocked',to_jsonb(blocked),
 'impact',jsonb_build_object('sourceKeys',facts->'scopeKeys','memberWords',jsonb_array_length(facts->'wordIds'),'approvalEvents',jsonb_array_length(facts->'events'),'legacyReferences',jsonb_array_length(facts->'legacy'),'lessonBindings',jsonb_array_length(facts->'bindings'),'savedSnapshots',facts->'savedSnapshotCount','workbookKeysRetained',true,'levellingGroupsChanged',false,'savedLessonsRewritten',false));
end $$;

create function public.save_admin_family_review_v1(p_request uuid,p_family text,p_action text,p_payload jsonb,p_expected text,p_actor uuid,p_reason text,p_environment text default 'staging')
returns jsonb language plpgsql security definer set search_path=public,pg_temp set jit=off as $$
declare prior record; snapshot jsonb; preview jsonb; f record; target record; raw_old jsonb; raw_target jsonb; core record;
 target_key text; primary_sense text; source_sense text; senses text[]; old_senses text[]; review_id uuid; reference text; result jsonb; entry text; m record; part jsonb;
begin
 if p_request is null or p_actor is null or not exists(select 1 from auth.users where id=p_actor) or coalesce(length(btrim(p_reason)),0) not between 8 and 2000 then raise exception 'FAMILY_REVIEW_NAMED_APPROVAL_REQUIRED';end if;
 select * into prior from teaching_dictionary_family_admin_reviews where request_id=p_request;
 if found then
  if prior.family_key<>p_family or prior.action<>p_action or prior.payload<>p_payload or prior.reviewed_by<>p_actor or prior.reason<>btrim(p_reason) or prior.expected_fingerprint<>p_expected then raise exception 'FAMILY_REVIEW_REQUEST_REUSED';end if;
  return prior.result;
 end if;
 select * into f from teaching_dictionary_families_with_current_meaning where family_key=p_family order by revision desc limit 1;
 if f.family_key is null then raise exception 'FAMILY_REVIEW_NOT_FOUND';end if;
 perform pg_advisory_xact_lock(hashtextextended('reviewed-family-word:'||f.canonical_base_word_id::text,0));
 target_key:=case when p_action='merge' then nullif(p_payload->>'targetFamilyKey','') else p_family end;
 for entry in select distinct x from unnest(array[p_family,target_key]) x where x is not null order by x loop perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||entry,0));end loop;
 -- Recheck an interrupted retry after acquiring the same locks.
 select * into prior from teaching_dictionary_family_admin_reviews where request_id=p_request;
 if found then
  if prior.family_key<>p_family or prior.action<>p_action or prior.payload<>p_payload or prior.reviewed_by<>p_actor or prior.reason<>btrim(p_reason) or prior.expected_fingerprint<>p_expected then raise exception 'FAMILY_REVIEW_REQUEST_REUSED';end if;return prior.result;
 end if;
 preview:=preview_admin_family_review_v1(p_family,p_action,p_payload,p_environment);
 if preview->>'fingerprint' is distinct from p_expected then raise exception 'FAMILY_REVIEW_PREVIEW_CHANGED';end if;
 if jsonb_array_length(preview->'blocked')>0 then raise exception 'FAMILY_REVIEW_BLOCKED';end if;
 snapshot:=admin_family_review_snapshot_v1(p_family,case when p_action='merge' then target_key else null end,case when p_action='member' then (p_payload->>'wordId')::uuid else null end,p_environment);
 reference:='Admin core-family review '||p_request::text||': '||btrim(p_reason);
 if p_action='retire' then
  perform retire_empty_teaching_dictionary_family(p_request,p_family,p_actor,reference);
 elsif p_action='member' then
  if p_payload->>'relationshipKind' not in('free_base','derived','regular_inflection') then raise exception 'FAMILY_REVIEW_SPELLING_RELATION_REQUIRED';end if;
  perform approve_teaching_dictionary_spelling_family_member(p_request,(p_payload->>'wordId')::uuid,p_payload->>'senseId',(p_payload->>'morphologyId')::uuid,p_family,p_payload->>'componentPartId',p_payload->>'relationshipKind',p_actor);
 else
  select * into target from teaching_dictionary_families_with_current_meaning where family_key=target_key order by revision desc limit 1;
  source_sense:=coalesce(f.canonical_base_sense_id,nullif(p_payload->>'primarySense',''));
  primary_sense:=coalesce(target.canonical_base_sense_id,case when p_action='merge' then nullif(p_payload->>'targetPrimarySense','') else source_sense end);
  select array_agg(distinct v order by v) into senses from jsonb_array_elements_text(p_payload->'senseIds') v;
  if coalesce(cardinality(senses),0) not between 1 and 32 or source_sense is null or primary_sense is null or not source_sense=any(senses) or not primary_sense=any(senses) or length(btrim(p_payload->>'coreMeaning')) not between 1 and 500 then raise exception 'FAMILY_REVIEW_CORE_MEANINGS_REQUIRED';end if;
  for entry in select unnest(senses) loop if reviewed_core_family_meaning_snapshot_v1(f.canonical_base_word_id,entry) is null then raise exception 'FAMILY_REVIEW_APPROVED_FACTS_REQUIRED';end if;end loop;
  -- Existing core meanings and all existing History destinations stay accepted.
  for entry in select e#>>'{sense,id}' from teaching_dictionary_current_core_families c cross join lateral jsonb_array_elements(c.meanings)e where c.family_key=any(array[p_family,target_key]) loop
   if not entry=any(senses) then raise exception 'FAMILY_REVIEW_KEEP_EXISTING_MEANINGS';end if;
  end loop;
  if exists(select 1 from teaching_dictionary_current_core_families c cross join lateral jsonb_array_elements(c.meanings)e
   join teaching_dictionary_families_with_current_meaning cf on cf.family_key=c.family_key and cf.revision=c.family_revision
   where c.canonical_base_word_id=f.canonical_base_word_id and cf.is_current_family and c.family_key<>all(array[p_family,target_key]) and e#>>'{sense,id}'=any(senses)) then raise exception 'FAMILY_REVIEW_COMPETING_CORE';end if;
  if f.canonical_base_sense_id is null then insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values(p_family,f.canonical_base_word_id,source_sense,p_actor,reference);end if;
  if p_action='merge' and target.canonical_base_sense_id is null then insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values(target_key,target.canonical_base_word_id,primary_sense,p_actor,reference);end if;
  select * into core from teaching_dictionary_current_core_families where family_key=target_key;
  review_id:=review_teaching_dictionary_core_family_v1(target_key,target.revision,btrim(p_payload->>'coreMeaning'),senses,p_actor,reference,core.id);
  if p_action='merge' then
   select to_jsonb(r) into raw_old from canonical_teaching_dictionary_lexical_base_families r where family_key=p_family and revision=f.revision;
   select to_jsonb(r) into raw_target from canonical_teaching_dictionary_lexical_base_families r where family_key=target_key and revision=target.revision;
   insert into teaching_dictionary_lexical_family_successions(old_family_key,old_revision,canonical_family_key,canonical_revision,canonical_base_word_id,canonical_base_sense_id,reviewed_by,source_reference,equivalence_review)
   values(p_family,f.revision,target_key,target.revision,f.canonical_base_word_id,primary_sense,p_actor,reference,jsonb_build_object('kind','reviewed_related_core_meanings','coreReviewId',review_id,'sourceSenseId',source_sense,'oldFamily',raw_old,'canonicalFamily',raw_target));
  end if;
 end if;
 result:=jsonb_build_object('familyKey',case when p_action='retire' then p_family else target_key end,'action',p_action,'requestId',p_request,'impact',preview->'impact');
 insert into teaching_dictionary_family_admin_reviews(request_id,family_key,action,payload,expected_fingerprint,source_snapshot,reviewed_by,reason,result)
 values(p_request,p_family,p_action,p_payload,p_expected,snapshot,p_actor,btrim(p_reason),result);
 return result;
end $$;
revoke all on function public.admin_family_review_snapshot_v1(text,text,uuid,text),public.preview_admin_family_review_v1(text,text,jsonb,text),public.save_admin_family_review_v1(uuid,text,text,jsonb,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.admin_family_review_snapshot_v1(text,text,uuid,text),public.preview_admin_family_review_v1(text,text,jsonb,text),public.save_admin_family_review_v1(uuid,text,text,jsonb,text,uuid,text,text) to service_role;
notify pgrst,'reload schema';
commit;
