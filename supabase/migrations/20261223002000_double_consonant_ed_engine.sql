-- Add one separately published spelling lesson. Keep historical snapshot rules.
begin;
alter table public.teaching_dictionary_ed_lesson_choices drop constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check;
alter table public.teaching_dictionary_ed_lesson_choices add constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND'));
alter table public.teaching_dictionary_staging_ing_meaning_choices drop constraint td_staging_ending_choice_skill_check;
alter table public.teaching_dictionary_staging_ing_meaning_choices add constraint td_staging_ending_choice_skill_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT','D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y'));
do $migration$
declare d text; old text; new text;
begin
 select pg_get_functiondef('public.adle_ing_word_valid_v1(jsonb)'::regprocedure) into d;
 d:=replace(d, 'when ''D4_INF_PAST_TENSE_ED_REGULAR'' then ''regular''', 'when ''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'' then ''double_final_consonant'' when ''D4_INF_PAST_TENSE_ED_REGULAR'' then ''regular''');
 old:='    if w ? ''facts'' then';
 new:=$code$    if w->>'microSkillKey'='D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT' then
      n:=(w#>>'{baseFacts,pronunciation,spokenSyllableCount}')::integer;
      stresses:=string_to_array(w#>>'{baseFacts,pronunciation,stressPattern}','-');
      if n is null or n<1 or cardinality(stresses) is distinct from n
        or (base~'[aeiou]{2}[b-df-hj-np-tv-z]$' and base!~'qu[aeiou][b-df-hj-np-tv-z]$') then return false; end if;
      if pattern='british_final_l' then
        if right(base,1)<>'l' or n<2 or stresses[n] is distinct from 'unstressed' then return false; end if;
      elsif stresses[n] is distinct from 'primary' or (pattern='short_cvc' and n<>1) or (pattern='stressed_final_syllable' and n<2) then return false;
      end if;
    elsif w ? 'facts' then$code$;
 if strpos(d,old)=0 then raise exception 'Expected existing doubling validator';end if;
 d:=replace(d,old,new);
 d:=replace(d, 'base||right(base,1)||''ing''', 'base||right(base,1)||case when w->>''microSkillKey''=''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'' then ''ed'' else ''ing'' end');
 d:=replace(d, '(''D4_INF_PAST_TENSE_ED_REGULAR'',''D4_INF_PAST_TENSE_ED_DROP_E'')', '(''D4_INF_PAST_TENSE_ED_REGULAR'',''D4_INF_PAST_TENSE_ED_DROP_E'',''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'')');
 execute d;

 select pg_get_functiondef('public.publish_adle_ing_package_v1(jsonb,text,text)'::regprocedure) into d;
 -- Extend only the supported-key lists, retaining all word/approval/authority guards.
 d:=replace(d, '(''D4_INF_PAST_TENSE_ED_DROP_E'',', '(''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',''D4_INF_PAST_TENSE_ED_DROP_E'',');
 d:=replace(d, '(''D4_INF_PAST_TENSE_ED_REGULAR'',', '(''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'',''D4_INF_PAST_TENSE_ED_REGULAR'',');
 if strpos(d,'''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT''')=0 then raise exception 'Expected published -ed key lists';end if;
 execute d;

 select pg_get_functiondef('public.adle_ing_snapshot_valid_v3(jsonb)'::regprocedure) into d;
 d:=replace(d,'practice_count integer;','practice_count integer; build_count integer;');
 d:=replace(d, 'all_six:=l->''sixWordPracticeVersion''=''1''::jsonb;', 'all_six:=l->''sixWordPracticeVersion'' in (''1''::jsonb,''2''::jsonb);');
 old:='if l ? ''sixWordPracticeVersion'' and (not coalesce(all_six,false) or l->>''microSkillKey''<>''D4_INF_PAST_TENSE_ED_DROP_E'' or n>4) then return false; end if;';
 new:='if l ? ''sixWordPracticeVersion'' and not ((l->''sixWordPracticeVersion''=''1''::jsonb and l->>''microSkillKey''=''D4_INF_PAST_TENSE_ED_DROP_E'' and n<=4) or (l->''sixWordPracticeVersion''=''2''::jsonb and l->>''microSkillKey''=''D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT'')) then return false; end if;';
 if strpos(d,old)=0 then raise exception 'Expected versioned six-word snapshot guard';end if;
 d:=replace(d,old,new);
 d:=replace(d,'practice_count:=case when all_six then 6 else n end;', 'practice_count:=case when all_six then 6 else n end; build_count:=case when l->''sixWordPracticeVersion''=''2''::jsonb then greatest(4,n) else 3 end;');
 d:=replace(d,'<>19+practice_count','<>16+build_count+practice_count');
 execute d;

 select pg_get_functiondef('public.complete_adle_ing_lesson_v1(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)'::regprocedure) into d;
 d:=replace(d,'lesson->''sixWordPracticeVersion''=''1''::jsonb','lesson->''sixWordPracticeVersion'' in (''1''::jsonb,''2''::jsonb)');
 old:='jsonb_array_length(state->''scrabbleComplete'')<>3';
 new:='jsonb_array_length(state->''scrabbleComplete'')<>(case when lesson->''sixWordPracticeVersion''=''2''::jsonb then greatest(4,queued) else 3 end)';
 if strpos(d,old)=0 then raise exception 'Expected existing Build Finish guard';end if;
 d:=replace(d,old,new);
 execute d;
end $migration$;
commit;
