begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

-- A fresh named core review can certify an unchanged approved component after
-- the legacy family receives its precise meaning reference. It cannot revive
-- withdrawn, removed, grammatical or superseded-analysis links: the callers
-- retain every one of those independent guards.
create function public.reviewed_core_covers_family_meaning_change_v1(p_event uuid,p_changed_at timestamptz)
returns boolean language sql stable security definer
set search_path=public,pg_temp set jit=off as $$
 with approval as (
  select e.* from teaching_dictionary_sense_family_membership_events e
  where e.id=p_event and e.action='approve'
 ), family as (
  select f.* from teaching_dictionary_families_with_current_meaning f
  join approval e on e.family_key=f.family_key
  order by f.revision desc limit 1
 )
 select exists(
  select 1 from approval e join family f on true
  join teaching_dictionary_current_core_families c on c.family_key=f.canonical_family_key
  where f.review_status='approved' and f.base_kind='free_base'
   and c.reviewed_at>=p_changed_at
   and (
    (e.relationship_kind='free_base' and e.canonical_word_id=f.canonical_base_word_id
     and e.sense_id=f.canonical_base_sense_id
     and exists(select 1 from canonical_teaching_dictionary_lexical_base_families original
      where original.family_key=f.family_key and original.revision=f.revision
       and original.base_meaning=e.base_meaning)
     and reviewed_core_family_accepts_meaning_v1(c.family_key,e.canonical_word_id,e.sense_id)
     and exists(select 1 from teaching_dictionary_current_sense_morphology m
      cross join lateral jsonb_array_elements(m.morphology_parts) part
      where m.id=e.sense_morphology_id and m.canonical_word_id=e.canonical_word_id
       and m.sense_id=e.sense_id and part->>'id'=e.component_part_id
       and part->>'kind'='base'
       and lower(btrim(part->>'sourceText'))=lower(btrim(f.base_lemma))
       and lower(btrim(part->>'surfaceText'))=lower(btrim(f.base_lemma))))
    or exists(select 1 from teaching_dictionary_lexical_family_successions s
     join teaching_dictionary_core_family_reviews proof on proof.id::text=s.equivalence_review->>'coreReviewId'
     where s.old_family_key=e.family_key
      and s.equivalence_review->>'kind'='reviewed_related_core_meanings'
      and s.equivalence_review#>>'{oldFamily,base_meaning}'=e.base_meaning
      and proof.reviewed_at>=p_changed_at
      and reviewed_core_family_alias_valid_v1(s.old_family_key))
   )
 );
$$;
revoke all on function public.reviewed_core_covers_family_meaning_change_v1(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.reviewed_core_covers_family_meaning_change_v1(uuid,timestamptz) to service_role;

do $patch$
declare body text; needle text; replacement text;
begin
 select pg_get_functiondef('public.teaching_dictionary_reviewed_family_relationships_v1(uuid[])'::regprocedure) into body;
 needle:='ch.changed_at>=e.reviewed_at';
 replacement:='ch.changed_at>=e.reviewed_at and not public.reviewed_core_covers_family_meaning_change_v1(e.id,ch.changed_at)';
 if position(needle in body)=0 or position('reviewed_core_covers_family_meaning_change_v1' in body)>0 then
  raise exception 'REVIEWED_CORE_SHARED_READER_PREIMAGE_CHANGED';
 end if;
 execute replace(body,needle,replacement);
 select pg_get_viewdef('public.teaching_dictionary_current_sense_family_memberships'::regclass,true) into body;
 needle:='(change.changed_at IS NULL OR change.changed_at < e.reviewed_at)';
 replacement:='(change.changed_at IS NULL OR change.changed_at < e.reviewed_at OR public.reviewed_core_covers_family_meaning_change_v1(e.id,change.changed_at))';
 if position(needle in body)=0 or position('reviewed_core_covers_family_meaning_change_v1' in body)>0 then
  raise exception 'REVIEWED_CORE_LEGACY_VIEW_PREIMAGE_CHANGED';
 end if;
 execute 'create or replace view public.teaching_dictionary_current_sense_family_memberships as '||replace(body,needle,replacement);
end $patch$;
notify pgrst,'reload schema';
commit;
