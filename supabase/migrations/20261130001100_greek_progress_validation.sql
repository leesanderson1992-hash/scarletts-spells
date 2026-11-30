begin;
-- Match JavaScript string limits (UTF-16 code units), including emoji.
create function public.adle_greek_utf16_length_v1(p text) returns integer language sql immutable strict as $$
 select coalesce(sum(case when ascii(ch)>65535 then 2 else 1 end),0)::integer from regexp_split_to_table(p,'') ch where ch<>''
$$;
create function public.adle_greek_nonblank_v1(p text) returns boolean language sql immutable as $$
 select coalesce(translate(p,chr(9)||chr(10)||chr(11)||chr(12)||chr(13)||chr(32)||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279),'')<>'',false)
$$;
create function public.adle_greek_map_keys_v1(p jsonb,ids text[]) returns boolean language plpgsql immutable as $$
begin return coalesce(jsonb_typeof(p)='object' and not exists(select 1 from jsonb_object_keys(p) k where not k=any(ids)),false);exception when others then return false;end $$;
create function public.adle_greek_id_list_v1(p jsonb,ids text[]) returns boolean language plpgsql immutable as $$
begin return coalesce(jsonb_typeof(p)='array' and not exists(select 1 from jsonb_array_elements(p) v where jsonb_typeof(v)<>'string' or not (v#>>'{}')=any(ids)) and jsonb_array_length(p)=(select count(distinct v) from jsonb_array_elements(p) v),false);exception when others then return false;end $$;
create function public.adle_greek_initial_progress_v1(s jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('schemaVersion',1,'contentId',s#>'{payload,resolvedLesson,contentVersion}','stage','oracle','frontier','oracle',
 'oracle',jsonb_build_object('pageIndex',0,'complete',false),'tree',jsonb_build_object('familyId',s#>'{payload,resolvedLesson,facts,families,0,familyKey}','activeWordByFamily','{}'::jsonb,'familyProgress','{}'::jsonb),
 'javelin',jsonb_build_object('activeWordId',s#>'{payload,resolvedLesson,facts,words,0,canonicalWordId}','cutsByWord','{}'::jsonb,'missesByWord','{}'::jsonb),
 'discus',jsonb_build_object('connectedWordIds','[]'::jsonb,'missesByWord','{}'::jsonb),'forge',jsonb_build_object('activeWordId',s#>'{payload,resolvedLesson,facts,words,0,canonicalWordId}','progressByWord','{}'::jsonb),
 'archery',jsonb_build_object('phase','ready','roundOrder','[]'::jsonb,'roundIndex',0,'answers','{}'::jsonb),
 'trial',jsonb_build_object('phase','cover','activeWordId',s#>'{payload,resolvedLesson,facts,words,0,canonicalWordId}','coverStates','{}'::jsonb,'coverAttempts','{}'::jsonb,'sentenceDrafts','{}'::jsonb,'sentenceAttempts','{}'::jsonb,'reflection','','finished',false))
$$;
create function public.adle_greek_root_cuts_v1(s jsonb,id text) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(v order by n),'[]'::jsonb) from (
 select part#>'{displayRange,start}' v,1 n,w->>'spelling' spelling from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') w,
 jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r,jsonb_array_elements(w->'parts') part
 where w->>'canonicalWordId'=id and r->>'canonicalWordId'=id and part->>'id'=r->>'componentPartId'
 union all
 select part#>'{displayRange,end}',2,w->>'spelling' from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') w,
 jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r,jsonb_array_elements(w->'parts') part
 where w->>'canonicalWordId'=id and r->>'canonicalWordId'=id and part->>'id'=r->>'componentPartId'
 ) q where v::integer>0 and v::integer<length(spelling)
$$;
-- Excludes only the selected family anchor. Additional roots remain movable.
create function public.adle_greek_tree_targets_v1(s jsonb,family_id text) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w->'canonicalWordId','parts',
 (select jsonb_agg(p||jsonb_build_object('pieceId',(w->>'canonicalWordId')||':'||(pn-1)) order by pn) from jsonb_array_elements(w->'parts') with ordinality part(p,pn) where p->>'id'<>r->>'componentPartId')) order by n),'[]'::jsonb)
 from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') with ordinality word(w,n),jsonb_array_elements(s#>'{payload,resolvedLesson,roster}') r
 where r->>'canonicalWordId'=w->>'canonicalWordId' and r->>'familyKey'=family_id
$$;
create function public.adle_greek_trees_valid_v1(s jsonb,p jsonb,require_complete boolean default false) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare family_ids text[]; family_id text; targets jsonb; target_ids text[]; target jsonb; source jsonb; actual jsonb; expected jsonb; saved jsonb; placements jsonb; pair record; part_id text; used text[]; slot integer;
begin
 select array_agg(f->>'familyKey' order by n) into family_ids from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,families}') with ordinality x(f,n);
 if not coalesce((p#>>'{tree,familyId}')=any(family_ids),false) or not public.adle_greek_map_keys_v1(p#>'{tree,activeWordByFamily}',family_ids) or not public.adle_greek_map_keys_v1(p#>'{tree,familyProgress}',family_ids) then return false;end if;
 for pair in select * from jsonb_each(p#>'{tree,activeWordByFamily}') loop
  if not exists(select 1 from jsonb_array_elements(public.adle_greek_tree_targets_v1(s,pair.key)) w where w->'id'=pair.value) then return false;end if;
 end loop;
 foreach family_id in array family_ids loop
  targets:=public.adle_greek_tree_targets_v1(s,family_id);select array_agg(t->>'id') into target_ids from jsonb_array_elements(targets) t;
  saved:=p#>array['tree','familyProgress',family_id];used:=array[]::text[];
  if saved is null then if require_complete then return false;else continue;end if;end if;
  if not public.adle_greek_exact_keys_v1(saved,array['placements','completedTargetIds']) or not public.adle_greek_map_keys_v1(saved->'placements',target_ids) or not public.adle_greek_id_list_v1(saved->'completedTargetIds',target_ids) then return false;end if;
  if require_complete and jsonb_array_length(saved->'completedTargetIds')<>cardinality(target_ids) then return false;end if;
  for pair in select * from jsonb_each(saved->'placements') loop
   select t into strict target from jsonb_array_elements(targets) t where t->>'id'=pair.key;placements:=pair.value;
   if jsonb_typeof(placements) is distinct from 'array' or jsonb_array_length(placements)<>jsonb_array_length(target->'parts') then return false;end if;
   for slot in 0..jsonb_array_length(placements)-1 loop
    if placements->slot='null'::jsonb then continue;end if;
    if jsonb_typeof(placements->slot)<>'string' then return false;end if;
    part_id:=placements->>slot;
    if part_id=any(used) then return false;end if;used:=array_append(used,part_id);
    if not exists(select 1 from jsonb_array_elements(targets) t,jsonb_array_elements(t->'parts') part where part->>'pieceId'=part_id) then return false;end if;
   end loop;
  end loop;
  for part_id in select jsonb_array_elements_text(saved->'completedTargetIds') loop
   select t into strict target from jsonb_array_elements(targets) t where t->>'id'=part_id;
   placements:=saved->'placements'->part_id;
   if placements is null then return false;end if;
   for slot in 0..jsonb_array_length(target->'parts')-1 loop
    expected:=target->'parts'->slot;
    select part into actual from jsonb_array_elements(targets) t,jsonb_array_elements(t->'parts') part where part->>'pieceId'=placements->>slot;
    if actual is null or actual->'sourceText' is distinct from expected->'sourceText' or actual->'kind' is distinct from expected->'kind' or actual->'gloss' is distinct from expected->'gloss' then return false;end if;
   end loop;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;
create function public.adle_greek_progress_valid_v1(s jsonb,p jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare stages text[]:=array['oracle','tree','javelin','discus','forge','archery','trial'];ids text[]; front integer; stage integer; i integer; active integer; count_entries integer; key text; owner text; id text; pair record; v jsonb; a jsonb; bank jsonb; expected jsonb; cuts jsonb; answer jsonb; blank jsonb;
begin
 select array_agg(w->>'canonicalWordId' order by n) into ids from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') with ordinality x(w,n);
 front:=array_position(stages,p->>'frontier');stage:=array_position(stages,p->>'stage');
 if not public.adle_greek_exact_keys_v1(p,array['schemaVersion','contentId','stage','frontier','oracle','tree','javelin','discus','forge','archery','trial']) or p->'schemaVersion' is distinct from '1'::jsonb or p->'contentId' is distinct from s#>'{payload,resolvedLesson,contentVersion}' or front is null or stage is null or stage>front
 or not public.adle_greek_exact_keys_v1(p->'oracle',array['pageIndex','complete']) or not public.adle_greek_integer_v1(p#>'{oracle,pageIndex}',0,jsonb_array_length(s#>'{payload,teaching,oracle,pages}')) or jsonb_typeof(p#>'{oracle,complete}') is distinct from 'boolean'
 or not public.adle_greek_exact_keys_v1(p->'tree',array['familyId','activeWordByFamily','familyProgress']) or not public.adle_greek_trees_valid_v1(s,p)
 or not public.adle_greek_exact_keys_v1(p->'javelin',array['activeWordId','cutsByWord','missesByWord']) or not coalesce((p#>>'{javelin,activeWordId}')=any(ids),false) or not public.adle_greek_map_keys_v1(p#>'{javelin,cutsByWord}',ids)
 or not public.adle_greek_exact_keys_v1(p->'discus',array['connectedWordIds','missesByWord']) or not public.adle_greek_id_list_v1(p#>'{discus,connectedWordIds}',ids)
 or not public.adle_greek_exact_keys_v1(p->'forge',array['activeWordId','progressByWord']) or not coalesce((p#>>'{forge,activeWordId}')=any(ids),false) or not public.adle_greek_map_keys_v1(p#>'{forge,progressByWord}',ids)
 or not public.adle_greek_exact_keys_v1(p->'archery',array['phase','roundOrder','roundIndex','answers'])
 or not public.adle_greek_exact_keys_v1(p->'trial',array['phase','activeWordId','coverStates','coverAttempts','sentenceDrafts','sentenceAttempts','reflection','finished']) or not coalesce((p#>>'{trial,phase}')=any(array['cover','dictate','reflect']),false) or not coalesce((p#>>'{trial,activeWordId}')=any(ids),false) or not public.adle_greek_map_keys_v1(p#>'{trial,coverStates}',ids)
 or jsonb_typeof(p#>'{trial,reflection}') is distinct from 'string' or public.adle_greek_utf16_length_v1(p#>>'{trial,reflection}')>2000 or jsonb_typeof(p#>'{trial,finished}') is distinct from 'boolean' then return false;end if;
 foreach owner in array array['javelin','discus'] loop
  if not public.adle_greek_map_keys_v1(p#>array[owner,'missesByWord'],ids) or exists(select 1 from jsonb_each(p#>array[owner,'missesByWord']) x where not public.adle_greek_integer_v1(x.value)) then return false;end if;
 end loop;
 for pair in select * from jsonb_each(p#>'{javelin,cutsByWord}') loop
  cuts:=public.adle_greek_root_cuts_v1(s,pair.key);
  if jsonb_typeof(pair.value) is distinct from 'array' or jsonb_array_length(pair.value)<>(select count(distinct x) from jsonb_array_elements(pair.value) x) or exists(select 1 from jsonb_array_elements(pair.value) x where not cuts @> jsonb_build_array(x)) then return false;end if;
 end loop;
 for pair in select * from jsonb_each(p#>'{forge,progressByWord}') loop
  v:=pair.value;select b into strict bank from jsonb_array_elements(s#>'{payload,teaching,forge,banks}') b where b->>'canonicalWordId'=pair.key;expected:=bank->'expectedIds';
  if not public.adle_greek_exact_keys_v1(v,array['placedIds','placementSignature','weldedJoinIndices','completed']) or jsonb_typeof(v->'placedIds') is distinct from 'array' or jsonb_array_length(v->'placedIds')<>jsonb_array_length(expected) or v->>'placementSignature' is distinct from public.adle_weak_vowel_canonical_json_text_v1(v->'placedIds') or jsonb_typeof(v->'completed') is distinct from 'boolean' or jsonb_typeof(v->'weldedJoinIndices') is distinct from 'array' then return false;end if;
  if (select count(*) from jsonb_array_elements(v->'placedIds') x where x<>'null'::jsonb)<>(select count(distinct x) from jsonb_array_elements(v->'placedIds') x where x<>'null'::jsonb)
   or exists(select 1 from jsonb_array_elements(v->'placedIds') x where x<>'null'::jsonb and (jsonb_typeof(x)<>'string' or not exists(select 1 from jsonb_array_elements(bank->'bank') b where b->'id'=x)))
   or jsonb_array_length(v->'weldedJoinIndices')<>(select count(distinct x) from jsonb_array_elements(v->'weldedJoinIndices') x) then return false;end if;
  for a in select value from jsonb_array_elements(v->'weldedJoinIndices') loop
   if not public.adle_greek_integer_v1(a,0,jsonb_array_length(expected)-2) or v->'placedIds'->(a::integer)='null'::jsonb or v->'placedIds'->(a::integer+1)='null'::jsonb then return false;end if;
  end loop;
  if v->'completed'='true'::jsonb and (v->'placedIds'<>expected or jsonb_array_length(v->'weldedJoinIndices')<>jsonb_array_length(expected)-1) then return false;end if;
 end loop;
 a:=p->'archery';
 if not coalesce((a->>'phase')=any(array['ready','active','complete']),false) or not public.adle_greek_id_list_v1(a->'roundOrder',ids) or not public.adle_greek_integer_v1(a->'roundIndex',0,cardinality(ids)) or not public.adle_greek_map_keys_v1(a->'answers',ids) then return false;end if;
 select count(*) into count_entries from jsonb_object_keys(a->'answers');
 if a->>'phase'='ready' then
  if jsonb_array_length(a->'roundOrder')<>0 or a->'roundIndex'<>'0'::jsonb or count_entries<>0 then return false;end if;
 else
  if jsonb_array_length(a->'roundOrder')<>cardinality(ids) or count_entries<>(a->>'roundIndex')::integer or ((a->>'phase'='complete') is distinct from ((a->>'roundIndex')::integer=cardinality(ids))) then return false;end if;
  for i in 0..(a->>'roundIndex')::integer-1 loop
   id:=a->'roundOrder'->>i;answer:=a->'answers'->id;
   select b into strict bank from jsonb_array_elements(s#>'{payload,teaching,archery,choices}') b where b->>'canonicalWordId'=id;
   if not public.adle_greek_exact_keys_v1(answer,array['selectedChoiceId','correct']) or jsonb_typeof(answer->'correct') is distinct from 'boolean' or not exists(select 1 from jsonb_array_elements(bank->'options') o where o->'id'=answer->'selectedChoiceId' and (o->'id'=bank->'correctChoiceId')=(answer->>'correct')::boolean) then return false;end if;
  end loop;
 end if;
 foreach key in array array['coverAttempts','sentenceDrafts','sentenceAttempts'] loop
  if not public.adle_greek_map_keys_v1(p#>array['trial',key],ids) then return false;end if;
  for pair in select * from jsonb_each(p#>array['trial',key]) loop
   if jsonb_typeof(pair.value)<>'string' or public.adle_greek_utf16_length_v1(pair.value#>>'{}')>(case when key='coverAttempts' then 200 else 1000 end) or (key<>'sentenceDrafts' and not public.adle_greek_nonblank_v1(pair.value#>>'{}')) then return false;end if;
  end loop;
 end loop;
 for pair in select * from jsonb_each(p#>'{trial,coverStates}') loop
  v:=pair.value;
  if not public.adle_greek_exact_keys_v1(v,array['state','attempt']) or not coalesce((v->>'state')=any(array['look','cover','write','check']),false) or jsonb_typeof(v->'attempt') is distinct from 'string' or public.adle_greek_utf16_length_v1(v->>'attempt')>200 then return false;end if;
  if v->>'state'='check' then if p#>array['trial','coverAttempts',pair.key] is distinct from v->'attempt' then return false;end if;
  elsif (p#>'{trial,coverAttempts}')?pair.key then return false;end if;
 end loop;
 for pair in select * from jsonb_each(p#>'{trial,coverAttempts}') loop
  if p#>>array['trial','coverStates',pair.key,'state'] is distinct from 'check' or p#>array['trial','coverStates',pair.key,'attempt'] is distinct from pair.value then return false;end if;
 end loop;
 for pair in select * from jsonb_each(p#>'{trial,sentenceAttempts}') loop
  if p#>array['trial','sentenceDrafts',pair.key] is distinct from pair.value then return false;end if;
 end loop;
 if (front>=2 and p#>'{oracle,complete}'<>'true'::jsonb) or (front>=3 and not public.adle_greek_trees_valid_v1(s,p,true)) or (front>=5 and jsonb_array_length(p#>'{discus,connectedWordIds}')<>cardinality(ids)) or (front>=7 and p#>>'{archery,phase}'<>'complete') then return false;end if;
 foreach id in array ids loop
  if front>=4 and not coalesce((p#>array['javelin','cutsByWord',id]) @> public.adle_greek_root_cuts_v1(s,id),false) then return false;end if;
  if front>=6 and p#>array['forge','progressByWord',id,'completed'] is distinct from 'true'::jsonb then return false;end if;
  if p#>>'{trial,phase}'<>'cover' and not (p#>'{trial,coverAttempts}')?id then return false;end if;
  if p#>>'{trial,phase}'='reflect' and not (p#>'{trial,sentenceAttempts}')?id then return false;end if;
 end loop;
 if p#>>'{trial,phase}'='cover' and (p#>'{trial,sentenceDrafts}'<>'{}'::jsonb or p#>'{trial,sentenceAttempts}'<>'{}'::jsonb or p#>>'{trial,reflection}'<>'') then return false;end if;
 if p#>>'{trial,phase}'='dictate' and p#>>'{trial,reflection}'<>'' then return false;end if;
 active:=array_position(ids,p#>>'{trial,activeWordId}');
 if p#>>'{trial,phase}'<>'reflect' then
  key:=case when p#>>'{trial,phase}'='cover' then 'coverAttempts' else 'sentenceAttempts' end;owner:=case when key='coverAttempts' then 'coverStates' else 'sentenceDrafts' end;
  for i in 1..cardinality(ids) loop
   if (i<active and not (p#>array['trial',key])?ids[i]) or (i>active and ((p#>array['trial',key])?ids[i] or (p#>array['trial',owner])?ids[i])) then return false;end if;
  end loop;
 end if;
 blank:=public.adle_greek_initial_progress_v1(s);
 for i in front+1..cardinality(stages) loop if p->stages[i] is distinct from blank->stages[i] then return false;end if;end loop;
 return p#>'{trial,finished}'='false'::jsonb or (p->>'stage'='trial' and p#>>'{trial,phase}'='reflect' and public.adle_greek_nonblank_v1(p#>>'{trial,reflection}'));
exception when others then return false;
end $$;
revoke all on function public.adle_greek_utf16_length_v1(text),public.adle_greek_nonblank_v1(text),public.adle_greek_map_keys_v1(jsonb,text[]),public.adle_greek_id_list_v1(jsonb,text[]),public.adle_greek_initial_progress_v1(jsonb),public.adle_greek_root_cuts_v1(jsonb,text),public.adle_greek_tree_targets_v1(jsonb,text),public.adle_greek_trees_valid_v1(jsonb,jsonb,boolean),public.adle_greek_progress_valid_v1(jsonb,jsonb) from public;
commit;
