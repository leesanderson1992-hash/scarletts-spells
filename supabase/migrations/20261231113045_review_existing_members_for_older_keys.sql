begin;
-- A reviewer may preserve an already-approved member of the same teaching base
-- even when the old import never stored that exact word/sense row. This creates
-- a key mapping only, never a membership or lesson admission.
do $$
declare body text; needle text;
begin
 select pg_get_functiondef('public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text)'::regprocedure) into body;
 needle:='or exists(select 1 from teaching_dictionary_sense_family_membership_events where family_key=p_family and canonical_word_id=word_id))';
 if position(needle in body)=0 then raise exception 'FAMILY_DISPOSITION_SCOPE_PREIMAGE'; end if;
 body:=replace(body,needle,'or exists(select 1 from teaching_dictionary_sense_family_membership_events where family_key=p_family and canonical_word_id=word_id)
    or exists(select 1 from teaching_dictionary_current_sense_family_memberships m join teaching_dictionary_families_with_current_meaning f on f.family_key=m.family_key and f.is_current_family and f.review_status=''approved''
     where m.canonical_word_id=word_id and f.canonical_base_word_id=original.canonical_base_word_id))');
 execute body;
end $$;
notify pgrst,'reload schema';
commit;
