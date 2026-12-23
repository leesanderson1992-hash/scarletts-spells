begin;
-- The workbook reviews the selected grammatical base meaning and the existing
-- lexical family separately. Reusing a legacy family must not rewrite its
-- historic base-sense evidence merely because a refined sense has a new ID.
do $$
declare old text;updated text;
begin
 select pg_get_functiondef('public.save_reviewed_irregular_past_choice(uuid,text,timestamptz,uuid,text,timestamptz,text,text,text,text,text,uuid,text)'::regprocedure) into old;
 updated:=replace(old,' and canonical_base_sense_id=p_base_sense','');
 if old=updated then raise exception 'PAST_FAMILY_BASE_ID_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
