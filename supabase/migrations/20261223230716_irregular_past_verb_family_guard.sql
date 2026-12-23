begin;
-- A simple-past relationship uses an approved verb base family; supporting
-- homograph noun families remain separate shared Dictionary facts.
do $$
declare old text;updated text;
begin
 select pg_get_functiondef('public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text)'::regprocedure) into old;
 updated:=replace(old,'and canonical_base_word_id=p_base and (canonical_base_sense_id','and canonical_base_word_id=p_base and base_part_of_speech=''verb'' and (canonical_base_sense_id');
 if updated=old then raise exception 'PAST_VERB_FAMILY_GUARD_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
