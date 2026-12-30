begin;
set local lock_timeout='5s';
set local statement_timeout='45s';

-- This narrow writer retains the existing reviewed event authority. It neither
-- removes a whole spelling family nor edits aliases, grammar, lessons or groups.
create or replace function public.withdraw_dictionary_family_management_member_v1(
 p_request uuid,p_membership uuid,p_actor uuid)
returns uuid language plpgsql security definer
set search_path=public,pg_temp set jit=off
as $function$
declare original record; current_link record; previous record; reference text;
begin
 if p_request is null or p_membership is null or p_actor is null
  or not exists(select 1 from auth.users where id=p_actor)
  then raise exception 'FAMILY_MANAGEMENT_REVIEWER_REQUIRED';end if;
 select * into original from teaching_dictionary_sense_family_membership_events
  where id=p_membership and action='approve';
 if original.id is null then raise exception 'FAMILY_MANAGEMENT_MEMBERSHIP_REQUIRED';end if;
 reference:='Family management exact membership removal '||p_membership::text;
 perform pg_advisory_xact_lock(hashtextextended('sense-family-membership:'||original.canonical_word_id::text||':'||original.sense_id,0));
 perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||original.family_key,0));
 select * into previous from teaching_dictionary_sense_family_membership_events where request_id=p_request;
 if previous.id is not null then
  if previous.canonical_word_id<>original.canonical_word_id or previous.sense_id<>original.sense_id
   or previous.sense_morphology_id<>original.sense_morphology_id or previous.family_key<>original.family_key
   or previous.component_part_id<>original.component_part_id or previous.relationship_kind<>original.relationship_kind
   or previous.action<>'withdraw' or previous.reviewed_by<>p_actor or previous.source_reference<>reference
   then raise exception 'FAMILY_MANAGEMENT_REQUEST_CONFLICT';end if;
  return previous.id;
 end if;
 select * into current_link from teaching_dictionary_reviewed_family_relationships_v1(array[original.canonical_word_id])
  where id=p_membership;
 if current_link.id is null then raise exception 'FAMILY_MANAGEMENT_MEMBERSHIP_CHANGED';end if;
 if current_link.canonical_word_id=current_link.base_id or current_link.relationship_kind='free_base'
  then raise exception 'FAMILY_MANAGEMENT_BASE_PROTECTED';end if;
 if not current_link.spelling_projection_member
  then raise exception 'FAMILY_MANAGEMENT_GRAMMAR_REVIEW_REQUIRED';end if;
 if not current_link.is_current_family or current_link.family_key<>current_link.canonical_family_key
  then raise exception 'FAMILY_MANAGEMENT_OLDER_SOURCE_REVIEW_REQUIRED';end if;
 return review_teaching_dictionary_sense_family_membership(
  p_request,original.canonical_word_id,original.sense_id,original.sense_morphology_id,
  original.family_key,original.component_part_id,original.relationship_kind,
  'withdraw',p_actor,reference);
end $function$;
revoke all on function public.withdraw_dictionary_family_management_member_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.withdraw_dictionary_family_management_member_v1(uuid,uuid,uuid) to service_role;
commit;
