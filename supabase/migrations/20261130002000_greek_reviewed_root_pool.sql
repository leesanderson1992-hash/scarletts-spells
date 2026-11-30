-- Reviewed-root pool follow-on. First pilot package remains byte-identical.
-- No business rows, publication, activation, child/account or date-policy writes.
begin;
create or replace function public.adle_greek_dictionary_facts_valid_v1(c jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=jsonb_build_object('facts',jsonb_build_object('families',c->'families','words',c->'words'),'roster',c->'roster');f jsonb; w jsonb; r jsonb; lin jsonb; part jsonb; link jsonb; j jsonb;
 i integer; k integer; pos integer; n integer; cnt integer; word_ids text[]:=array[]::text[]; learning_ids text[]:=array[]::text[];
 spellings text[]:=array['biology','biography','geography','geology','geothermal'];
 roots text[]:=array['bio','bio','geo','geo','geo'];
 sums text[]:=array['bio + log + y → biology','bio + graph + y → biography','geo + graph + y → geography','geo + log + y → geology','geo + therm + al → geothermal'];
 tokens text[]; joined text; source_sum text; anchor_found boolean;
begin
 if not public.adle_greek_exact_keys_v1(c,array['families','words','roster'])
 or jsonb_array_length(c->'families') not between 1 and 32 or jsonb_array_length(c->'words') not between 1 and 100 or jsonb_array_length(c->'roster') not between jsonb_array_length(c->'words') and 200
 or (select count(distinct value->>'familyKey') from jsonb_array_elements(c->'families'))<>jsonb_array_length(c->'families')
 or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(c->'words'))<>jsonb_array_length(c->'words')
 or (select count(distinct lower(value->>'spelling')) from jsonb_array_elements(c->'words'))<>jsonb_array_length(c->'words')
 or (select count(distinct value) from jsonb_array_elements(c->'roster'))<>jsonb_array_length(c->'roster')
 or exists(select 1 from jsonb_array_elements(c->'words') words_entry(value) where not exists(select 1 from jsonb_array_elements(c->'roster') roster_entry(value) where roster_entry.value->'canonicalWordId'=words_entry.value->'canonicalWordId' and roster_entry.value->'senseId'=words_entry.value->'senseId'))
 or exists(select 1 from jsonb_array_elements(c->'families') families_entry(value) where not exists(select 1 from jsonb_array_elements(c->'roster') roster_entry(value) where roster_entry.value->'familyKey'=families_entry.value->'familyKey')) then return false;end if;

 for f in select value from jsonb_array_elements(l#>'{facts,families}') loop
  if not public.adle_greek_exact_keys_v1(f,array['familyKey','revision','rootWordId','rootSenseId','root','meaning','origin','baseKind','microSkillKey','reviewStatus','approvalRef','sourceFingerprint'])
   or not public.adle_greek_strings_v1(f,array['familyKey','rootWordId','rootSenseId','root','meaning','origin','baseKind','microSkillKey','reviewStatus','approvalRef','sourceFingerprint']) or not public.adle_greek_integer_v1(f->'revision',1)
   or f->>'baseKind'<>'bound_root' or f->>'microSkillKey'<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or f->>'origin' !~* '^(Ancient |Classical )?Greek( via .+)?$'
   or f->>'reviewStatus'<>'approved' or not public.adle_greek_uuid_v1(f->>'rootWordId')
   or nullif(btrim(f->>'rootSenseId'),'') is null or nullif(btrim(f->>'root'),'') is null or nullif(btrim(f->>'meaning'),'') is null
   or nullif(btrim(f->>'approvalRef'),'') is null or (f->>'revision')::numeric<1 or (f->>'revision')::numeric<>trunc((f->>'revision')::numeric)
   or public.adle_weak_vowel_json_sha256_v1(f-'sourceFingerprint') is distinct from f->>'sourceFingerprint' then return false; end if;
 end loop;
 for i in 0..jsonb_array_length(c->'roster')-1 loop
  r:=c#>array['roster',i::text];
  select value into strict w from jsonb_array_elements(c->'words') where value->'canonicalWordId'=r->'canonicalWordId' and value->'senseId'=r->'senseId';
  select value into strict f from jsonb_array_elements(c->'families') where value->'familyKey'=r->'familyKey';
  if not public.adle_greek_exact_keys_v1(w,array['canonicalWordId','spelling','dialect','rowStatus','senseId','pronunciationId','definition','partOfSpeech','ipa','spokenSyllableCount','stressPattern','sentence','targetTokenIndex','morphologyId','wordSum','parts','joins','transformations','memberships','reviewStatus','reviewedAt','approvalRef','sourceFingerprint'])
   or not public.adle_greek_strings_v1(w,array['canonicalWordId','spelling','dialect','rowStatus','senseId','pronunciationId','definition','partOfSpeech','ipa','stressPattern','sentence','morphologyId','wordSum','reviewStatus','reviewedAt','approvalRef','sourceFingerprint']) or not public.adle_greek_integer_v1(w->'spokenSyllableCount',1,20) or not public.adle_greek_integer_v1(w->'targetTokenIndex')
   or not public.adle_greek_uuid_v1(w->>'canonicalWordId') or not public.adle_greek_uuid_v1(w->>'morphologyId') or w->>'dialect'<>'en-GB' or w->>'rowStatus'<>'active'
   or w->>'reviewStatus'<>'approved_for_first_exposure' or nullif(btrim(w->>'approvalRef'),'') is null or (w->>'reviewedAt')::timestamptz is null
   or w->>'partOfSpeech'='root' or (w->>'canonicalWordId'=f->>'rootWordId' and w->>'senseId'=f->>'rootSenseId')
   or public.adle_weak_vowel_json_sha256_v1(w-'sourceFingerprint') is distinct from w->>'sourceFingerprint'
   or exists(select 1 from unnest(array['senseId','pronunciationId','definition','ipa','stressPattern','wordSum']) key where nullif(btrim(w->>key),'') is null)
   or (w->>'spokenSyllableCount')::numeric not between 1 and 20 or (w->>'spokenSyllableCount')::numeric<>trunc((w->>'spokenSyllableCount')::numeric)
   or not public.adle_greek_exact_keys_v1(r,array['canonicalWordId','senseId','familyKey','componentPartId']) or not public.adle_greek_strings_v1(r,array['canonicalWordId','senseId','familyKey','componentPartId']) or r->>'canonicalWordId'<>w->>'canonicalWordId' or r->>'senseId'<>w->>'senseId' or r->>'familyKey'<>f->>'familyKey' or nullif(btrim(r->>'componentPartId'),'') is null then return false; end if;
  cnt:=0;
  for link in select value from jsonb_array_elements(w->'memberships') loop
   if not public.adle_greek_exact_keys_v1(link,array['familyKey','familyRevision','senseId','morphologyId','componentPartId','reviewStatus']) or not public.adle_greek_strings_v1(link,array['familyKey','senseId','morphologyId','componentPartId','reviewStatus']) or not public.adle_greek_integer_v1(link->'familyRevision',1) or nullif(btrim(link->>'familyKey'),'') is null or nullif(btrim(link->>'componentPartId'),'') is null
    or link->>'senseId'<>w->>'senseId' or link->>'morphologyId'<>w->>'morphologyId' or link->>'reviewStatus'<>'approved'
    or (link->>'familyRevision')::numeric<1 or (link->>'familyRevision')::numeric<>trunc((link->>'familyRevision')::numeric) then return false; end if;
   if link->>'familyKey'=f->>'familyKey' and link->'familyRevision'=f->'revision' and link->>'componentPartId'=r->>'componentPartId' then cnt:=cnt+1; end if;
  end loop;
  if cnt<>1 or (select count(distinct value) from jsonb_array_elements(w->'memberships'))<>jsonb_array_length(w->'memberships') then return false; end if;
  pos:=0;joined:='';source_sum:='';anchor_found:=false;n:=jsonb_array_length(w->'parts');
  if n=0 or jsonb_array_length(w->'joins')<>n-1 or (select count(distinct value->>'id') from jsonb_array_elements(w->'parts'))<>n then return false; end if;
  for k in 0..n-1 loop
   part:=w#>array['parts',k::text];
   if not public.adle_greek_exact_keys_v1(part,array['id','kind','sourceText','surfaceText','gloss','displayRange']) or not public.adle_greek_strings_v1(part,array['id','kind','sourceText','surfaceText','gloss']) or not public.adle_greek_integer_v1(part#>'{displayRange,start}') or not public.adle_greek_integer_v1(part#>'{displayRange,end}') or nullif(btrim(part->>'id'),'') is null
    or part->>'kind' not in ('prefix','root','base','suffix','connector') or nullif(btrim(part->>'sourceText'),'') is null or nullif(btrim(part->>'surfaceText'),'') is null or nullif(btrim(part->>'gloss'),'') is null
    or not public.adle_greek_exact_keys_v1(part->'displayRange',array['start','end']) or (part#>>'{displayRange,start}')::numeric<>pos or (part#>>'{displayRange,end}')::numeric<>pos+length(part->>'surfaceText') then return false; end if;
   pos:=pos+length(part->>'surfaceText');joined:=joined||(part->>'surfaceText');source_sum:=source_sum||case when k=0 then '' else ' + ' end||(part->>'sourceText');
   if part->>'id'=r->>'componentPartId' then
    if part->>'kind'<>'root' or part->>'sourceText'<>f->>'root' then return false; end if;anchor_found:=true;
   end if;
   if k<n-1 then j:=w#>array['joins',k::text];if jsonb_typeof(j)<>'object' or j->'joinType' is distinct from '"none"'::jsonb or (j?'afterPartId' and j->>'afterPartId' is distinct from part->>'id') or (j?'beforePartId' and j->>'beforePartId' is distinct from w#>>array['parts',(k+1)::text,'id']) then return false; end if;end if;
  end loop;
  if not anchor_found or joined<>w->>'spelling' or source_sum||' → '||(w->>'spelling')<>w->>'wordSum' then return false; end if;
  -- These five approved structures contain no spelling transformations. The
  -- reviewed-transformation extension is deliberately not admitted by this v1.
  if w->'transformations'<>'[]'::jsonb or exists(select 1 from jsonb_array_elements(w->'parts') x where x->>'sourceText'<>x->>'surfaceText') then return false;end if;
  select array_agg(m[1] order by ord) into tokens from regexp_matches(w->>'sentence','([[:alpha:]]+([''’ʼ-][[:alpha:]]+)*)','g') with ordinality t(m,ord);
  if (w->>'targetTokenIndex')::numeric<>trunc((w->>'targetTokenIndex')::numeric) or lower(tokens[(w->>'targetTokenIndex')::integer+1]) is distinct from w->>'spelling' or (select count(*) from unnest(tokens) tok where lower(tok)=w->>'spelling')<>1 then return false;end if;

 end loop;
 return true;
exception when others then return false;
end $$;

create or replace function public.adle_greek_lesson_valid_v1(l jsonb, allow_synthetic boolean default false) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare i integer; w jsonb; lin jsonb; learning_ids text[]:=array[]::text[];
begin
 if not public.adle_greek_exact_keys_v1(l,array['schemaVersion','routeId','microSkillKey','sourceClass','assignmentKey','childId','facts','roster','lineage','contentVersion'])
  or not public.adle_greek_strings_v1(l,array['routeId','microSkillKey','sourceClass','assignmentKey','childId','contentVersion'])
  or l->'schemaVersion'<>'1'::jsonb or l->>'routeId'<>'greek_root_word_lab' or l->>'microSkillKey'<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS'
  or l->>'sourceClass' not in ('canonical_reviewed','synthetic_fixture') or (l->>'sourceClass'='synthetic_fixture' and not allow_synthetic)
  or nullif(btrim(l->>'assignmentKey'),'') is null or not public.adle_greek_uuid_v1(l->>'childId')
  or not public.adle_greek_exact_keys_v1(l->'facts',array['families','words'])
  or jsonb_array_length(l#>'{facts,families}') not between 1 and 2 or jsonb_array_length(l#>'{facts,words}')<>5 or jsonb_array_length(l->'roster')<>5 or jsonb_array_length(l->'lineage')<>5
  or l->>'contentVersion' is distinct from 'greek_root_word_lab:v1:'||public.adle_weak_vowel_json_sha256_v1(l-'contentVersion') then return false; end if;
 if not public.adle_greek_dictionary_facts_valid_v1(jsonb_build_object('families',l#>'{facts,families}','words',l#>'{facts,words}','roster',l->'roster')) then return false;end if;
 if exists(select 1 from jsonb_array_elements(l#>'{facts,families}') family_entry(value) where (select count(*) from jsonb_array_elements(l->'roster') roster_entry(value) where roster_entry.value->'familyKey'=family_entry.value->'familyKey')<1) then return false;end if;
 for i in 0..4 loop
  w:=l#>array['facts','words',i::text];lin:=l#>array['lineage',i::text];
  if not public.adle_greek_exact_keys_v1(lin,array['canonicalWordId','learningItemId','sourceKind','sourceRef']) or not public.adle_greek_strings_v1(lin,array['canonicalWordId']) or lin->>'canonicalWordId'<>w->>'canonicalWordId' then return false;end if;
  if lin->'learningItemId'='null'::jsonb then if lin->'sourceKind'<>'null'::jsonb or lin->'sourceRef'<>'null'::jsonb then return false;end if;
  else
   if not public.adle_greek_strings_v1(lin,array['canonicalWordId','learningItemId','sourceKind','sourceRef']) or not public.adle_greek_uuid_v1(lin->>'learningItemId') or lin->>'learningItemId'=any(learning_ids) or lin->>'sourceKind' not in ('verified_misspelling','probe_miss','review_ejection','slippage_reentry','transfer_confirmation','parent_verified_contextual_choice') or nullif(btrim(lin->>'sourceRef'),'') is null then return false;end if;
   learning_ids:=array_append(learning_ids,lin->>'learningItemId');
  end if;
 end loop;
 return cardinality(learning_ids)>=2;
exception when others then return false;
end $$;

create or replace function public.adle_greek_dictionary_v1(p_roster jsonb) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare binding jsonb; result jsonb;
begin
 if jsonb_typeof(p_roster) is distinct from 'array' or jsonb_array_length(p_roster) not between 1 and 200 then raise exception 'GREEK_ROSTER_INVALID';end if;
 for binding in select value from jsonb_array_elements(p_roster) loop
  if not public.adle_greek_exact_keys_v1(binding,array['canonicalWordId','senseId','familyKey','componentPartId']) or not public.adle_greek_uuid_v1(binding->>'canonicalWordId') or not public.adle_greek_strings_v1(binding,array['senseId','familyKey','componentPartId']) then raise exception 'GREEK_ROSTER_INVALID';end if;
 end loop;
 with requested as (
  select v->>'canonicalWordId' word_id,v->>'senseId' sense_id,v->>'familyKey' family_key,v->>'componentPartId' component_id,ord
  from jsonb_array_elements(p_roster) with ordinality x(v,ord)
 ), family_rows as (
  select distinct f.family_key,f.revision,f.base_kind,f.canonical_base_word_id,f.canonical_base_sense_id,f.base_lemma,f.base_meaning,f.review_status,s.origin_language,s.micro_skill_key
  from public.teaching_dictionary_families_with_current_meaning f
  join public.teaching_dictionary_root_skill_families s using(family_key,revision)
  where f.is_current_family and f.base_kind='bound_root' and f.review_status='approved'
   and s.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and f.family_key in(select family_key from requested)
 ), families as (
  select jsonb_build_object('familyKey',family_key,'revision',revision,'rootWordId',canonical_base_word_id,'rootSenseId',canonical_base_sense_id,'root',base_lemma,'meaning',base_meaning,'origin',origin_language,'baseKind',base_kind,'microSkillKey',micro_skill_key,'reviewStatus',review_status,'approvalRef','db:canonical_teaching_dictionary_lexical_base_families:'||family_key||':'||revision) fact from family_rows
 ), words as (
  select q.ord,jsonb_build_object('canonicalWordId',w.id,'spelling',w.display_word,'dialect',w.dialect_code,'rowStatus',w.row_status,'senseId',q.sense_id,'pronunciationId',s.value->'pronunciationId','definition',s.value->'definition','partOfSpeech',s.value->'partOfSpeech','ipa',p.value->'ipa','spokenSyllableCount',p.value->'spokenSyllableCount','stressPattern',p.value->'stressPattern','sentence',s.value->'dictationSentence','targetTokenIndex',s.value->'dictationTargetTokenIndex','morphologyId',a.id,'wordSum',a.word_sum,'parts',a.morphology_parts,'joins',a.morphology_joins,'transformations',a.morphology_transformations,
   'memberships',(select coalesce(jsonb_agg(jsonb_build_object('familyKey',m.family_key,'familyRevision',m.current_family_revision,'senseId',m.sense_id,'morphologyId',m.sense_morphology_id,'componentPartId',m.component_part_id,'reviewStatus','approved') order by m.family_key collate "C",m.component_part_id collate "C"),'[]') from public.teaching_dictionary_current_sense_family_memberships m where m.canonical_word_id=w.id and m.sense_id=q.sense_id and m.sense_morphology_id=a.id),
   'reviewStatus',w.review_status,'reviewedAt',to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'approvalRef','db:teaching_dictionary_reviewed_sense_sets:'||w.id||':'||to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) fact
  from requested q
  join family_rows f on f.family_key=q.family_key
  join public.teaching_dictionary_current_sense_family_memberships link on link.canonical_word_id::text=q.word_id and link.sense_id=q.sense_id and link.family_key=q.family_key and link.component_part_id=q.component_id and link.current_family_revision=f.revision
  join public.canonical_teaching_dictionary_words w on w.id=link.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id
  join lateral(select value from jsonb_array_elements(ss.sense_set->'senses') where value->>'id'=q.sense_id) s on true
  join lateral(select value from jsonb_array_elements(ss.sense_set->'pronunciations') where value->>'id'=s.value->>'pronunciationId') p on true
  join public.teaching_dictionary_current_sense_morphology a on a.id=link.sense_morphology_id and a.canonical_word_id=w.id and a.sense_id=q.sense_id
  where s.value->>'partOfSpeech'<>'root' and not(w.id=f.canonical_base_word_id and q.sense_id=f.canonical_base_sense_id)
 ) select jsonb_build_object('sourceClass','canonical_reviewed','families',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by fact->>'root' collate "C") from families),'[]'),'words',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by ord) from (select distinct on (fact->>'canonicalWordId') fact,ord from words order by fact->>'canonicalWordId',ord) unique_words),'[]'),'roster',p_roster) into result;
 return result||jsonb_build_object('dictionaryFingerprint',public.adle_weak_vowel_json_sha256_v1(result));
end $$;

create or replace function public.adle_greek_teaching_v1(c jsonb) returns jsonb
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
  if options is null then options:=jsonb_build_array(jsonb_build_object('id',(w->>'spelling')||'-spelling-1','text',w->'spelling'),jsonb_build_object('id',(w->>'spelling')||'-spelling-2','text',left(w->>'spelling',1)||(w->>'spelling')),jsonb_build_object('id',(w->>'spelling')||'-spelling-3','text',(w->>'spelling')||right(w->>'spelling',1)));end if;
  if (select count(distinct value->>'text') from jsonb_array_elements(options))<>3 then raise exception 'GREEK_SPELLING_OPTIONS_UNAVAILABLE';end if;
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
 if (select string_agg(entry_word->>'spelling','|' order by ord) from jsonb_array_elements(c->'words') with ordinality x(entry_word,ord)) is distinct from 'biology|biography|geography|geology|geothermal'
 or (select string_agg(f->>'root','|' order by ord) from jsonb_array_elements(c->'families') with ordinality x(f,ord)) is distinct from 'bio|geo' then
  result:=jsonb_set(result,'{oracle,pages,0,paragraphs}',jsonb_build_array('Join ADIE in ancient Greece. Explore meaningful word parts that help us understand and spell English words today.',(select string_agg(upper(f->>'root')||' means '||(f->>'meaning')||'.',' ' order by ord) from jsonb_array_elements(c->'families') with ordinality x(f,ord))));
  result:=jsonb_set(result,'{oracle,pages,0,examples}',(select jsonb_agg(jsonb_build_object('text',entry_word->'wordSum','explanation',entry_word->'definition') order by ord) from jsonb_array_elements(c->'words') with ordinality x(entry_word,ord) where ord<=2));
 end if;
 return result;
end $$;

create function public.adle_greek_fixed_pilot_closure_v2(c jsonb) returns boolean language sql immutable set search_path=public,pg_temp as $$
select jsonb_array_length(c->'words')=5 and jsonb_array_length(c->'roster')=5
 and (select string_agg(entry_word->>'spelling','|' order by ord) from jsonb_array_elements(c->'words') with ordinality x(entry_word,ord))='biology|biography|geography|geology|geothermal'
 and (select string_agg(f->>'root','|' order by ord) from jsonb_array_elements(c->'roster') with ordinality x(r,ord) join lateral(select value f from jsonb_array_elements(c->'families') where value->'familyKey'=r->'familyKey') y on true)='bio|bio|geo|geo|geo'
 and (select string_agg(w->>'wordSum','|' order by ord) from jsonb_array_elements(c->'words') with ordinality x(w,ord))='bio + log + y → biology|bio + graph + y → biography|geo + graph + y → geography|geo + log + y → geology|geo + therm + al → geothermal';
$$;

create or replace function public.adle_greek_release_package_v1(release_key text,approval_refs jsonb,c jsonb) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare common jsonb:=jsonb_build_object('schemaVersion',1,'microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS','routeId','greek_root_word_lab');
 projections jsonb; entry jsonb; projection jsonb; authority jsonb; authorities jsonb:='[]'; dependencies jsonb:='[]'; manifest jsonb; body jsonb;
begin
 if nullif(btrim(release_key),'') is null or jsonb_typeof(approval_refs) is distinct from 'array' or jsonb_array_length(approval_refs)<1
  or exists(select 1 from jsonb_array_elements(approval_refs) v where jsonb_typeof(v)<>'string' or nullif(btrim(v#>>'{}'),'') is null)
  or (select count(distinct value) from jsonb_array_elements(approval_refs))<>jsonb_array_length(approval_refs)
  or not public.adle_greek_exact_keys_v1(c,array['sourceClass','families','words','roster','dictionaryFingerprint']) or c->>'sourceClass' is distinct from 'canonical_reviewed'
  or c->>'dictionaryFingerprint' is distinct from public.adle_weak_vowel_json_sha256_v1(c-'dictionaryFingerprint')
  or not public.adle_greek_dictionary_facts_valid_v1(jsonb_build_object('families',c->'families','words',c->'words','roster',c->'roster')) then raise exception 'GREEK_RELEASE_INPUT_INVALID';end if;
 projections:=jsonb_build_array(
  jsonb_build_object('type','family_membership','projection',common||jsonb_build_object('families',c->'families','roster',c->'roster')),
  jsonb_build_object('type','teaching_content','projection',common||jsonb_build_object('teaching',public.adle_greek_teaching_v1(jsonb_build_object('families',c->'families','words',c->'words','roster',c->'roster')))),
  jsonb_build_object('type','teaching_dictionary_closure','projection',common||jsonb_build_object('dictionary',c,'dictionaryFingerprint',c->'dictionaryFingerprint','selectionMode',case when public.adle_greek_fixed_pilot_closure_v2(c) then 'explicit_fixed_five' else 'reviewed_root_pool_v1' end)));
 for entry in select value from jsonb_array_elements(projections) loop
  projection:=entry->'projection';authority:=jsonb_build_object('authorityKey',release_key||':D4_MOR_ROOTS_COMMON_GREEK_ROOTS:'||(entry->>'type'),'authorityType',entry->'type','schemaVersion',1,'semanticProjection',projection,'semanticFingerprint',public.adle_weak_vowel_json_sha256_v1(projection));
  authorities:=authorities||jsonb_build_array(authority);
  dependencies:=dependencies||jsonb_build_array(jsonb_build_object('authorityKey',authority->'authorityKey','authorityType',authority->'authorityType','authoritySchemaVersion',1,'semanticFingerprint',authority->'semanticFingerprint'));
 end loop;
 manifest:=jsonb_build_object('schemaVersion',2,'releaseKey',release_key,'route',jsonb_build_object('routeId','greek_root_word_lab','routeVersion','v1','activationRouteKey','greek_root_word_lab:v1','payloadVersion',1),'approvalRefs',(select jsonb_agg(v order by v#>>'{}' collate "C") from jsonb_array_elements(approval_refs) v),'microSkills',jsonb_build_array(jsonb_build_object('microSkillKey','D4_MOR_ROOTS_COMMON_GREEK_ROOTS','dependencies',dependencies)));
 body:=jsonb_build_object('schemaVersion',1,'activation','inactive','manifest',manifest,'authorities',authorities);
 return body||jsonb_build_object('packageSha256',public.adle_weak_vowel_json_sha256_v1(body));
end $$;

create function public.adle_greek_selected_facts_in_pool_v2(l jsonb,c jsonb) returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
begin
 if not public.adle_greek_lesson_valid_v1(l,false) then return false;end if;
 return not exists(select 1 from jsonb_array_elements(l#>'{facts,words}') w where not exists(select 1 from jsonb_array_elements(c->'words') p where p=w))
 and not exists(select 1 from jsonb_array_elements(l#>'{facts,families}') f where not exists(select 1 from jsonb_array_elements(c->'families') p where p=f))
 and not exists(select 1 from jsonb_array_elements(l->'roster') r where not exists(select 1 from jsonb_array_elements(c->'roster') p where p=r));
exception when others then return false;
end $$;

create or replace function public.assert_adle_greek_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid,p_date date) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare revision public.adle_route_activation_revisions%rowtype; release public.adle_curriculum_release_manifests%rowtype; context jsonb; c jsonb; expected jsonb; release_binding jsonb;
 lin jsonb; oldest uuid; lesson jsonb:=p_snapshot#>'{payload,resolvedLesson}';
begin
 if not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not coalesce(is_archived,false)) then raise exception 'GREEK_ASSIGNMENT_OWNERSHIP_INVALID';end if;
 select * into strict revision from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
 perform 1 from public.adle_route_activation_heads where current_revision_id=revision.id for share;
 if not found then raise exception 'GREEK_ASSIGNMENT_ACTIVATION_INVALID';end if;
 select * into strict release from public.adle_curriculum_release_manifests where id=revision.release_manifest_id;
 if revision.route_id<>'greek_root_word_lab' or revision.route_version<>'v1' or revision.activation_route_key<>'greek_root_word_lab:v1' or revision.micro_skill_key<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS'
  or not public.adle_release_activation_allows_child_v2(revision.id,p_child)
  or not public.adle_route_activation_revision_is_current_v2(revision.id,release.id,release.release_manifest_sha256,release.dependency_fingerprint) then raise exception 'GREEK_ASSIGNMENT_ACTIVATION_INVALID';end if;
 context:=public.adle_greek_release_context_v1(release.id,true);c:=context->'closure';
 if lesson->>'sourceClass' is distinct from 'canonical_reviewed' or not public.adle_greek_selected_facts_in_pool_v2(lesson,c) then raise exception 'GREEK_ASSIGNMENT_FACTS_CHANGED';end if;
 release_binding:=jsonb_build_object('activationRevisionId',revision.id,'releaseManifestId',release.id,'releaseKey',release.release_key,'releaseManifestSha256',release.release_manifest_sha256,'dependencyFingerprint',release.dependency_fingerprint);
 expected:=public.adle_greek_compile_snapshot_v3(lesson,jsonb_build_object('childId',p_child,'parentUserId',p_parent,'date',p_date::text),release_binding,public.adle_greek_teaching_v1(jsonb_build_object('families',lesson#>'{facts,families}','words',lesson#>'{facts,words}','roster',lesson->'roster')));
 if p_snapshot is distinct from expected->'snapshot' or p_metadata is distinct from expected->'lessonRouteMetadata' or p_items is distinct from expected->'items' then raise exception 'GREEK_ASSIGNMENT_SNAPSHOT_BINDING_INVALID';end if;
 if exists(select 1 from public.adle_learning_items i where i.child_id=p_child and i.row_status='active' and i.item_status='paused_parent_review' and exists(select 1 from jsonb_array_elements(lesson#>'{facts,words}') w where w->>'canonicalWordId'=i.canonical_word_id::text)) then raise exception 'GREEK_WORD_PENDING_PARENT_REVIEW';end if;
 if exists(select 1 from public.adle_learning_items where child_id=p_child and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and row_status='active' and item_status in('pending','pending_reteach') and source_kind<>'stretch_selection' group by canonical_word_id having count(*)>1) then raise exception 'GREEK_ASSIGNMENT_AMBIGUOUS_LINEAGE';end if;
 for lin in select value from jsonb_array_elements(lesson->'lineage') loop
  if lin->>'learningItemId' is null then
   if exists(select 1 from public.adle_learning_items i where i.child_id=p_child and i.canonical_word_id=(lin->>'canonicalWordId')::uuid and i.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and i.row_status='active' and i.item_status in('pending','pending_reteach') and i.source_kind<>'stretch_selection') then raise exception 'GREEK_ASSIGNMENT_AUTHENTIC_LINEAGE_OMITTED';end if;
  else
  if not exists(select 1 from public.adle_learning_items i where i.id=(lin->>'learningItemId')::uuid and i.child_id=p_child and i.canonical_word_id=(lin->>'canonicalWordId')::uuid and i.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and i.row_status='active' and i.item_status in('pending','pending_reteach') and i.source_kind=lin->>'sourceKind' and i.source_ref=lin->>'sourceRef' and i.source_kind<>'stretch_selection') then raise exception 'GREEK_ASSIGNMENT_LINEAGE_INVALID';end if;
  end if;
 end loop;
 select canonical_word_id into oldest from public.adle_learning_items where child_id=p_child and micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and row_status='active' and item_status in('pending','pending_reteach') and source_kind<>'stretch_selection' order by intake_on,id limit 1;
 if oldest is null or not exists(select 1 from jsonb_array_elements(lesson#>'{facts,words}') w where w->>'canonicalWordId'=oldest::text) then raise exception 'GREEK_ASSIGNMENT_OLDEST_DEMAND_OUTSIDE_PILOT';end if;
end $$;

create or replace function public.adle_greek_stored_runtime_v1(p_assignment_id uuid,p_child uuid,p_parent uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; r public.adle_route_activation_revisions%rowtype; m public.adle_curriculum_release_manifests%rowtype; c jsonb; expected_release jsonb; expected_metadata jsonb;s jsonb;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and child_id=p_child and parent_user_id=p_parent;
 if not exists(select 1 from public.children where id=p_child and parent_user_id=p_parent and not coalesce(is_archived,false)) then raise exception 'GREEK_SESSION_OWNERSHIP_INVALID';end if;
 s:=h.compiled_lesson_snapshot;
 if not public.adle_greek_snapshot_shape_valid_v3(s) or s#>>'{assignment,childId}' is distinct from p_child::text or s#>>'{assignment,parentUserId}' is distinct from p_parent::text or s#>>'{assignment,date}' is distinct from h.assignment_date::text or h.assignment_generation_source<>'adle_composer_v1' then raise exception 'GREEK_SESSION_SNAPSHOT_INVALID';end if;
 select * into strict r from public.adle_route_activation_revisions where id=(s#>>'{release,activationRevisionId}')::uuid;
 select * into strict m from public.adle_curriculum_release_manifests where id=r.release_manifest_id;
 expected_release:=jsonb_build_object('activationRevisionId',r.id,'releaseManifestId',m.id,'releaseKey',m.release_key,'releaseManifestSha256',m.release_manifest_sha256,'dependencyFingerprint',m.dependency_fingerprint);
 expected_metadata:=jsonb_build_object('metadataSchemaVersion',2,'route',s->'route','recipe',s->'recipe','payload',jsonb_build_object('kind','greek_root_lesson_v1','version',1),'curriculumRelease',expected_release);
 if r.route_id<>'greek_root_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or r.release_manifest_sha256<>m.release_manifest_sha256 or r.dependency_fingerprint<>m.dependency_fingerprint or s->'release' is distinct from expected_release or h.lesson_route_metadata is distinct from expected_metadata then raise exception 'GREEK_SESSION_RELEASE_INVALID';end if;
 c:=public.adle_greek_release_context_v1(m.id,false);
 if not public.adle_greek_selected_facts_in_pool_v2(s#>'{payload,resolvedLesson}',c->'closure') or s#>'{payload,teaching}' is distinct from public.adle_greek_teaching_v1(jsonb_build_object('families',s#>'{payload,resolvedLesson,facts,families}','words',s#>'{payload,resolvedLesson,facts,words}','roster',s#>'{payload,resolvedLesson,roster}')) then raise exception 'GREEK_SESSION_FROZEN_FACTS_INVALID';end if;
 if h.status<>'completed' and public.adle_incomplete_assignment_runtime_policy_v2(r.id) is distinct from 'allow_existing' then raise exception 'GREEK_SESSION_SAFETY_REVOKED';end if;
 return s;
end $$;

create or replace function public.adle_greek_tree_targets_v1(s jsonb,family_id text) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w->'canonicalWordId','parts',
 (select coalesce(jsonb_agg(p||jsonb_build_object('pieceId',(w->>'canonicalWordId')||':'||(pn-1)) order by pn),'[]'::jsonb) from jsonb_array_elements(w->'parts') with ordinality part(p,pn) where p->>'id'<>r->>'componentPartId')) order by n),'[]'::jsonb)
 from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') with ordinality word(w,n),jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r
 where r->>'canonicalWordId'=w->>'canonicalWordId' and r->>'familyKey'=family_id
$$;
revoke all on function public.adle_greek_fixed_pilot_closure_v2(jsonb),public.adle_greek_selected_facts_in_pool_v2(jsonb,jsonb) from public,anon,authenticated,service_role;
commit;
