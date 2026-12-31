begin;
set local lock_timeout='5s';
create table public.teaching_dictionary_family_disposition_versions (
 family_key text not null references public.teaching_dictionary_lexical_family_retirements(family_key),
 version integer not null check(version>0),request_id uuid not null unique,
 source_family jsonb not null,mappings jsonb not null check(jsonb_typeof(mappings)='array' and jsonb_array_length(mappings) between 1 and 100),
 reviewed_by uuid not null references auth.users(id),reviewed_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(btrim(reason)) between 8 and 2000),primary key(family_key,version)
);
alter table public.teaching_dictionary_family_disposition_versions enable row level security;
revoke all on public.teaching_dictionary_family_disposition_versions from public,anon,authenticated;
grant select on public.teaching_dictionary_family_disposition_versions to service_role;
create trigger family_disposition_version_immutable before update or delete on public.teaching_dictionary_family_disposition_versions
 for each row execute function public.reject_writing_fact_update();

-- Build the witness inside the database; clients never supply approved facts.
create function public.family_disposition_facts_v2(p_word uuid,p_sense text,p_component text,p_target text,p_verb uuid default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare source jsonb; target_sense jsonb; source_pronunciation jsonb; target_pronunciation jsonb;
 target record; morphology record; member record; verb record; base_morph record; result jsonb;
begin
 select * into target from teaching_dictionary_families_with_current_meaning
  where family_key=p_target and is_current_family and review_status='approved' order by revision desc limit 1;
 select s into source from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'senses') s
  where r.canonical_word_id=p_word and s->>'id'=p_sense;
 select p into source_pronunciation from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'pronunciations') p
  where r.canonical_word_id=p_word and p->>'id'=source->>'pronunciationId';
 select s into target_sense from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'senses') s
  where r.canonical_word_id=target.canonical_base_word_id and s->>'id'=target.canonical_base_sense_id;
 select p into target_pronunciation from teaching_dictionary_reviewed_sense_sets r,lateral jsonb_array_elements(r.sense_set->'pronunciations') p
  where r.canonical_word_id=target.canonical_base_word_id and p->>'id'=target_sense->>'pronunciationId';
 select * into morphology from teaching_dictionary_current_sense_morphology where canonical_word_id=p_word and sense_id=p_sense;
 if source is null or target_sense is null or morphology.id is null or target.family_key is null
  or target.base_kind<>'free_base' or not exists(select 1 from canonical_teaching_dictionary_words where id=p_word and row_status='active' and review_status='approved_for_first_exposure') then
  raise exception 'FAMILY_DISPOSITION_APPROVED_FACTS_REQUIRED'; end if;
 result:=jsonb_build_object('sourceSense',source,'sourcePronunciation',source_pronunciation,
  'targetSense',target_sense,'targetPronunciation',target_pronunciation,
  'targetWordId',target.canonical_base_word_id,'targetSenseId',target.canonical_base_sense_id,
  'morphology',jsonb_build_object('id',morphology.id,'parts',morphology.morphology_parts,'joins',morphology.morphology_joins,'transformations',morphology.morphology_transformations,'wordSum',morphology.word_sum));
 if p_verb is null then
  select * into member from teaching_dictionary_current_sense_family_memberships where canonical_word_id=p_word and sense_id=p_sense
   and component_part_id=p_component and family_key=p_target;
  if member.id is null then raise exception 'FAMILY_DISPOSITION_APPROVED_LINK_REQUIRED'; end if;
  result:=result||jsonb_build_object('authority','membership','componentPartId',p_component,'relationshipKind',member.relationship_kind);
 else
  select * into verb from teaching_dictionary_verb_form_versions where id=p_verb and canonical_word_id=p_word and sense_id=p_sense
   and family_key=p_target and base_word_id=target.canonical_base_word_id and base_sense_id=target.canonical_base_sense_id;
  select * into base_morph from teaching_dictionary_current_sense_morphology where canonical_word_id=target.canonical_base_word_id and sense_id=target.canonical_base_sense_id;
  if verb.id is null or p_component<>'' or base_morph.id is null
   or verb.word_facts is distinct from jsonb_build_object('sense',source,'pronunciation',source_pronunciation,'parts',morphology.morphology_parts,'joins',morphology.morphology_joins,'transformations',morphology.morphology_transformations,'wordSum',morphology.word_sum)
   or verb.base_facts is distinct from jsonb_build_object('sense',target_sense,'pronunciation',target_pronunciation,'parts',base_morph.morphology_parts,'joins',base_morph.morphology_joins,'transformations',base_morph.morphology_transformations,'wordSum',base_morph.word_sum)
   then raise exception 'FAMILY_DISPOSITION_CURRENT_VERB_FORM_REQUIRED'; end if;
  result:=result||jsonb_build_object('authority','verb_form','verbFormId',verb.id,'relationshipKind','irregular_inflection','componentPartId','');
 end if;
 return result;
