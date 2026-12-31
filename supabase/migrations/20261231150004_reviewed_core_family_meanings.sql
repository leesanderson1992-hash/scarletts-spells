begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

-- A reviewed core can accept several related Dictionary meanings. This is
-- intentionally distinct from declaring two meanings equivalent.
create table public.teaching_dictionary_core_family_reviews (
 id uuid primary key default gen_random_uuid(),
 event_sequence bigint generated always as identity unique,
 family_key text not null,
 family_revision integer not null,
 canonical_base_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 core_meaning text not null check(length(btrim(core_meaning)) between 1 and 500),
 meanings jsonb not null check(jsonb_typeof(meanings)='array' and jsonb_array_length(meanings) between 1 and 32),
 reviewed_by uuid not null references auth.users(id),
 source_reference text not null check(btrim(source_reference)<>''),
 reviewed_at timestamptz not null default clock_timestamp(),
 foreign key(family_key,family_revision) references public.canonical_teaching_dictionary_lexical_base_families(family_key,revision)
);
create index core_family_review_latest on public.teaching_dictionary_core_family_reviews(family_key,event_sequence desc);
create index core_family_review_word on public.teaching_dictionary_core_family_reviews(canonical_base_word_id);
alter table public.teaching_dictionary_core_family_reviews enable row level security;
revoke all on public.teaching_dictionary_core_family_reviews from public,anon,authenticated;
grant select on public.teaching_dictionary_core_family_reviews to service_role;
create trigger core_family_review_immutable before update or delete
 on public.teaching_dictionary_core_family_reviews for each row execute function public.reject_writing_fact_update();

create view public.teaching_dictionary_current_core_families as
 select distinct on(family_key) * from public.teaching_dictionary_core_family_reviews order by family_key,event_sequence desc;
revoke all on public.teaching_dictionary_current_core_families from public,anon,authenticated;
grant select on public.teaching_dictionary_current_core_families to service_role;

create function public.reviewed_core_family_meaning_snapshot_v1(p_word uuid,p_sense text)
returns jsonb language sql stable security definer set search_path=public,pg_temp set jit=off as $$
 select jsonb_build_object('sense',s,'pronunciation',p,'morphology',jsonb_build_object(
  'parts',m.morphology_parts,'joins',m.morphology_joins,'transformations',m.morphology_transformations,'wordSum',m.word_sum))
 from teaching_dictionary_reviewed_sense_sets r
 join canonical_teaching_dictionary_words w on w.id=r.canonical_word_id
 join teaching_dictionary_current_sense_morphology m on m.canonical_word_id=r.canonical_word_id and m.sense_id=p_sense
 cross join lateral jsonb_array_elements(r.sense_set->'senses') s
 cross join lateral jsonb_array_elements(r.sense_set->'pronunciations') p
 where r.canonical_word_id=p_word and s->>'id'=p_sense and p->>'id'=s->>'pronunciationId'
  and w.row_status='active' and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB'
  and s->>'partOfSpeech'<>'root' and nullif(btrim(s->>'definition'),'') is not null
  and jsonb_array_length(m.morphology_parts)>0;
$$;

