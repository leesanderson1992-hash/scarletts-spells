-- Preserve explicit complete-base choices and support Regular -ed meaning selection.
begin;
alter table public.teaching_dictionary_staging_ing_meaning_choices drop constraint teaching_dictionary_staging_ing_meaning_choices_micro_skill_key_check;
alter table public.teaching_dictionary_staging_ing_meaning_choices add constraint teaching_dictionary_staging_ing_meaning_choices_micro_skill_key_check check (micro_skill_key in ('D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y'));
CREATE OR REPLACE FUNCTION public.adle_ing_word_valid_v1(w jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer; stresses text[]; pattern text:=w->>'doublingPattern'; rule text; base text:=w->>'base'; spelling text:=w->>'word'; expected text;
begin
  rule:=case w->>'microSkillKey' when 'D4_INF_PAST_TENSE_ED_REGULAR' then 'regular' when 'D4_INF_ING_ENDINGS_REGULAR' then 'regular'
    when 'D4_INF_ING_ENDINGS_DROP_E' then 'drop_e'
    when 'D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT' then 'double_final_consonant'
    when 'D4_INF_ING_ENDINGS_IE_TO_Y' then 'ie_to_y' end;
  if rule is null or coalesce(base,'')!~'^[a-z]+$' or coalesce(spelling,'')!~'^[a-z]+$'
    or coalesce(w->>'canonicalWordId','')!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    or w->>'rowStatus' is distinct from 'active' or w->>'reviewStatus' is distinct from 'approved_for_first_exposure'
    or nullif(btrim(w->>'reviewerRef'),'') is null or nullif(btrim(w->>'approvalRef'),'') is null
    or nullif(btrim(w->>'meaning'),'') is null or nullif(btrim(w->>'dictationSentence'),'') is null
    or w->>'audioText' is distinct from w->>'dictationSentence'
    or jsonb_typeof(w->'sourceRefs') is distinct from 'array' or jsonb_array_length(w->'sourceRefs')<1
    or exists(select 1 from jsonb_array_elements(w->'sourceRefs') ref where jsonb_typeof(ref.value)<>'string' or nullif(btrim(ref.value#>>'{}'),'') is null)
    then return false; end if;
  if rule='drop_e' and (right(base,1)<>'e' or right(base,2)='ie') then return false; end if;
  if rule='ie_to_y' and right(base,2)<>'ie' then return false; end if;
  if rule='double_final_consonant' then
    if base!~'[aeiou][b-df-hj-np-tv-z]$' or base~'[wxy]$'
      or coalesce(pattern,'') not in ('short_cvc','stressed_final_syllable','british_final_l') then return false; end if;
    if w ? 'facts' then
      n:=(w#>>'{facts,pronunciation,spokenSyllableCount}')::integer;
      stresses:=string_to_array(w#>>'{facts,pronunciation,stressPattern}','-');
      if n is null or n<2 or cardinality(stresses) is distinct from n or stresses[n] is distinct from 'unstressed' then return false; end if;
      if pattern='british_final_l' then
        if right(base,1)<>'l' or n<3 or stresses[n-1] is distinct from 'unstressed' then return false; end if;
      else
        if stresses[n-1] is distinct from 'primary'
          or (base~'[aeiou]{2}[b-df-hj-np-tv-z]$' and base!~'qu[aeiou][b-df-hj-np-tv-z]$')
          or (pattern='short_cvc' and n<>2) or (pattern='stressed_final_syllable' and n<3) then return false; end if;
      end if;
    else
      -- Keep the historical two-pattern contract for issued legacy snapshots.
      if pattern='british_final_l'
        or (pattern='short_cvc' and (char_length(base)>4 or char_length(regexp_replace(base,'[^aeiou]','','g'))<>1))
        or (pattern='stressed_final_syllable' and char_length(base)<=4) then return false; end if;
    end if;
  end if;
  expected:=case rule when 'drop_e' then left(base,-1)||'ing' when 'ie_to_y' then left(base,-2)||'ying'
    when 'double_final_consonant' then base||right(base,1)||'ing' else base||case when w->>'microSkillKey'='D4_INF_PAST_TENSE_ED_REGULAR' then 'ed' else 'ing' end end;
  if w->>'microSkillKey'='D4_INF_PAST_TENSE_ED_REGULAR' and (not (w ? 'facts') or not (w ? 'baseFacts') or jsonb_typeof(w->'completeBaseChoice') is distinct from 'object' or w#>>'{completeBaseChoice,senseId}' is distinct from w#>>'{baseFacts,senseId}' or coalesce(w#>>'{completeBaseChoice,canonicalWordId}','')!~'^[0-9a-fA-F-]{36} or coalesce(w->>'grammaticalFunction','') not in ('past_tense','past_participle','adjective')) then return false; end if;
  if spelling<>expected or (select count(*) from regexp_matches(lower(w->>'dictationSentence'),'\m'||spelling||'\M','g'))<>1 then return false; end if;
  return true;
exception when others then return false;
end $function$
; or coalesce(w->>'grammaticalFunction','') not in ('past_tense','past_participle','adjective')) then return false; end if;
  if spelling<>expected or (select count(*) from regexp_matches(lower(w->>'dictationSentence'),'\m'||spelling||'\M','g'))<>1 then return false; end if;
  return true;
exception when others then return false;
end $function$
;
commit;
