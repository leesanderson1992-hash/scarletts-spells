-- One-level reviewed root ancestry inside an unchanged canonical English base.
-- No teaching-word creation, business data, publication or activation.
begin;
create function public.adle_greek_root_ancestry_valid_v1(a jsonb,w jsonb,f jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare b jsonb;p jsonb;j jsonb;root jsonb;pos integer:=0;k integer;n integer;joined text:='';s text:='';
begin
 if not public.adle_greek_exact_keys_v1(a,array['id','canonicalWordId','senseId','morphologyId','basePartId','familyKey','familyRevision','rootPartId','meaning','parts','joins','transformations','wordSum','reviewedAt','approvalRef','sourceFingerprint'])
 or not public.adle_greek_uuid_v1(a->>'id') or not public.adle_greek_strings_v1(a,array['canonicalWordId','senseId','morphologyId','basePartId','familyKey','rootPartId','meaning','wordSum','reviewedAt','approvalRef','sourceFingerprint'])
 or a->'canonicalWordId' is distinct from w->'canonicalWordId' or a->'senseId' is distinct from w->'senseId' or a->'morphologyId' is distinct from w->'morphologyId'
 or a->'familyKey' is distinct from f->'familyKey' or a->'familyRevision' is distinct from f->'revision'
 or exists(select 1 from unnest(array['basePartId','rootPartId','meaning','reviewedAt','approvalRef']) key where nullif(btrim(a->>key),'') is null)
 or position('/' in a->>'basePartId')>0 or position('/' in a->>'rootPartId')>0 or not isfinite((a->>'reviewedAt')::timestamptz)
 or public.adle_weak_vowel_json_sha256_v1(a-'sourceFingerprint') is distinct from a->>'sourceFingerprint' then return false;end if;
 if exists(select 1 from jsonb_array_elements(w->'parts') outer_part(value) where position('/' in outer_part.value->>'id')>0) or exists(select 1 from jsonb_array_elements(a->'parts') inner_part(value) where position('/' in inner_part.value->>'id')>0) then return false;end if;
 select value into strict b from jsonb_array_elements(w->'parts') where value->'id'=a->'basePartId';
 if b->>'kind'<>'base' or b->'sourceText' is distinct from b->'surfaceText' or b->'gloss' is distinct from a->'meaning'
 or jsonb_array_length(a->'parts') not between 2 and 8 or a->'transformations'<>'[]'::jsonb then return false;end if;
 n:=jsonb_array_length(a->'parts');
 if jsonb_array_length(a->'joins')<>n-1 or (select count(distinct value->>'id') from jsonb_array_elements(a->'parts'))<>n then return false;end if;
 for k in 0..n-1 loop
 p:=a#>array['parts',k::text];
 if not public.adle_greek_exact_keys_v1(p,array['id','kind','sourceText','surfaceText','gloss','displayRange']) or not public.adle_greek_strings_v1(p,array['id','kind','sourceText','surfaceText','gloss'])
 or exists(select 1 from unnest(array['id','sourceText','surfaceText','gloss']) key where nullif(btrim(p->>key),'') is null)
 or p->>'kind' not in('prefix','root','base','suffix','connector') or p->'sourceText' is distinct from p->'surfaceText'
 or not public.adle_greek_exact_keys_v1(p->'displayRange',array['start','end']) or not public.adle_greek_integer_v1(p#>'{displayRange,start}') or not public.adle_greek_integer_v1(p#>'{displayRange,end}')
 or (p#>>'{displayRange,start}')::integer<>pos or (p#>>'{displayRange,end}')::integer<>pos+length(p->>'surfaceText') then return false;end if;
 pos:=pos+length(p->>'surfaceText');joined:=joined||(p->>'surfaceText');s:=s||case when k=0 then '' else ' + ' end||(p->>'sourceText');
 if p->'id'=a->'rootPartId' then root:=p;end if;
 if k<n-1 then j:=a#>array['joins',k::text];if jsonb_typeof(j)<>'object' or j->>'joinType' is distinct from 'none' or (j?'afterPartId' and j->'afterPartId' is distinct from p->'id') or (j?'beforePartId' and j->'beforePartId' is distinct from a#>array['parts',(k+1)::text,'id']) then return false;end if;end if;
 end loop;
 return coalesce(root is not null and root->>'kind'='root' and root->'sourceText'=f->'root' and root->'gloss'=f->'meaning' and joined=b->>'sourceText' and a->>'wordSum'=s||' → '||(b->>'sourceText'),false);
exception when others then return false;
end $$;
create or replace function public.adle_greek_dictionary_facts_valid_v1(c jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=jsonb_build_object('facts',jsonb_build_object('families',c->'families','words',c->'words'),'roster',c->'roster');f jsonb; w jsonb; r jsonb; lin jsonb; part jsonb; link jsonb; j jsonb;
 i integer; k integer; pos integer; n integer; cnt integer; word_ids text[]:=array[]::text[]; learning_ids text[]:=array[]::text[];
 spellings text[]:=array['biology','biography','geography','geology','geothermal'];
 roots text[]:=array['bio','bio','geo','geo','geo'];
 sums text[]:=array['bio + log + y → biology','bio + graph + y → biography','geo + graph + y → geography','geo + log + y → geology','geo + therm + al → geothermal'];
 tokens text[]; joined text; source_sum text; anchor_found boolean; ancestry jsonb;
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
  if not public.adle_greek_exact_keys_v1(w,array['canonicalWordId','spelling','dialect','rowStatus','senseId','pronunciationId','definition','partOfSpeech','ipa','spokenSyllableCount','stressPattern','sentence','targetTokenIndex','morphologyId','wordSum','parts','joins','transformations','memberships','reviewStatus','reviewedAt','approvalRef','sourceFingerprint']||case when w?'rootAncestry' then array['rootAncestry'] else array[]::text[] end)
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
  if w?'rootAncestry' then
   if jsonb_typeof(w->'rootAncestry')<>'array' or jsonb_array_length(w->'rootAncestry')<>1 or (select count(distinct (a->>'basePartId')||'/'||(a->>'rootPartId')) from jsonb_array_elements(w->'rootAncestry') a)<>jsonb_array_length(w->'rootAncestry') then return false;end if;
   for ancestry in select value from jsonb_array_elements(w->'rootAncestry') loop
    if ancestry->'familyKey' is distinct from f->'familyKey' or r->>'componentPartId' is distinct from (ancestry->>'basePartId')||'/'||(ancestry->>'rootPartId') then return false;end if;
    if not exists(select 1 from jsonb_array_elements(c->'roster') rr where rr->'canonicalWordId'=w->'canonicalWordId' and rr->'senseId'=w->'senseId' and rr->'familyKey'=ancestry->'familyKey' and rr->>'componentPartId'=(ancestry->>'basePartId')||'/'||(ancestry->>'rootPartId')) then return false;end if;
    if ancestry->'familyKey'=f->'familyKey' then
     if not public.adle_greek_root_ancestry_valid_v1(ancestry,w,f) then return false;end if;
     if r->>'componentPartId'=(ancestry->>'basePartId')||'/'||(ancestry->>'rootPartId') then anchor_found:=true;end if;
    end if;
   end loop;
  end if;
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


-- Reference-only proof ledger. Nothing in this table is an ordinary teaching word.
create table public.teaching_dictionary_reviewed_root_ancestry (
 id uuid primary key,
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 sense_id text not null, sense_morphology_id uuid not null,
 source_sense_reviewed_at timestamptz not null,
 family_key text not null, family_revision integer not null,
 component_part_id text not null, proof jsonb not null,
 reviewed_by uuid not null, source_reference text not null,
 recorded_at timestamptz not null default clock_timestamp(), withdrawn_at timestamptz,
 withdrawn_by uuid,withdrawal_reference text
);
alter table public.teaching_dictionary_reviewed_root_ancestry enable row level security;
revoke all on public.teaching_dictionary_reviewed_root_ancestry from public,anon,authenticated,service_role;
grant select on public.teaching_dictionary_reviewed_root_ancestry to service_role;
create view public.teaching_dictionary_current_root_ancestry as
select a.* from public.teaching_dictionary_reviewed_root_ancestry a
join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id and ss.reviewed_at=a.source_sense_reviewed_at
join public.teaching_dictionary_current_sense_morphology m on m.id=a.sense_morphology_id and m.canonical_word_id=w.id and m.sense_id=a.sense_id
join public.teaching_dictionary_families_with_current_meaning f on f.family_key=a.family_key and f.revision=a.family_revision and f.is_current_family and f.review_status='approved' and f.base_kind='bound_root'
join public.teaching_dictionary_root_skill_families rf on rf.family_key=f.family_key and rf.revision=f.revision and rf.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and rf.origin_language='Greek' and rf.root_word_id=f.canonical_base_word_id and rf.root_sense_id=f.canonical_base_sense_id and rf.root_text=f.base_lemma
where a.withdrawn_at is null and public.adle_greek_root_ancestry_valid_v1(a.proof,jsonb_build_object('canonicalWordId',w.id,'senseId',a.sense_id,'morphologyId',m.id,'parts',m.morphology_parts),jsonb_build_object('familyKey',f.family_key,'revision',f.revision,'root',f.base_lemma,'meaning',f.base_meaning));
revoke all on public.teaching_dictionary_current_root_ancestry from public,anon,authenticated;
grant select on public.teaching_dictionary_current_root_ancestry to service_role;
create function public.teaching_dictionary_review_root_ancestry_v1(
 p_word_id uuid,p_sense_id text,p_morphology_id uuid,p_expected_sense_reviewed_at timestamptz,
 p_family_key text,p_expected_family_revision integer,p_base_part_id text,p_root_part_id text,
 p_component_meaning text,p_parts jsonb,p_joins jsonb,p_actor uuid,p_source_reference text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare ss record;m record;f record;w record;proof jsonb;proof_id uuid:=gen_random_uuid();component jsonb;
begin
 if p_actor is null or nullif(btrim(p_source_reference),'') is null then raise exception 'ROOT_ANCESTRY_REVIEW_AUTHORITY_REQUIRED';end if;
 -- Serialize with the governed sense importer, and reject stale exact identities.
 select * into strict ss from public.teaching_dictionary_reviewed_sense_sets where canonical_word_id=p_word_id for update;
 if ss.reviewed_at is distinct from p_expected_sense_reviewed_at then raise exception 'ROOT_ANCESTRY_SENSE_CHANGED';end if;
 select * into strict w from public.canonical_teaching_dictionary_words where id=p_word_id and row_status='active' and dialect_code='en-GB' and review_status='approved_for_first_exposure';
 if not exists(select 1 from jsonb_array_elements(ss.sense_set->'senses') s where s->>'id'=p_sense_id and s->>'partOfSpeech'<>'root') then raise exception 'ROOT_ANCESTRY_ORDINARY_SENSE_REQUIRED';end if;
 select * into strict m from public.teaching_dictionary_current_sense_morphology where canonical_word_id=p_word_id and sense_id=p_sense_id and id=p_morphology_id;
 select fm.* into strict f from public.teaching_dictionary_families_with_current_meaning fm join public.teaching_dictionary_root_skill_families rf using(family_key,revision)
 where fm.family_key=p_family_key and fm.revision=p_expected_family_revision and fm.is_current_family and fm.review_status='approved' and fm.base_kind='bound_root' and rf.micro_skill_key='D4_MOR_ROOTS_COMMON_GREEK_ROOTS' and rf.origin_language='Greek' and rf.root_word_id=fm.canonical_base_word_id and rf.root_sense_id=fm.canonical_base_sense_id and rf.root_text=fm.base_lemma;
 select value into strict component from jsonb_array_elements(m.morphology_parts) where value->>'id'=p_base_part_id;
 proof:=jsonb_build_object('id',proof_id,'canonicalWordId',p_word_id,'senseId',p_sense_id,'morphologyId',p_morphology_id,'basePartId',p_base_part_id,'familyKey',p_family_key,'familyRevision',p_expected_family_revision,'rootPartId',p_root_part_id,'meaning',p_component_meaning,'parts',p_parts,'joins',p_joins,'transformations','[]'::jsonb,'wordSum',(select string_agg(p->>'sourceText',' + ' order by n) from jsonb_array_elements(p_parts) with ordinality x(p,n))||' → '||(component->>'sourceText'),'reviewedAt',to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'approvalRef',p_source_reference);
 proof:=proof||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(proof));
 if not public.adle_greek_root_ancestry_valid_v1(proof,jsonb_build_object('canonicalWordId',p_word_id,'senseId',p_sense_id,'morphologyId',p_morphology_id,'parts',m.morphology_parts),jsonb_build_object('familyKey',f.family_key,'revision',f.revision,'root',f.base_lemma,'meaning',f.base_meaning)) then raise exception 'ROOT_ANCESTRY_FACTS_INVALID';end if;
 if exists(select 1 from public.teaching_dictionary_current_root_ancestry where canonical_word_id=p_word_id and sense_id=p_sense_id) then raise exception 'ROOT_ANCESTRY_ALREADY_REVIEWED';end if;
 insert into public.teaching_dictionary_reviewed_root_ancestry(id,canonical_word_id,sense_id,sense_morphology_id,source_sense_reviewed_at,family_key,family_revision,component_part_id,proof,reviewed_by,source_reference)
 values(proof_id,p_word_id,p_sense_id,p_morphology_id,p_expected_sense_reviewed_at,p_family_key,p_expected_family_revision,p_base_part_id||'/'||p_root_part_id,proof,p_actor,p_source_reference);
 return proof;
end $$;
revoke all on function public.teaching_dictionary_review_root_ancestry_v1(uuid,text,uuid,timestamptz,text,integer,text,text,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_review_root_ancestry_v1(uuid,text,uuid,timestamptz,text,integer,text,text,text,jsonb,jsonb,uuid,text) to service_role;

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
 ), scoped_ancestry as materialized (
  select a.* from public.teaching_dictionary_current_root_ancestry a
  join (select distinct word_id,sense_id from requested) q on a.canonical_word_id::text=q.word_id and a.sense_id=q.sense_id
 ), scoped_memberships as materialized (
  -- Each selected word/sense keeps ALL its current memberships, including
  -- components outside the requested focus families. Deduplicate requested
  -- pairs so overlapping focus families cannot duplicate membership facts.
  select m.* from public.teaching_dictionary_current_sense_family_memberships m
  join (select distinct word_id,sense_id from requested) q
   on m.canonical_word_id::text=q.word_id and m.sense_id=q.sense_id
 ), all_memberships as materialized (
  select canonical_word_id,sense_id,sense_morphology_id,family_key,current_family_revision,component_part_id from scoped_memberships
  union all select canonical_word_id,sense_id,sense_morphology_id,family_key,family_revision,component_part_id from scoped_ancestry
 ), scoped_morphology as materialized (
  select a.* from public.teaching_dictionary_current_sense_morphology a
  join (select distinct word_id,sense_id from requested) q
   on a.canonical_word_id::text=q.word_id and a.sense_id=q.sense_id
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
   'memberships',(select coalesce(jsonb_agg(jsonb_build_object('familyKey',m.family_key,'familyRevision',m.current_family_revision,'senseId',m.sense_id,'morphologyId',m.sense_morphology_id,'componentPartId',m.component_part_id,'reviewStatus','approved') order by m.family_key collate "C",m.component_part_id collate "C"),'[]') from all_memberships m where m.canonical_word_id=w.id and m.sense_id=q.sense_id and m.sense_morphology_id=a.id),
   'reviewStatus',w.review_status,'reviewedAt',to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'approvalRef','db:teaching_dictionary_reviewed_sense_sets:'||w.id||':'||to_char(ss.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   ||case when exists(select 1 from scoped_ancestry na where na.sense_morphology_id=a.id) then jsonb_build_object('rootAncestry',(select jsonb_agg(na.proof order by na.component_part_id collate "C") from scoped_ancestry na where na.sense_morphology_id=a.id)) else '{}'::jsonb end fact
  from requested q
  join family_rows f on f.family_key=q.family_key
  join all_memberships link on link.canonical_word_id::text=q.word_id and link.sense_id=q.sense_id and link.family_key=q.family_key and link.component_part_id=q.component_id and link.current_family_revision=f.revision
  join public.canonical_teaching_dictionary_words w on w.id=link.canonical_word_id and w.row_status='active' and w.dialect_code='en-GB' and w.review_status='approved_for_first_exposure'
  join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id
  join lateral(select value from jsonb_array_elements(ss.sense_set->'senses') where value->>'id'=q.sense_id) s on true
  join lateral(select value from jsonb_array_elements(ss.sense_set->'pronunciations') where value->>'id'=s.value->>'pronunciationId') p on true
  join scoped_morphology a on a.id=link.sense_morphology_id and a.canonical_word_id=w.id and a.sense_id=q.sense_id
  where s.value->>'partOfSpeech'<>'root' and not(w.id=f.canonical_base_word_id and q.sense_id=f.canonical_base_sense_id)
 ) select jsonb_build_object('sourceClass','canonical_reviewed','families',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by fact->>'root' collate "C") from families),'[]'),'words',coalesce((select jsonb_agg(fact||jsonb_build_object('sourceFingerprint',public.adle_weak_vowel_json_sha256_v1(fact)) order by ord) from (select distinct on (fact->>'canonicalWordId') fact,ord from words order by fact->>'canonicalWordId',ord) unique_words),'[]'),'roster',p_roster) into result;
 return result||jsonb_build_object('dictionaryFingerprint',public.adle_weak_vowel_json_sha256_v1(result));
end $$;



create or replace view public.teaching_dictionary_root_language_assignments as
with aliases as (
 select distinct family_key,canonical_family_key from public.teaching_dictionary_families_with_current_meaning
), members as (
 select m.canonical_word_id,m.sense_id,f.family_key,f.revision,f.root_text,f.origin_language,f.micro_skill_key,
 f.display_name,greatest(f.reviewed_at,m.reviewed_at) source_reviewed_at
 from public.teaching_dictionary_current_sense_family_memberships m
 join aliases a on a.family_key=m.family_key
 join public.teaching_dictionary_root_skill_families f on f.family_key=a.canonical_family_key
 join public.teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=m.canonical_word_id
 join lateral jsonb_array_elements(s.sense_set->'senses') sense on sense->>'id'=m.sense_id
 where sense->>'partOfSpeech'<>'root'
 union all
 select m.canonical_word_id,
 case when jsonb_array_length(s.sense_set->'senses')=1 and s.sense_set#>>'{senses,0,partOfSpeech}'<>'root'
 then s.sense_set#>>'{senses,0,id}' end,
 f.family_key,f.revision,f.root_text,f.origin_language,f.micro_skill_key,f.display_name,f.reviewed_at
 from public.teaching_dictionary_spelling_lexical_members m
 join (select distinct on(family_key) family_key,revision,canonical_family_key
 from public.teaching_dictionary_families_with_current_meaning where review_status='approved'
 order by family_key,revision desc) a on a.family_key=m.family_key and a.revision=m.revision
 join public.teaching_dictionary_root_skill_families f on f.family_key=a.canonical_family_key
 left join public.teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=m.canonical_word_id
 where m.canonical_word_id<>f.root_word_id
 union all
 select a.canonical_word_id,a.sense_id,f.family_key,f.revision,f.root_text,f.origin_language,f.micro_skill_key,f.display_name,a.recorded_at
 from public.teaching_dictionary_current_root_ancestry a join public.teaching_dictionary_root_skill_families f on f.family_key=a.family_key and f.revision=a.family_revision
), combined as (
 select f.root_word_id canonical_word_id,f.root_sense_id sense_id,'root_support'::text assignment_role,
 f.family_key,f.revision,f.root_text,f.origin_language,f.micro_skill_key,f.display_name,f.reviewed_at source_reviewed_at
 from public.teaching_dictionary_root_skill_families f
 union all
 select m.canonical_word_id,m.sense_id,'family_member',m.family_key,m.revision,m.root_text,m.origin_language,
 m.micro_skill_key,m.display_name,m.source_reviewed_at from members m
 where not exists(select 1 from public.teaching_dictionary_root_only_entries r where r.canonical_word_id=m.canonical_word_id)
)
select a.canonical_word_id,a.sense_id,a.assignment_role,a.family_key,a.revision,a.root_text,a.origin_language,
 a.micro_skill_key,a.display_name,max(a.source_reviewed_at) source_reviewed_at
from combined a join public.canonical_teaching_dictionary_words w on w.id=a.canonical_word_id
 and w.row_status='active' and w.review_status='approved_for_first_exposure'
group by a.canonical_word_id,a.sense_id,a.assignment_role,a.family_key,a.revision,a.root_text,a.origin_language,a.micro_skill_key,a.display_name;

-- Presentation of proven inner parts is confined to root highlighting/tree.
-- Forge and displayed primary sum continue to use the original canonical parts.
create function public.adle_greek_activity_parts_v1(w jsonb,path text) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare a jsonb;b jsonb;p jsonb;q jsonb;out jsonb:='[]';offset_start integer;
begin
 if exists(select 1 from jsonb_array_elements(w->'parts') x where x->>'id'=path) then return w->'parts';end if;
 select value into strict a from jsonb_array_elements(w->'rootAncestry') where path=(value->>'basePartId')||'/'||(value->>'rootPartId');
 for p in select value from jsonb_array_elements(w->'parts') loop
  if p->'id'=a->'basePartId' then
   offset_start:=(p#>>'{displayRange,start}')::integer;
   for q in select value from jsonb_array_elements(a->'parts') loop
    out:=out||jsonb_build_array(q||jsonb_build_object('id',(p->>'id')||'/'||(q->>'id'),'displayRange',jsonb_build_object('start',offset_start+(q#>>'{displayRange,start}')::integer,'end',offset_start+(q#>>'{displayRange,end}')::integer)));
   end loop;
  else out:=out||jsonb_build_array(p);end if;
 end loop;
 return out;
end $$;
create or replace function public.adle_greek_root_cuts_v1(s jsonb,id text) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(v order by n),'[]'::jsonb) from (
 select part#>'{displayRange,start}' v,1 n,w->>'spelling' spelling from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') w,
 jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r,
 lateral jsonb_array_elements(public.adle_greek_activity_parts_v1(w,r->>'componentPartId')) part
 where w->>'canonicalWordId'=id and r->>'canonicalWordId'=id and part->>'id'=r->>'componentPartId'
 union all
 select part#>'{displayRange,end}',2,w->>'spelling' from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') w,
 jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r,
 lateral jsonb_array_elements(public.adle_greek_activity_parts_v1(w,r->>'componentPartId')) part
 where w->>'canonicalWordId'=id and r->>'canonicalWordId'=id and part->>'id'=r->>'componentPartId'
 ) q where v::integer>0 and v::integer<length(spelling)
$$;
create or replace function public.adle_greek_tree_targets_v1(s jsonb,family_id text) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w->'canonicalWordId','parts',
 (select coalesce(jsonb_agg(p||jsonb_build_object('pieceId',(w->>'canonicalWordId')||':'||(pn-1)) order by pn),'[]'::jsonb) from jsonb_array_elements(public.adle_greek_activity_parts_v1(w,r->>'componentPartId')) with ordinality part(p,pn) where p->>'id'<>r->>'componentPartId')) order by n),'[]'::jsonb)
 from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') with ordinality word(w,n),jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r
 where r->>'canonicalWordId'=w->>'canonicalWordId' and r->>'familyKey'=family_id
$$;
revoke all on function public.adle_greek_root_ancestry_valid_v1(jsonb,jsonb,jsonb),public.adle_greek_activity_parts_v1(jsonb,text) from public,anon,authenticated;
grant execute on function public.adle_greek_root_ancestry_valid_v1(jsonb,jsonb,jsonb),public.adle_greek_activity_parts_v1(jsonb,text) to service_role;
create function public.teaching_dictionary_withdraw_root_ancestry_v1(p_id uuid,p_actor uuid,p_source_reference text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_actor is null or nullif(btrim(p_source_reference),'') is null then raise exception 'ROOT_ANCESTRY_REVIEW_AUTHORITY_REQUIRED';end if;
 update public.teaching_dictionary_reviewed_root_ancestry set withdrawn_at=clock_timestamp(),withdrawn_by=p_actor,withdrawal_reference=p_source_reference where id=p_id and withdrawn_at is null;
 if not found then raise exception 'ROOT_ANCESTRY_CURRENT_PROOF_REQUIRED';end if;
end $$;
revoke all on function public.teaching_dictionary_withdraw_root_ancestry_v1(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_withdraw_root_ancestry_v1(uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
