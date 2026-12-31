-- Align an already installed staging core validator with the optional-column
-- handling in the corrected initial migration. Existing classification and
-- sense-split guards remain exactly as each environment already defines them.
do $patch$
declare body text; old_clause text; new_clause text;
begin
 select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) into body;
 old_clause:='or new.classification_review is not null or new.reclassification_reason is not null';
 new_clause:=$clause$or nullif(to_jsonb(new)->'classification_review','null'::jsonb) is not null or new.reclassification_reason is not null$clause$;
 if position(old_clause in body)>0 then
  execute replace(body,old_clause,new_clause);
 elsif position(new_clause in body)=0 then
  raise exception 'CORE_FAMILY_SUCCESSION_COMPATIBILITY_PREIMAGE_CHANGED';
 end if;
end $patch$;
