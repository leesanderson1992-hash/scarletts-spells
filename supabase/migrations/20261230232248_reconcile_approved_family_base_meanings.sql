begin;
set local lock_timeout='5s';
set local statement_timeout='45s';

-- Reuse an explicit, current approval. This records only the missing legacy
-- meaning reference: no new membership, family, meaning, lesson or group.
create function public.reconcile_approved_family_base_meaning_v1(
 p_family text,p_revision integer,p_membership uuid,p_actor uuid,p_reference text)
returns boolean language plpgsql security definer
set search_path=public,pg_temp set jit=off as $function$
declare original record; f record; link record; sense jsonb; part jsonb; w record;
 existing text;
begin
 if p_actor is null or p_revision is null or not exists(select 1 from auth.users where id=p_actor)
   or nullif(btrim(p_reference),'') is null then
   raise exception 'FAMILY_BASE_RECONCILIATION_REVIEWER_REQUIRED';end if;
 select * into original from teaching_dictionary_sense_family_membership_events
  where id=p_membership and family_key=p_family and action='approve';
 if original.id is null or original.relationship_kind<>'free_base' then
  raise exception 'FAMILY_BASE_RECONCILIATION_APPROVAL_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended('reviewed-family-word:'||original.canonical_word_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||p_family,0));
 perform pg_advisory_xact_lock(hashtextextended('sense-morphology:'||original.canonical_word_id::text||':'||original.sense_id,0));
 perform pg_advisory_xact_lock(hashtextextended('sense-family-membership:'||original.canonical_word_id::text||':'||original.sense_id,0));
 perform 1 from canonical_teaching_dictionary_lexical_base_families
  where family_key=p_family order by revision desc limit 1 for update;
 select * into f from teaching_dictionary_families_with_current_meaning
  where family_key=p_family order by revision desc limit 1;
 if f.family_key is null or not f.is_current_family or f.review_status<>'approved'
  or f.base_kind<>'free_base' or f.canonical_family_key<>p_family
  or f.revision<>p_revision or f.canonical_base_word_id is distinct from original.canonical_word_id then
  raise exception 'FAMILY_BASE_RECONCILIATION_FAMILY_CHANGED';end if;
 select * into w from canonical_teaching_dictionary_words where id=original.canonical_word_id for share;
 if w.row_status<>'active' or w.review_status<>'approved_for_first_exposure' or w.dialect_code<>'en-GB' then
  raise exception 'FAMILY_BASE_RECONCILIATION_WORD_REVIEW_REQUIRED';end if;
 perform 1 from teaching_dictionary_reviewed_sense_sets where canonical_word_id=w.id for share;
 select s into sense from teaching_dictionary_reviewed_sense_sets r,
  lateral jsonb_array_elements(r.sense_set->'senses') s
  where r.canonical_word_id=w.id and s->>'id'=original.sense_id;
 if sense is null or nullif(btrim(sense->>'definition'),'') is null
  or sense->>'partOfSpeech' is distinct from f.base_part_of_speech then
  raise exception 'FAMILY_BASE_RECONCILIATION_MEANING_REVIEW_REQUIRED';end if;
 select * into link from teaching_dictionary_reviewed_family_relationships_v1(array[w.id])
  where id=p_membership and relationship_kind='free_base' and spelling_projection_member
   and is_current_family and family_key=canonical_family_key;
 if link.id is null then raise exception 'FAMILY_BASE_RECONCILIATION_APPROVAL_CHANGED';end if;
 if (select count(distinct r.sense_id) from teaching_dictionary_reviewed_family_relationships_v1(array[w.id]) r
    where r.family_key=p_family and r.relationship_kind='free_base' and r.spelling_projection_member)<>1 then
  raise exception 'FAMILY_BASE_RECONCILIATION_MEANING_CHOICE_REQUIRED';end if;
 part:=link.morphology_parts->0;
 if jsonb_array_length(link.morphology_parts) is distinct from 1 or part->>'id' is distinct from link.component_part_id
  or part->>'kind' is distinct from 'base' or part->>'sourceText' is distinct from f.base_lemma
  or part->>'surfaceText' is distinct from w.display_word then
  raise exception 'FAMILY_BASE_RECONCILIATION_WHOLE_BASE_REQUIRED';end if;
 if exists(select 1 from teaching_dictionary_family_meaning_changes ch
  where ch.canonical_word_id=w.id and ch.sense_id=original.sense_id and ch.changed_at>=original.reviewed_at) then
  raise exception 'FAMILY_BASE_RECONCILIATION_MEANING_CHANGED';end if;
 if exists(select 1 from (select distinct on(family_key) * from teaching_dictionary_families_with_current_meaning
    where canonical_base_word_id=w.id order by family_key,revision desc) other
  where other.is_current_family and other.family_key<>p_family and (
   other.canonical_base_sense_id=original.sense_id or (other.canonical_base_sense_id is null
    and other.base_kind=f.base_kind and other.base_part_of_speech=f.base_part_of_speech))) then
  raise exception 'FAMILY_BASE_RECONCILIATION_COMPETING_FAMILY';end if;
 if f.canonical_base_sense_id is not null then
  if f.canonical_base_sense_id<>original.sense_id then
   raise exception 'FAMILY_BASE_RECONCILIATION_MEANING_CONFLICT';end if;
  return false;
 end if;
 insert into teaching_dictionary_legacy_family_sense_anchors
  (family_key,canonical_word_id,sense_id,reviewed_by,source_reference)
 values(p_family,w.id,original.sense_id,p_actor,
  'Existing approved base membership '||p_membership::text||'; '||p_reference)
 on conflict(family_key) do nothing;
 select sense_id into existing from teaching_dictionary_legacy_family_sense_anchors where family_key=p_family;
 if existing is distinct from original.sense_id then raise exception 'FAMILY_BASE_RECONCILIATION_MEANING_CONFLICT';end if;
 return true;
end $function$;
revoke all on function public.reconcile_approved_family_base_meaning_v1(text,integer,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reconcile_approved_family_base_meaning_v1(text,integer,uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
