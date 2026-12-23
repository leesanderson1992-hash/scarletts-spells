begin;
-- Only newly published Y-to-I lessons opt into the new question. Historic
-- snapshots remain valid and keep their original question/progress identity.
do $migration$
declare body text; witness text := $old$  all_six:=l->'sixWordPracticeVersion' in ('1'::jsonb,'2'::jsonb);$old$;
begin
 select pg_get_functiondef('public.adle_ing_snapshot_valid_v3(jsonb)'::regprocedure) into body;
 if position($marker$if l ? 'yToIQuestionVersion'$marker$ in body)>0 then return;end if;
 if (length(body)-length(replace(body,witness,'')))/length(witness)<>1 then
   raise exception 'Y_TO_I_QUESTION_VALIDATOR_CHANGED';
 end if;
 execute replace(body,witness,$new$  if l ? 'yToIQuestionVersion' and (
    l->'yToIQuestionVersion' is distinct from '1'::jsonb
    or l->>'microSkillKey' is distinct from 'D4_INF_PAST_TENSE_ED_Y_TO_I'
    or l->'canonicalFactsVersion' is distinct from '1'::jsonb
  ) then return false;end if;
$new$ || witness);
end $migration$;
commit;
