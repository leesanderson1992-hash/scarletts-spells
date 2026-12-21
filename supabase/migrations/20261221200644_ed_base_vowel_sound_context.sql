begin;
-- The /ɪ/ in a reviewed -y base can remain before /d/ (vary → varied).
-- It is not the extra syllable added by -ed in wanted.
do $migration$
declare body text; witness text := 'expected:=case when ipa~''(^|[^aeɔ])ɪd$'' then ''id'' when right(ipa,1)=''t'' then ''t'' when right(ipa,1)=''d'' then ''d'' end;';
begin
 select pg_get_functiondef('public.adle_ed_sound_word_valid_v1(jsonb)'::regprocedure) into body;
 if position('canonical_base_source' in body)=0 then
  if position(witness in body)=0 then raise exception 'ed sound validator witness changed';end if;
  body:=replace(body,'declare sound text; ipa text; expected text; token text;','declare sound text; ipa text; expected text; token text; canonical_base_source text;');
  body:=replace(body,witness,witness||E'\n select value->>''sourceText'' into canonical_base_source from jsonb_array_elements(w#>''{facts,parts}'') with ordinality where value->>''kind''=''base'' order by ordinality desc limit 1;\n if w->>''baseSource'' is distinct from canonical_base_source then return false;end if;\n if expected=''id'' and canonical_base_source ~ ''[yi]$'' then expected:=''d'';end if;');
  execute body;
 end if;
end;
$migration$;
commit;
