begin;
create function public.adle_greek_teaching_v1(c jsonb) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare seed jsonb:=public.adle_greek_teaching_seed_v1(); result jsonb:=seed->'base'; w jsonb; options jsonb; tiles jsonb; bank jsonb; pool jsonb;
 rows jsonb:='[]'; meet jsonb:='[]'; choices jsonb:='[]'; banks jsonb:='[]'; utterances jsonb:='[]';
begin
 if not public.adle_greek_dictionary_facts_valid_v1(c) then raise exception 'GREEK_TEACHING_FACTS_INVALID';end if;
 select jsonb_agg(v order by wi,pi) into pool from (
  select jsonb_build_object('text',p->'surfaceText','role',p->'kind','gloss',p->'gloss') v,wi,pi
  from jsonb_array_elements(c->'words') with ordinality x(word,wi),jsonb_array_elements(word->'parts') with ordinality y(p,pi)
 ) q;
 pool:=pool||jsonb_build_array(jsonb_build_object('text','tele','role','root','gloss','far'),jsonb_build_object('text','micro','role','root','gloss','small'));
 for w in select value from jsonb_array_elements(c->'words') loop
  rows:=rows||jsonb_build_array(jsonb_build_array((select string_agg(p->>'surfaceText',' + ' order by n) from jsonb_array_elements(w->'parts') with ordinality x(p,n)),w->'spelling',w->'definition'));
  meet:=meet||jsonb_build_array(jsonb_build_object('id',w->'canonicalWordId','word',w->'spelling','wordParts',(select jsonb_agg(p->'surfaceText' order by n) from jsonb_array_elements(w->'parts') with ordinality x(p,n)),'wordPartMeanings',(select jsonb_agg(p->'gloss' order by n) from jsonb_array_elements(w->'parts') with ordinality x(p,n)),'detail',w->'definition'));
  options:=seed#>array['choices',w->>'spelling'];
  choices:=choices||jsonb_build_array(jsonb_build_object('canonicalWordId',w->'canonicalWordId','options',options,'correctChoiceId',(select o->'id' from jsonb_array_elements(options) o where o->>'text'=w->>'spelling')));
  select jsonb_agg(jsonb_build_object('id',p->'id','text',p->'surfaceText','role',p->'kind','gloss',p->'gloss') order by n) into tiles from jsonb_array_elements(w->'parts') with ordinality x(p,n);
  with distinct_parts as (
   select p,n,row_number() over(partition by p->>'text' order by n) same_text_position from jsonb_array_elements(pool) with ordinality x(p,n)
  ), alternatives as (
   select p,row_number() over(order by n)-1 distractor_index from distinct_parts
   where same_text_position=1 and not exists(select 1 from jsonb_array_elements(tiles) tile where tile->>'text'=p->>'text')
  ) select tiles||coalesce(jsonb_agg(p||jsonb_build_object('id','distractor-'||distractor_index) order by distractor_index),'[]'::jsonb) into bank from alternatives;
  select jsonb_agg(p order by p->>'text' collate "C") into bank from jsonb_array_elements(bank) p;
  banks:=banks||jsonb_build_array(jsonb_build_object('canonicalWordId',w->'canonicalWordId','expectedIds',(select jsonb_agg(p->'id' order by n) from jsonb_array_elements(w->'parts') with ordinality x(p,n)),'bank',bank));
  utterances:=utterances||jsonb_build_array(jsonb_build_object('canonicalWordId',w->'canonicalWordId','sentence',w->'sentence','targetTokenIndex',w->'targetTokenIndex','utteranceSha256',public.adle_weak_vowel_json_sha256_v1(jsonb_build_object('text',w->'sentence','language','en-GB','rate',0.7))));
 end loop;
 result:=jsonb_set(result,'{oracle,pages,1,baseWordFeature,rows}',rows);
 result:=jsonb_set(result,'{oracle,meetWords,words}',meet);
 result:=jsonb_set(result,'{archery,choices}',choices);
 result:=jsonb_set(result,'{forge,banks}',banks);
 result:=jsonb_set(result,'{utterances}',utterances);
 return result;
end $$;
revoke all on function public.adle_greek_teaching_v1(jsonb) from public;
commit;
