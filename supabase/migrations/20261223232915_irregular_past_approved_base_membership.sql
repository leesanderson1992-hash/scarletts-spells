begin;
-- Reuse an explicitly approved selected-sense free-base membership, while
-- preserving a family's original primary meaning and all historical bindings.
-- A spelling match or a membership in a different sense is insufficient.
do $$
declare old text;updated text;
begin
 select pg_get_functiondef('public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text)'::regprocedure) into old;
 updated:=replace(old,
 'and canonical_base_word_id=p_base and base_part_of_speech=''verb'' and (canonical_base_sense_id is null or canonical_base_sense_id=p_base_sense)',
 $guard$and canonical_base_word_id=p_base and base_part_of_speech='verb' and (canonical_base_sense_id is null or canonical_base_sense_id=p_base_sense or exists(
   select 1 from public.teaching_dictionary_current_sense_family_memberships fm
   join public.teaching_dictionary_current_sense_morphology ma on ma.id=fm.sense_morphology_id and ma.canonical_word_id=fm.canonical_word_id and ma.sense_id=fm.sense_id
   join public.canonical_teaching_dictionary_words bw on bw.id=ma.canonical_word_id
   where fm.canonical_word_id=p_base and fm.sense_id=p_base_sense and fm.family_key=p_family and fm.relationship_kind='free_base'
   and exists(select 1 from jsonb_array_elements(ma.morphology_parts) part where part->>'id'=fm.component_part_id and part->>'kind'='base' and part->>'sourceText'=bw.normalised_word and part->>'surfaceText'=bw.normalised_word)
 ))$guard$);
 if updated=old then raise exception 'PAST_APPROVED_MEMBERSHIP_GUARD_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