end $$;
revoke all on function public.family_disposition_facts_v2(uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.family_disposition_facts_v2(uuid,text,text,text,uuid) to service_role;

create function public.review_family_disposition_v2(p_request uuid,p_family text,p_expected_version integer,p_mappings jsonb,p_actor uuid,p_reason text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare original record; current_version integer; item jsonb; mapped jsonb:='[]'; facts jsonb; word_id uuid; prior record;
begin
 if p_request is null or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
  or length(btrim(p_reason)) not between 8 and 2000 or jsonb_typeof(p_mappings)<>'array'
  or jsonb_array_length(p_mappings) not between 1 and 100 then raise exception 'FAMILY_DISPOSITION_REVIEW_REQUIRED'; end if;
 perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||p_family,0));
 select * into prior from teaching_dictionary_family_disposition_versions where request_id=p_request;
 if prior.request_id is not null then
  if prior.family_key<>p_family or prior.reviewed_by<>p_actor or prior.reason<>p_reason
   or (select jsonb_agg(m-'facts' order by m->>'wordId',m->>'senseId',m->>'componentPartId') from jsonb_array_elements(prior.mappings)m)
    is distinct from (select jsonb_agg(m order by m->>'wordId',m->>'senseId',m->>'componentPartId') from jsonb_array_elements(p_mappings)m)
   then raise exception 'FAMILY_DISPOSITION_REQUEST_REUSED'; end if;
  return prior.version;
 end if;
 select coalesce(max(version),0) into current_version from teaching_dictionary_family_disposition_versions where family_key=p_family;
 if p_expected_version is distinct from current_version then raise exception 'FAMILY_DISPOSITION_CONCURRENT_REVIEW'; end if;
 select * into original from canonical_teaching_dictionary_lexical_base_families where family_key=p_family order by revision desc limit 1;
 if original.family_key is null or original.review_status<>'approved'
  or exists(select 1 from teaching_dictionary_lexical_family_successions where old_family_key=p_family)
  or exists(select 1 from teaching_dictionary_current_sense_family_memberships where family_key=p_family)
  then raise exception 'FAMILY_DISPOSITION_MOVE_CURRENT_MEMBERS_FIRST'; end if;
 for item in select m from jsonb_array_elements(p_mappings)m loop
  word_id:=(item->>'wordId')::uuid;
  if item ? 'facts' or item->>'targetFamilyKey'=p_family or word_id is null or nullif(item->>'senseId','') is null
   or not (item ? 'componentPartId') or item->>'componentPartId' is null
   or not (word_id=original.canonical_base_word_id
    or exists(select 1 from canonical_teaching_dictionary_lexical_base_family_members where family_key=p_family and canonical_word_id=word_id)
    or exists(select 1 from teaching_dictionary_sense_family_membership_events where family_key=p_family and canonical_word_id=word_id))
   then raise exception 'FAMILY_DISPOSITION_SOURCE_SCOPE_REQUIRED'; end if;
  if exists(select 1 from jsonb_array_elements(mapped)m where m->>'wordId'=item->>'wordId' and m->>'senseId'=item->>'senseId' and m->>'componentPartId'=item->>'componentPartId')
   then raise exception 'FAMILY_DISPOSITION_DUPLICATE_CONTEXT'; end if;
  facts:=public.family_disposition_facts_v2(word_id,item->>'senseId',item->>'componentPartId',item->>'targetFamilyKey',nullif(item->>'verbFormId','')::uuid);
  if (facts->>'targetWordId')::uuid<>original.canonical_base_word_id
   and not (word_id=original.canonical_base_word_id and facts->>'relationshipKind' in('regular_inflection','irregular_inflection'))
   then raise exception 'FAMILY_DISPOSITION_TARGET_SCOPE_REQUIRED'; end if;
  mapped:=mapped||jsonb_build_array(item||jsonb_build_object('facts',facts));
 end loop;
 insert into teaching_dictionary_lexical_family_retirements(family_key,revision,request_id,retired_by,reason,source_family)
  values(p_family,original.revision,p_request,p_actor,p_reason,to_jsonb(original)) on conflict(family_key) do nothing;
 insert into teaching_dictionary_family_disposition_versions(family_key,version,request_id,source_family,mappings,reviewed_by,reason)
  values(p_family,current_version+1,p_request,to_jsonb(original),mapped,p_actor,p_reason);
 return current_version+1;
