begin;
set local lock_timeout='5s';
set local statement_timeout='45s';

-- Recognise an exact approval transfer inside the transaction that records a
-- reviewed identity succession. No caller-controlled bypass flag is provided.
create or replace function public.is_reviewed_family_identity_transfer_v1(p_event uuid)
-- AFTER INSERT must see its just-inserted audit event. A STABLE snapshot would
-- miss that event and incorrectly treat the transfer as a fresh teaching edit.
returns boolean language sql volatile security definer
set search_path=public,pg_temp set jit=off as $function$
 select exists(
  select 1 from teaching_dictionary_sense_family_membership_events e
  join teaching_dictionary_lexical_family_successions s
    on e.family_key in(s.old_family_key,s.canonical_family_key)
   and e.source_reference=s.source_reference and e.reviewed_by=s.reviewed_by
  join canonical_teaching_dictionary_lexical_base_families old_family
    on old_family.family_key=s.old_family_key and old_family.revision=s.old_revision
  join canonical_teaching_dictionary_lexical_base_families target
    on target.family_key=s.canonical_family_key and target.revision=s.canonical_revision
  join lateral(
    select previous.* from teaching_dictionary_sense_family_membership_events previous
    where previous.family_key=s.old_family_key and previous.canonical_word_id=e.canonical_word_id
     and previous.sense_id=e.sense_id and previous.component_part_id=e.component_part_id
     and previous.event_sequence<e.event_sequence
    order by previous.event_sequence desc limit 1
  ) original on original.action='approve' and original.sense_morphology_id=e.sense_morphology_id
    and original.relationship_kind=e.relationship_kind
  join teaching_dictionary_current_sense_morphology m
    on m.id=e.sense_morphology_id and m.canonical_word_id=e.canonical_word_id and m.sense_id=e.sense_id
  where e.id=p_event and e.reviewed_at>=transaction_timestamp() and s.reviewed_at>=transaction_timestamp()
   and e.xmin::text::bigint=mod(pg_current_xact_id_if_assigned()::text::numeric,4294967296)::bigint
   and s.xmin::text::bigint=mod(pg_current_xact_id_if_assigned()::text::numeric,4294967296)::bigint
   and s.reclassification_reason is null and to_jsonb(s)->>'classification_review' is null
   and old_family.canonical_base_word_id=target.canonical_base_word_id
   and old_family.base_kind=target.base_kind and old_family.base_part_of_speech=target.base_part_of_speech
   and not exists(select 1 from teaching_dictionary_family_meaning_changes ch
     where ch.canonical_word_id=s.canonical_base_word_id and ch.sense_id=s.canonical_base_sense_id
      and ch.changed_at>=s.reviewed_at)
   and (select g.relation_kind from teaching_dictionary_grammatical_family_links g
      where g.family_key=s.old_family_key and g.canonical_word_id=e.canonical_word_id)
    is not distinct from (select g.relation_kind from teaching_dictionary_grammatical_family_links g
      where g.family_key=s.canonical_family_key and g.canonical_word_id=e.canonical_word_id)
   and ((e.action='approve' and e.family_key=s.canonical_family_key)
     or (e.action='withdraw' and e.family_key=s.old_family_key and exists(
       select 1 from teaching_dictionary_current_sense_family_memberships canonical_link
       join teaching_dictionary_sense_family_membership_events approved on approved.id=canonical_link.id
       where canonical_link.family_key=s.canonical_family_key and canonical_link.canonical_word_id=e.canonical_word_id
        and canonical_link.sense_id=e.sense_id and canonical_link.component_part_id=e.component_part_id
        and canonical_link.sense_morphology_id=e.sense_morphology_id and canonical_link.relationship_kind=e.relationship_kind
        and approved.source_reference=s.source_reference and approved.reviewed_by=s.reviewed_by
        and approved.reviewed_at>=transaction_timestamp()
        and approved.xmin::text::bigint=mod(pg_current_xact_id_if_assigned()::text::numeric,4294967296)::bigint
     )))
 );
$function$;
revoke all on function public.is_reviewed_family_identity_transfer_v1(uuid) from public,anon,authenticated;
grant execute on function public.is_reviewed_family_identity_transfer_v1(uuid) to service_role;

-- Keep every existing refresh path, including real approvals, withdrawals and
-- meaning/parts changes. Only the proven identity transfer above needs no new
-- lesson-content task or learner-intake refresh.
do $patch$
declare name text; body text; guard text:=E'\n  if tg_table_name=''teaching_dictionary_sense_family_membership_events'' and tg_op=''INSERT'' then\n    if public.is_reviewed_family_identity_transfer_v1(new.id) then return new; end if;\n  end if;\n';
begin
 foreach name in array array['queue_dictionary_suffix_fact_refresh_trigger','enqueue_adle_intake_word_readiness_change'] loop
  select pg_get_functiondef(to_regprocedure('public.'||name||'()')) into body;
  if body is null then raise exception 'FAMILY_IDENTITY_REFRESH_PREIMAGE_MISSING';end if;
  if position('is_reviewed_family_identity_transfer_v1' in body)>0 then continue;end if;
  if position(E'\nbegin\n' in body)=0 then raise exception 'FAMILY_IDENTITY_REFRESH_PREIMAGE_CHANGED';end if;
  execute replace(body,E'\nbegin\n',E'\nbegin\n'||guard);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
