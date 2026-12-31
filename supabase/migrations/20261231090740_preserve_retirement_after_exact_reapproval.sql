begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- A normal workbook retry may renew an identical approval. Keep the reviewed
-- source event as immutable evidence while validating the latest exact facts.
do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.resolve_reviewed_retired_family_target_v1(text)'::regprocedure) into body;
 needle:=$old$  where id=(review->>'retainedMembershipId')::uuid
   and canonical_word_id=$old$;
 replacement:=$new$  where exists(select 1 from teaching_dictionary_sense_family_membership_events original
    where original.id=(review->>'retainedMembershipId')::uuid and original.action='approve'
     and original.reviewed_at<=r.retired_at
     and original.canonical_word_id=(review->>'sourceWordId')::uuid
     and original.sense_id=review->>'sourceSenseId' and original.family_key=review->>'targetFamilyKey'
     and original.sense_morphology_id=(review->>'sourceMorphologyId')::uuid
     and original.component_part_id=review->>'componentPartId'
     and original.relationship_kind=review->>'relationshipKind'
     and original.reviewed_at<=teaching_dictionary_current_sense_family_memberships.reviewed_at)
   and canonical_word_id=$new$;
 if position(needle in body)=0 then raise exception 'RETIRED_FAMILY_MEMBERSHIP_PREIMAGE_CHANGED'; end if;
 execute replace(body,needle,replacement);
end $patch$;
notify pgrst,'reload schema';
commit;
