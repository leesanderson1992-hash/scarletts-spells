begin;
-- A legacy family without a sense ID can be reused with the newly reviewed
-- base meaning. A sense-bound family must keep its exact approved meaning.
do $$
declare old text;updated text;witness text:='and canonical_base_word_id=p_base)';
begin
 select pg_get_functiondef('public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text)'::regprocedure) into old;
 updated:=replace(old,witness,'and canonical_base_word_id=p_base and (canonical_base_sense_id is null or canonical_base_sense_id=p_base_sense))');
 if updated=old then raise exception 'PAST_FAMILY_CONTEXT_GUARD_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