end $$;
revoke all on function public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text) to service_role;

create function public.resolve_family_disposition_v2(p_family text,p_word uuid default null,p_sense text default null,p_component text default null,p_definition text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare latest record; item jsonb; candidates text[]:='{}'; facts jsonb; count_matches integer:=0;
begin
 select * into latest from teaching_dictionary_family_disposition_versions where family_key=p_family order by version desc limit 1;
 if latest.version is null then return jsonb_build_object('handled',false); end if;
 if not exists(select 1 from canonical_teaching_dictionary_lexical_base_families f where f.family_key=p_family and f.revision=(latest.source_family->>'revision')::integer and to_jsonb(f)=latest.source_family)
  or exists(select 1 from teaching_dictionary_current_sense_family_memberships where family_key=p_family) then raise exception 'FAMILY_DISPOSITION_REVIEW_CHANGED'; end if;
 for item in select m from jsonb_array_elements(latest.mappings)m where
  (p_word is null or m->>'wordId'=p_word::text) and (p_sense is null or m->>'senseId'=p_sense)
  and (p_component is null or m->>'componentPartId'=p_component) loop
  count_matches:=count_matches+1;
  facts:=public.family_disposition_facts_v2((item->>'wordId')::uuid,item->>'senseId',item->>'componentPartId',item->>'targetFamilyKey',nullif(item->>'verbFormId','')::uuid);
  if facts is distinct from item->'facts' then raise exception 'FAMILY_DISPOSITION_REVIEW_CHANGED'; end if;
  if p_definition is null or p_definition=facts#>>'{sourceSense,definition}' then candidates:=array_append(candidates,item->>'targetFamilyKey'); end if;
 end loop;
 select array_agg(distinct k) into candidates from unnest(candidates)k;
 -- More than one meaning requires row context even if the current destinations happen to coincide.
 if cardinality(candidates)=1 and (p_word is not null and p_sense is not null or count_matches=1) then
  return jsonb_build_object('handled',true,'target',candidates[1],'version',latest.version);
 end if;
 return jsonb_build_object('handled',true,'target',null,'needsMeaningReview',true,'version',latest.version);
end $$;
revoke all on function public.resolve_family_disposition_v2(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.resolve_family_disposition_v2(text,uuid,text,text,text) to service_role;

-- Keep the v1 bridge for existing callers. Ambiguous dispositions never pick a default.
alter function public.resolve_reviewed_retired_family_target_v1(text) rename to resolve_reviewed_retired_family_target_original_v1;
create function public.resolve_reviewed_retired_family_target_v1(p_family text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare resolved jsonb;
begin
 resolved:=public.resolve_family_disposition_v2(p_family);
 if (resolved->>'handled')::boolean then return resolved->>'target'; end if;
 return public.resolve_reviewed_retired_family_target_original_v1(p_family);
end $$;
revoke all on function public.resolve_reviewed_retired_family_target_v1(text) from public,anon,authenticated;
grant execute on function public.resolve_reviewed_retired_family_target_v1(text) to service_role;

-- History must remain readable even when a mapping's current facts need re-review.
create or replace function public.reviewed_retired_family_history_v1(p_targets text[])
returns table(family_key text,revision integer,base_lemma text,base_meaning text,target_family_key text,mode text)
language sql security definer set search_path=public,pg_temp as $$
 with latest as (select distinct on(v.family_key) v.* from teaching_dictionary_family_disposition_versions v order by v.family_key,v.version desc)
 select distinct v.family_key,(v.source_family->>'revision')::integer,v.source_family->>'base_lemma',v.source_family->>'base_meaning',m->>'targetFamilyKey','reviewed_meaning'
 from latest v cross join lateral jsonb_array_elements(v.mappings)m where m->>'targetFamilyKey'=any(p_targets)
 union all
 select r.family_key,r.revision,r.source_family->>'base_lemma',r.source_family->>'base_meaning',r.source_family#>>'{reviewedRetainedRelationship,targetFamilyKey}',r.source_family#>>'{reviewedRetainedRelationship,mode}'
 from teaching_dictionary_lexical_family_retirements r where r.source_family#>>'{reviewedRetainedRelationship,targetFamilyKey}'=any(p_targets)
 and not exists(select 1 from latest v where v.family_key=r.family_key)
$$;
notify pgrst,'reload schema';
commit;
