begin;
do $migration$
declare body text; witness text := 'in (''weak_vowel_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'')';
begin
 select pg_get_functiondef('public.adopt_adle_specialist_only_session_r6(uuid)'::regprocedure) into body;
 if position('ed_ending_sounds_word_lab' in body)=0 then
  if position(witness in body)=0 then raise exception 'specialist adoption route witness changed';end if;
  execute replace(body,witness,'in (''weak_vowel_word_lab'',''latin_root_word_lab'',''greek_root_word_lab'',''ed_ending_sounds_word_lab'')');
 end if;
end;
$migration$;
commit;
