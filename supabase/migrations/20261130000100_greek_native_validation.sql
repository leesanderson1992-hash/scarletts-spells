-- Draft only. Requires the existing stable canonical JSON/SHA helpers.
-- No deployment, publication, activation, assignment or business rows.
begin;
create function public.adle_greek_exact_keys_v1(p jsonb, names text[]) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select coalesce(jsonb_typeof(p)='object' and (select array_agg(k order by k collate "C") from jsonb_object_keys(p) k)=(select array_agg(k order by k collate "C") from unnest(names) k),false)
$$;
create function public.adle_greek_uuid_v1(p text) returns boolean language sql immutable as $$
 select coalesce(p ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$',false)
$$;
create function public.adle_greek_strings_v1(p jsonb, names text[]) returns boolean language sql immutable as $$
 select coalesce(bool_and(jsonb_typeof(p->key)='string' and nullif(btrim(p->>key),'') is not null),false) from unnest(names) key
$$;
create function public.adle_greek_integer_v1(p jsonb, minimum_value numeric default 0, maximum_value numeric default 9007199254740991) returns boolean language plpgsql immutable as $$
begin return coalesce(jsonb_typeof(p)='number' and p::numeric=trunc(p::numeric) and p::numeric between minimum_value and maximum_value,false);exception when others then return false;end $$;
create function public.adle_greek_speech_receipt_valid_v1(p jsonb, word_id text, utterance_sha text) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
begin
 return coalesce(public.adle_greek_exact_keys_v1(p,array['schemaVersion','canonicalWordId','utteranceSha256','language','rate','startedAt','endedAt'])
  and p->'schemaVersion'='1'::jsonb and p->>'canonicalWordId'=word_id and p->>'utteranceSha256'=utterance_sha
  and utterance_sha ~ '^[a-f0-9]{64}$' and p->>'language'='en-GB' and p->'rate'='0.7'::jsonb
  and public.adle_greek_integer_v1(p->'startedAt')
  and public.adle_greek_integer_v1(p->'endedAt')
  and (p->>'endedAt')::numeric>(p->>'startedAt')::numeric,false);
exception when others then return false;
end $$;
-- L5 canonical authority validator. Fresh database dependency closure is a
-- separate publisher/save gate; a self-consistent JSON object is not authority.
create function public.adle_greek_dictionary_facts_valid_v1(c jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=jsonb_build_object('facts',jsonb_build_object('families',c->'families','words',c->'words'),'roster',c->'roster');f jsonb; w jsonb; r jsonb; lin jsonb; part jsonb; link jsonb; j jsonb;
 i integer; k integer; pos integer; n integer; cnt integer; word_ids text[]:=array[]::text[]; learning_ids text[]:=array[]::text[];
 spellings text[]:=array['biology','biography','geography','geology','geothermal'];
 roots text[]:=array['bio','bio','geo','geo','geo'];
 sums text[]:=array['bio + log + y → biology','bio + graph + y → biography','geo + graph + y → geography','geo + log + y → geology','geo + therm + al → geothermal'];
 tokens text[]; joined text; source_sum text; anchor_found boolean;
begin
 if not public.adle_greek_exact_keys_v1(c,array['families','words','roster']) or jsonb_array_length(c->'families')<>2 or jsonb_array_length(c->'words')<>5 or jsonb_array_length(c->'roster')<>5
 or c#>>'{families,0,root}'<>'bio' or c#>>'{families,1,root}'<>'geo' or c#>>'{families,0,familyKey}'=c#>>'{families,1,familyKey}' then return false;end if;

 for f in select value from jsonb_array_elements(l#>'{facts,families}') loop
  if not public.adle_greek_exact_keys_v1(f,array['familyKey','revision','rootWordId','rootSenseId','root','meaning','origin','baseKind','microSkillKey','reviewStatus','approvalRef','sourceFingerprint'])
   or not public.adle_greek_strings_v1(f,array['familyKey','rootWordId','rootSenseId','root','meaning','origin','baseKind','microSkillKey','reviewStatus','approvalRef','sourceFingerprint']) or not public.adle_greek_integer_v1(f->'revision',1)
   or f->>'baseKind'<>'bound_root' or f->>'microSkillKey'<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or f->>'origin' !~* '^(Ancient |Classical )?Greek( via .+)?$'
   or f->>'reviewStatus'<>'approved' or not public.adle_greek_uuid_v1(f->>'rootWordId')
   or nullif(btrim(f->>'rootSenseId'),'') is null or nullif(btrim(f->>'root'),'') is null or nullif(btrim(f->>'meaning'),'') is null
   or nullif(btrim(f->>'approvalRef'),'') is null or (f->>'revision')::numeric<1 or (f->>'revision')::numeric<>trunc((f->>'revision')::numeric)
   or public.adle_weak_vowel_json_sha256_v1(f-'sourceFingerprint') is distinct from f->>'sourceFingerprint' then return false; end if;
 end loop;
 for i in 0..4 loop
  w:=l#>array['facts','words',i::text]; r:=l#>array['roster',i::text];lin:=l#>array['lineage',i::text];
  f:=l#>array['facts','families',(case when i<2 then 0 else 1 end)::text];
  if not public.adle_greek_exact_keys_v1(w,array['canonicalWordId','spelling','dialect','rowStatus','senseId','pronunciationId','definition','partOfSpeech','ipa','spokenSyllableCount','stressPattern','sentence','targetTokenIndex','morphologyId','wordSum','parts','joins','transformations','memberships','reviewStatus','reviewedAt','approvalRef','sourceFingerprint'])
   or not public.adle_greek_strings_v1(w,array['canonicalWordId','spelling','dialect','rowStatus','senseId','pronunciationId','definition','partOfSpeech','ipa','stressPattern','sentence','morphologyId','wordSum','reviewStatus','reviewedAt','approvalRef','sourceFingerprint']) or not public.adle_greek_integer_v1(w->'spokenSyllableCount',1,20) or not public.adle_greek_integer_v1(w->'targetTokenIndex')
   or not public.adle_greek_uuid_v1(w->>'canonicalWordId') or not public.adle_greek_uuid_v1(w->>'morphologyId') or w->>'dialect'<>'en-GB' or w->>'rowStatus'<>'active'
   or w->>'reviewStatus'<>'approved_for_first_exposure' or nullif(btrim(w->>'approvalRef'),'') is null or (w->>'reviewedAt')::timestamptz is null
   or w->>'partOfSpeech'='root' or (w->>'canonicalWordId'=f->>'rootWordId' and w->>'senseId'=f->>'rootSenseId')
   or w->>'spelling'<>spellings[i+1] or w->>'wordSum'<>sums[i+1] or f->>'root'<>roots[i+1]
   or w->>'canonicalWordId'=any(word_ids) or public.adle_weak_vowel_json_sha256_v1(w-'sourceFingerprint') is distinct from w->>'sourceFingerprint'
   or exists(select 1 from unnest(array['senseId','pronunciationId','definition','ipa','stressPattern','wordSum']) key where nullif(btrim(w->>key),'') is null)
   or (w->>'spokenSyllableCount')::numeric not between 1 and 20 or (w->>'spokenSyllableCount')::numeric<>trunc((w->>'spokenSyllableCount')::numeric)
   or not public.adle_greek_exact_keys_v1(r,array['canonicalWordId','senseId','familyKey','componentPartId']) or not public.adle_greek_strings_v1(r,array['canonicalWordId','senseId','familyKey','componentPartId']) or r->>'canonicalWordId'<>w->>'canonicalWordId' or r->>'senseId'<>w->>'senseId' or r->>'familyKey'<>f->>'familyKey' or nullif(btrim(r->>'componentPartId'),'') is null then return false; end if;
  word_ids:=array_append(word_ids,w->>'canonicalWordId');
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
create function public.adle_greek_lesson_valid_v1(l jsonb, allow_synthetic boolean default false) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare i integer; w jsonb; lin jsonb; learning_ids text[]:=array[]::text[];
begin
 if not public.adle_greek_exact_keys_v1(l,array['schemaVersion','routeId','microSkillKey','sourceClass','assignmentKey','childId','facts','roster','lineage','contentVersion'])
  or not public.adle_greek_strings_v1(l,array['routeId','microSkillKey','sourceClass','assignmentKey','childId','contentVersion'])
  or l->'schemaVersion'<>'1'::jsonb or l->>'routeId'<>'greek_root_word_lab' or l->>'microSkillKey'<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS'
  or l->>'sourceClass' not in ('canonical_reviewed','synthetic_fixture') or (l->>'sourceClass'='synthetic_fixture' and not allow_synthetic)
  or nullif(btrim(l->>'assignmentKey'),'') is null or not public.adle_greek_uuid_v1(l->>'childId')
  or not public.adle_greek_exact_keys_v1(l->'facts',array['families','words'])
  or jsonb_array_length(l#>'{facts,families}')<>2 or jsonb_array_length(l#>'{facts,words}')<>5 or jsonb_array_length(l->'roster')<>5 or jsonb_array_length(l->'lineage')<>5
  or l#>>'{facts,families,0,root}'<>'bio' or l#>>'{facts,families,1,root}'<>'geo'
  or l#>>'{facts,families,0,familyKey}'=l#>>'{facts,families,1,familyKey}'
  or l->>'contentVersion' is distinct from 'greek_root_word_lab:v1:'||public.adle_weak_vowel_json_sha256_v1(l-'contentVersion') then return false; end if;
 if not public.adle_greek_dictionary_facts_valid_v1(jsonb_build_object('families',l#>'{facts,families}','words',l#>'{facts,words}','roster',l->'roster')) then return false;end if;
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
revoke all on function public.adle_greek_dictionary_facts_valid_v1(jsonb),public.adle_greek_strings_v1(jsonb,text[]),public.adle_greek_integer_v1(jsonb,numeric,numeric),public.adle_greek_exact_keys_v1(jsonb,text[]),public.adle_greek_uuid_v1(text),public.adle_greek_speech_receipt_valid_v1(jsonb,text,text),public.adle_greek_lesson_valid_v1(jsonb,boolean) from public;
commit;