create function public.validate_reviewed_core_family_v1()
returns trigger language plpgsql set search_path=public,pg_temp set jit=off as $$
declare f record; entry jsonb;
begin
 select * into f from teaching_dictionary_families_with_current_meaning where family_key=new.family_key order by revision desc limit 1;
 if f.family_key is null or not f.is_current_family or f.review_status<>'approved' or f.base_kind<>'free_base'
  or f.revision<>new.family_revision or f.canonical_base_word_id<>new.canonical_base_word_id
  or f.canonical_base_sense_id is null
  or (select count(distinct e#>>'{sense,id}') from jsonb_array_elements(new.meanings)e)<>jsonb_array_length(new.meanings)
  then raise exception 'CORE_FAMILY_REVIEW_IDENTITY_CHANGED';end if;
 for entry in select value from jsonb_array_elements(new.meanings) loop
  if entry is distinct from reviewed_core_family_meaning_snapshot_v1(new.canonical_base_word_id,entry#>>'{sense,id}') then
   raise exception 'CORE_FAMILY_REVIEW_FACTS_CHANGED';end if;
 end loop;
 if not exists(select 1 from jsonb_array_elements(new.meanings)e where e#>>'{sense,id}'=f.canonical_base_sense_id) then
  raise exception 'CORE_FAMILY_PRIMARY_MEANING_REQUIRED';end if;
 return new;
end $$;
create trigger core_family_review_validate before insert on public.teaching_dictionary_core_family_reviews
 for each row execute function public.validate_reviewed_core_family_v1();

create function public.review_teaching_dictionary_core_family_v1(
 p_family text,p_revision integer,p_core_meaning text,p_senses text[],p_actor uuid,p_source text,p_expected_review uuid default null)
returns uuid language plpgsql security definer set search_path=public,pg_temp set jit=off as $$
declare f record; last_id uuid; snapshots jsonb; result uuid;
begin
 if p_actor is null or nullif(btrim(p_source),'') is null or coalesce(cardinality(p_senses),0) not between 1 and 32
  then raise exception 'CORE_FAMILY_REVIEW_REQUIRED';end if;
 select * into f from teaching_dictionary_families_with_current_meaning where family_key=p_family order by revision desc limit 1;
 if f.family_key is null or f.revision<>p_revision then raise exception 'CORE_FAMILY_REVIEW_IDENTITY_CHANGED';end if;
 perform pg_advisory_xact_lock(hashtextextended('reviewed-family-word:'||f.canonical_base_word_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||p_family,0));
 select id into last_id from teaching_dictionary_current_core_families where family_key=p_family;
 if last_id is distinct from p_expected_review then raise exception 'CORE_FAMILY_REVIEW_PREVIEW_CHANGED';end if;
 select jsonb_agg(reviewed_core_family_meaning_snapshot_v1(f.canonical_base_word_id,s) order by s) into snapshots from unnest(p_senses)s;
 insert into teaching_dictionary_core_family_reviews(family_key,family_revision,canonical_base_word_id,core_meaning,meanings,reviewed_by,source_reference)
 values(p_family,p_revision,f.canonical_base_word_id,p_core_meaning,snapshots,p_actor,p_source) returning id into result;
 return result;
end $$;

create function public.reviewed_core_family_accepts_meaning_v1(p_family text,p_word uuid,p_sense text)
returns boolean language sql stable security definer set search_path=public,pg_temp set jit=off as $$
 select exists(select 1 from teaching_dictionary_current_core_families c
  join teaching_dictionary_families_with_current_meaning f on f.family_key=c.family_key and f.revision=c.family_revision
  cross join lateral jsonb_array_elements(c.meanings)e
  where c.family_key=p_family and c.canonical_base_word_id=p_word and f.is_current_family and f.review_status='approved'
   and f.base_kind='free_base' and e#>>'{sense,id}'=p_sense
   and e=reviewed_core_family_meaning_snapshot_v1(p_word,p_sense)
   and not exists(select 1 from canonical_teaching_dictionary_lexical_base_families n where n.family_key=f.family_key and n.revision>f.revision));
$$;

create function public.reviewed_core_family_alias_valid_v1(p_old text)
returns boolean language sql stable security definer set search_path=public,pg_temp set jit=off as $$
 select exists(select 1 from teaching_dictionary_lexical_family_successions s
  join teaching_dictionary_core_family_reviews c on c.id::text=s.equivalence_review->>'coreReviewId' and c.family_key=s.canonical_family_key
  join teaching_dictionary_families_with_current_meaning old on old.family_key=s.old_family_key and old.revision=s.old_revision
  where s.old_family_key=p_old and s.equivalence_review->>'kind'='reviewed_related_core_meanings'
   and old.canonical_base_word_id=s.canonical_base_word_id
   and old.canonical_base_sense_id=s.equivalence_review->>'sourceSenseId'
   and old.base_kind='free_base' and old.review_status='approved'
   and reviewed_core_family_accepts_meaning_v1(s.canonical_family_key,s.canonical_base_word_id,s.canonical_base_sense_id)
   and reviewed_core_family_accepts_meaning_v1(s.canonical_family_key,s.canonical_base_word_id,s.equivalence_review->>'sourceSenseId')
   and not exists(select 1 from canonical_teaching_dictionary_lexical_base_families n where n.family_key=old.family_key and n.revision>old.revision));
$$;

create view public.teaching_dictionary_current_core_family_summaries as
 select c.family_key,c.core_meaning,
  array(select e#>>'{sense,id}' from jsonb_array_elements(c.meanings)e
   where reviewed_core_family_accepts_meaning_v1(c.family_key,c.canonical_base_word_id,e#>>'{sense,id}')) as core_sense_ids
 from public.teaching_dictionary_current_core_families c;
revoke all on public.teaching_dictionary_current_core_family_summaries from public,anon,authenticated;
grant select on public.teaching_dictionary_current_core_family_summaries to service_role;

-- Preserve retirement and exact-equivalence guards. Only an explicit reviewed
-- core scope gains this additional resolution path; unknown meanings fail closed.
do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.resolve_reviewed_family_identity_v1(uuid,text,text)'::regprocedure) into body;
 needle:=$old$  with latest as (
    select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning$old$;
 replacement:=$new$  if p_kind='free_base' and exists(select 1 from teaching_dictionary_current_core_families where canonical_base_word_id=p_word) then
   select array_agg(family_key order by family_key) into candidates from teaching_dictionary_current_core_families
    where canonical_base_word_id=p_word and reviewed_core_family_accepts_meaning_v1(family_key,p_word,p_sense);
   if cardinality(candidates)>1 then raise exception 'FAMILY_IDENTITY_CONFLICT';end if;
   if cardinality(candidates)=1 then return candidates[1];end if;
   raise exception 'CORE_FAMILY_MEANING_REVIEW_REQUIRED';
  end if;
  with latest as (
    select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning$new$;
 if position(needle in body)=0 then raise exception 'CORE_FAMILY_RESOLVER_PREIMAGE_CHANGED';end if;
 -- Only the first candidate lookup, after the retained-relationship guards.
 body:=overlay(body placing replacement from position(needle in body) for length(needle));execute body;

 select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) into body;
 needle:=$old$ if old_effective.base_kind='free_base' and target_effective.base_kind='free_base'$old$;
 replacement:=$new$ if new.equivalence_review->>'kind'='reviewed_related_core_meanings' then
  if old_family.review_status<>'approved' or target.review_status<>'approved'
   or old_effective.base_kind<>'free_base' or target_effective.base_kind<>'free_base'
   or old_family.canonical_base_word_id is distinct from new.canonical_base_word_id
   or target.canonical_base_word_id is distinct from new.canonical_base_word_id
   or target_effective.canonical_base_sense_id is distinct from new.canonical_base_sense_id
   or new.equivalence_review->>'sourceSenseId' is distinct from old_effective.canonical_base_sense_id
   or new.equivalence_review->'oldFamily' is distinct from to_jsonb(old_family)
   or new.equivalence_review->'canonicalFamily' is distinct from to_jsonb(target)
   or nullif(to_jsonb(new)->'classification_review','null'::jsonb) is not null or new.reclassification_reason is not null
   or not exists(select 1 from teaching_dictionary_core_family_reviews c
    where c.id::text=new.equivalence_review->>'coreReviewId' and c.family_key=new.canonical_family_key
     and c.reviewed_by=new.reviewed_by and c.source_reference=new.source_reference and c.reviewed_at>=transaction_timestamp())
   or not reviewed_core_family_accepts_meaning_v1(new.canonical_family_key,new.canonical_base_word_id,old_effective.canonical_base_sense_id)
   or not reviewed_core_family_accepts_meaning_v1(new.canonical_family_key,new.canonical_base_word_id,new.canonical_base_sense_id)
   or exists(select 1 from teaching_dictionary_lexical_family_successions where old_family_key=new.canonical_family_key or canonical_family_key=new.old_family_key)
   then raise exception 'CORE_FAMILY_SUCCESSION_REVIEW_REQUIRED';end if;
  return new;
 end if;
$new$;
 -- Production predates the separate staged classification-review guard. Keep
 -- either preimage intact; do not install that unrelated feature here.
 if position(needle in body)=0 then needle:=' if new.reclassification_reason is not null then';end if;
 if position(needle in body)=0 then raise exception 'CORE_FAMILY_SUCCESSION_PREIMAGE_CHANGED';end if;
 execute overlay(body placing replacement||needle from position(needle in body) for length(needle));

 select pg_get_functiondef('public.review_teaching_dictionary_sense_family_membership(uuid,uuid,text,uuid,text,text,text,text,uuid,text)'::regprocedure) into body;
 needle:=$old$  if p_relationship_kind='free_base' and (v_family.base_kind<>'free_base'$old$;
 replacement:=$new$  if p_action='approve' and p_relationship_kind='free_base'
   and exists(select 1 from teaching_dictionary_current_core_families c where c.family_key=p_family_key)
   and not reviewed_core_family_accepts_meaning_v1(p_family_key,p_word_id,p_sense_id) then
    raise exception 'CORE_FAMILY_MEANING_REVIEW_REQUIRED';end if;
  if p_relationship_kind='free_base' and (v_family.base_kind<>'free_base'$new$;
 if position(needle in body)=0 then raise exception 'CORE_FAMILY_MEMBERSHIP_REVIEW_PREIMAGE_CHANGED';end if;
 body:=replace(body,$old$public.teaching_dictionary_current_sense_family_memberships
    where canonical_word_id=p_word_id and sense_id=p_sense_id$old$,$new$public.teaching_dictionary_reviewed_family_relationships_v1(array[p_word_id])
    where spelling_projection_member and canonical_word_id=p_word_id and sense_id=p_sense_id$new$);
 execute replace(body,needle,replacement);

 select pg_get_functiondef('public.withdraw_dictionary_family_management_member_v1(uuid,uuid,uuid)'::regprocedure) into body;
 needle:='current_link.family_key<>current_link.canonical_family_key';
 if position(needle in body)=0 then raise exception 'CORE_FAMILY_WITHDRAWAL_PREIMAGE_CHANGED';end if;
 execute replace(body,needle,'(current_link.family_key<>current_link.canonical_family_key and not reviewed_core_family_alias_valid_v1(current_link.family_key))');
end $patch$;

-- Canonicalise the current spelling projection without rewriting approvals.
-- Source meaning/parts, exact withdrawal identity and grammatical exclusions stay.
do $patch$
declare body text;
begin
 select pg_get_viewdef('public.teaching_dictionary_current_sense_family_memberships'::regclass,true) into body;
 if position('    e.family_key,' in body)=0 then raise exception 'CORE_FAMILY_MEMBERSHIP_VIEW_CHANGED';end if;
 body:=replace(body,'    e.family_key,',E'    case when reviewed_core_family_alias_valid_v1(e.family_key) then f.canonical_family_key else e.family_key end as family_key,');
 body:=replace(body,'    f.revision AS current_family_revision,',E'    case when reviewed_core_family_alias_valid_v1(e.family_key) then (select max(cf.revision) from teaching_dictionary_families_with_current_meaning cf where cf.family_key=f.canonical_family_key) else f.revision end as current_family_revision,');
 body:=replace(body,$where$WHERE e.action = 'approve'::text AND$where$,$where$WHERE e.action = 'approve'::text AND (not exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=e.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings') or reviewed_core_family_alias_valid_v1(e.family_key)) AND$where$);
 execute 'create or replace view public.teaching_dictionary_current_sense_family_memberships as '||body;

 select pg_get_functiondef('public.teaching_dictionary_reviewed_family_relationships_v1(uuid[])'::regprocedure) into body;
 if position('f.canonical_family_key,f.revision,f.is_current_family,' in body)=0 then raise exception 'CORE_FAMILY_SHARED_READER_CHANGED';end if;
 body:=replace(body,'f.canonical_family_key,f.revision,f.is_current_family,',
  'f.canonical_family_key,f.revision,(f.is_current_family or reviewed_core_family_alias_valid_v1(e.family_key)),');
 body:=replace(body,$where$where e.action='approve'$where$,$where$where e.action='approve' and (not exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=e.family_key and cs.equivalence_review->>'kind'='reviewed_related_core_meanings') or reviewed_core_family_alias_valid_v1(e.family_key))$where$);
 execute body;

 select pg_get_functiondef('public.teaching_dictionary_spelling_family_memberships_v1(uuid[],text[])'::regprocedure) into body;
 body:=replace(body,'where e.family_key=any(p_families) order by',
  'where (e.family_key=any(p_families) or exists(select 1 from teaching_dictionary_lexical_family_successions cs where cs.old_family_key=e.family_key and cs.canonical_family_key=any(p_families) and reviewed_core_family_alias_valid_v1(e.family_key))) order by');
 body:=replace(body,'(p_families is null or r.family_key=any(p_families))',
  '(p_families is null or r.family_key=any(p_families) or (r.canonical_family_key=any(p_families) and reviewed_core_family_alias_valid_v1(r.family_key)))');
 body:=replace(body,'r.sense_morphology_id,r.family_key,',
  'r.sense_morphology_id,case when reviewed_core_family_alias_valid_v1(r.family_key) then r.canonical_family_key else r.family_key end,');
 body:=replace(body,'r.current_family_revision,r.component_part_id,',
  'case when reviewed_core_family_alias_valid_v1(r.family_key) then (select max(cf.revision) from teaching_dictionary_families_with_current_meaning cf where cf.family_key=r.canonical_family_key) else r.current_family_revision end,r.component_part_id,');
 execute body;
end $patch$;

revoke all on function public.reviewed_core_family_meaning_snapshot_v1(uuid,text),
 public.validate_reviewed_core_family_v1(),public.review_teaching_dictionary_core_family_v1(text,integer,text,text[],uuid,text,uuid),
 public.reviewed_core_family_accepts_meaning_v1(text,uuid,text),public.reviewed_core_family_alias_valid_v1(text)
 from public,anon,authenticated;
grant execute on function public.reviewed_core_family_meaning_snapshot_v1(uuid,text),
 public.review_teaching_dictionary_core_family_v1(text,integer,text,text[],uuid,text,uuid),
 public.reviewed_core_family_accepts_meaning_v1(text,uuid,text),public.reviewed_core_family_alias_valid_v1(text) to service_role;
notify pgrst,'reload schema';
commit;
