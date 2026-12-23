-- Add the separately released Y-to-I spelling lesson without rewriting issued lessons.
begin;
alter table public.teaching_dictionary_ed_lesson_choices drop constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check;
alter table public.teaching_dictionary_ed_lesson_choices add constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_Y_TO_I','D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND'));
alter table public.teaching_dictionary_staging_ing_meaning_choices drop constraint td_staging_ending_choice_skill_check;
alter table public.teaching_dictionary_staging_ing_meaning_choices add constraint td_staging_ending_choice_skill_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_Y_TO_I','D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y'));
do $migration$
declare d text;
begin
 select pg_get_functiondef('public.adle_ing_word_valid_v1(jsonb)'::regprocedure) into d;
 if strpos(d, 'when ''D4_INF_PAST_TENSE_ED_REGULAR'' then ''regular''')=0 then raise exception 'Expected canonical ending validator'; end if;
 d:=replace(d, 'when ''D4_INF_PAST_TENSE_ED_REGULAR'' then ''regular''', 'when ''D4_INF_PAST_TENSE_ED_Y_TO_I'' then ''y_to_i'' when ''D4_INF_PAST_TENSE_ED_REGULAR'' then ''regular''');
 d:=replace(d, '  expected:=case rule', '  if rule=''y_to_i'' and (base!~''[^aeiou]y$'' or not exists(select 1 from jsonb_array_elements(w#>''{facts,transformations}'') t where t->>''type''=''change_final_y_to_i'')) then return false; end if;' || chr(10) || '  expected:=case rule when ''y_to_i'' then left(base,-1)||''ied''');
 d:=replace(d, '(''D4_INF_PAST_TENSE_ED_REGULAR'',''D4_INF_PAST_TENSE_ED_DROP_E'',''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'')', '(''D4_INF_PAST_TENSE_ED_REGULAR'',''D4_INF_PAST_TENSE_ED_DROP_E'',''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',''D4_INF_PAST_TENSE_ED_Y_TO_I'')');
 execute d;
 select pg_get_functiondef('public.publish_adle_ing_package_v1(jsonb,text,text)'::regprocedure) into d;
 d:=replace(d, '(''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',', '(''D4_INF_PAST_TENSE_ED_Y_TO_I'',''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',');
 execute d;
 select pg_get_functiondef('public.adle_ing_snapshot_valid_v3(jsonb)'::regprocedure) into d;
 if strpos(d, 'l->>''microSkillKey''=''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT''')=0 then raise exception 'Expected versioned six-target validator'; end if;
 d:=replace(d, 'l->>''microSkillKey''=''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT''', 'l->>''microSkillKey'' in (''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',''D4_INF_PAST_TENSE_ED_Y_TO_I'')');
 execute d;
end $migration$;
commit;
