begin;
create function public.adle_greek_progress_transition_v1(s jsonb,p jsonb,n jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare stages text[]:=array['oracle','tree','javelin','discus','forge','archery','trial'];phases text[]:=array['cover','dictate','reflect'];allowed text[];ids text[];owner text;key text;id text;family record;entry record;after jsonb;cuts jsonb;v jsonb;
begin
 if not public.adle_greek_progress_valid_v1(s,n) or n#>'{trial,finished}'<>'false'::jsonb then return false;end if;
 if p is null or p='null'::jsonb then return n=public.adle_greek_initial_progress_v1(s);end if;
 if not public.adle_greek_progress_valid_v1(s,p) or p#>'{trial,finished}'<>'false'::jsonb then return false;end if;
 if array_position(stages,n->>'frontier')<>greatest(array_position(stages,p->>'frontier'),array_position(stages,n->>'stage')) or array_position(stages,n->>'stage')>array_position(stages,p->>'stage')+1 then return false;end if;
 foreach owner in array stages loop if p->owner is distinct from n->owner and p->>'stage'<>owner then return false;end if;end loop;
 if p->>'stage'='trial' then
  allowed:=case p#>>'{trial,phase}' when 'cover' then array['activeWordId','coverStates','coverAttempts','phase'] when 'dictate' then array['activeWordId','sentenceDrafts','sentenceAttempts','phase'] else array['reflection'] end;
  for key in select jsonb_object_keys(p->'trial') loop if p#>array['trial',key] is distinct from n#>array['trial',key] and not key=any(allowed) then return false;end if;end loop;
  if array_position(phases,n#>>'{trial,phase}')<array_position(phases,p#>>'{trial,phase}') or array_position(phases,n#>>'{trial,phase}')>array_position(phases,p#>>'{trial,phase}')+1 then return false;end if;
  foreach key in array array['coverStates','coverAttempts','sentenceDrafts','sentenceAttempts'] loop
   for id in select k from (select jsonb_object_keys(p#>array['trial',key]) k union select jsonb_object_keys(n#>array['trial',key]) k) q loop
    if p#>array['trial',key,id] is distinct from n#>array['trial',key,id] and id<>p#>>'{trial,activeWordId}' then return false;end if;
   end loop;
  end loop;
  for id in select jsonb_object_keys(n#>'{trial,coverAttempts}') loop
   if not (p#>'{trial,coverAttempts}')?id and p#>>array['trial','coverStates',id,'state'] is distinct from 'write' then return false;end if;
  end loop;
  if p#>'{trial,activeWordId}'<>n#>'{trial,activeWordId}' then
   key:=case when p#>>'{trial,phase}'='cover' then 'coverAttempts' else 'sentenceAttempts' end;
   if not (n#>array['trial',key])?(p#>>'{trial,activeWordId}') then return false;end if;
  end if;
 end if;
 foreach key in array array['coverAttempts','sentenceAttempts'] loop
  if exists(select 1 from jsonb_object_keys(n#>array['trial',key]) as entry_id(k) where not (p#>array['trial',key])?entry_id.k) and not (p->>'stage'='trial' and n->>'stage'='trial' and p#>>'{trial,phase}'=(case when key='coverAttempts' then 'cover' else 'dictate' end)) then return false;end if;
  for entry in select * from jsonb_each(p#>array['trial',key]) loop if n#>array['trial',key,entry.key] is distinct from entry.value then return false;end if;end loop;
 end loop;
 if p#>'{oracle,complete}'='true'::jsonb and n#>'{oracle,complete}'<>'true'::jsonb then return false;end if;
 if p#>'{oracle,complete}'='false'::jsonb and ((n#>>'{oracle,pageIndex}')::integer>(p#>>'{oracle,pageIndex}')::integer+1 or (n#>'{oracle,complete}'='true'::jsonb and (n#>>'{oracle,pageIndex}')::integer<>jsonb_array_length(s#>'{payload,teaching,oracle,pages}'))) then return false;end if;
 for family in select * from jsonb_each(p#>'{tree,familyProgress}') loop
  for id in select jsonb_array_elements_text(family.value->'completedTargetIds') loop
   if not coalesce((n#>array['tree','familyProgress',family.key,'completedTargetIds'])?id,false) or n#>array['tree','familyProgress',family.key,'placements',id] is distinct from family.value#>array['placements',id] then return false;end if;
  end loop;
 end loop;
 select array_agg(w->>'canonicalWordId') into ids from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') w;
 foreach id in array ids loop
  cuts:=public.adle_greek_root_cuts_v1(s,id);
  if coalesce((p#>array['javelin','cutsByWord',id]) @> cuts,false) and p#>array['javelin','cutsByWord',id] is distinct from n#>array['javelin','cutsByWord',id] then return false;end if;
 end loop;
 if not (n#>'{discus,connectedWordIds}') @> (p#>'{discus,connectedWordIds}') then return false;end if;
 for entry in select * from jsonb_each(p#>'{forge,progressByWord}') loop
  after:=n#>array['forge','progressByWord',entry.key];v:=entry.value;
  if (v->'completed'='true'::jsonb and v is distinct from after) or (after is not null and v->'placedIds' is distinct from after->'placedIds' and jsonb_array_length(after->'weldedJoinIndices')>0) or (after is not null and v->'placedIds'=after->'placedIds' and not (after->'weldedJoinIndices') @> (v->'weldedJoinIndices')) then return false;end if;
 end loop;
 foreach owner in array array['javelin','discus'] loop
  for entry in select * from jsonb_each(p#>array[owner,'missesByWord']) loop if coalesce((n#>>array[owner,'missesByWord',entry.key])::numeric,0)<entry.value::numeric then return false;end if;end loop;
 end loop;
 if p#>>'{archery,phase}'<>'ready' and p#>'{archery,roundOrder}'<>n#>'{archery,roundOrder}' then return false;end if;
 for entry in select * from jsonb_each(p#>'{archery,answers}') loop if n#>array['archery','answers',entry.key] is distinct from entry.value then return false;end if;end loop;
 return true;
exception when others then return false;
end $$;
create function public.adle_greek_checkpoint_valid_v1(s jsonb,p jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare id text; utterance jsonb;
begin
 if not public.adle_greek_exact_keys_v1(p,array['schemaVersion','snapshotFingerprint','state','speechReceipts']) or p->'schemaVersion' is distinct from '1'::jsonb or p->'snapshotFingerprint' is distinct from s#>'{provenance,sourceFingerprint}' or not public.adle_greek_progress_valid_v1(s,p->'state') or jsonb_typeof(p->'speechReceipts') is distinct from 'object' or (select count(*) from jsonb_object_keys(p->'speechReceipts'))<>(select count(*) from jsonb_object_keys(p#>'{state,trial,sentenceAttempts}')) then return false;end if;
 for id in select jsonb_object_keys(p#>'{state,trial,sentenceAttempts}') loop
  select u into strict utterance from jsonb_array_elements(s#>'{payload,teaching,utterances}') u where u->>'canonicalWordId'=id;
  if not public.adle_greek_speech_receipt_valid_v1(p->'speechReceipts'->id,id,utterance->>'utteranceSha256') then return false;end if;
 end loop;
 return true;
exception when others then return false;
end $$;
create function public.adle_greek_initial_checkpoint_v1(s jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('schemaVersion',1,'snapshotFingerprint',s#>'{provenance,sourceFingerprint}','state',public.adle_greek_initial_progress_v1(s),'speechReceipts','{}'::jsonb)
$$;
create function public.adle_greek_checkpoint_transition_v1(s jsonb,p jsonb,n jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare entry record;
begin
 if not public.adle_greek_checkpoint_valid_v1(s,n) or n#>'{state,trial,finished}'<>'false'::jsonb then return false;end if;
 if p is null or p='null'::jsonb then return n=public.adle_greek_initial_checkpoint_v1(s);end if;
 if not public.adle_greek_checkpoint_valid_v1(s,p) or not public.adle_greek_progress_transition_v1(s,p->'state',n->'state') then return false;end if;
 for entry in select * from jsonb_each(p->'speechReceipts') loop if n->'speechReceipts'->entry.key is distinct from entry.value then return false;end if;end loop;
 for entry in select * from jsonb_each(n->'speechReceipts') loop
  if not (p->'speechReceipts')?entry.key and not (p#>>'{state,stage}'='trial' and p#>>'{state,trial,phase}'='dictate' and p#>>'{state,trial,activeWordId}'=entry.key and not (p#>'{state,trial,sentenceAttempts}')?entry.key and (n#>'{state,trial,sentenceAttempts}')?entry.key) then return false;end if;
 end loop;
 return true;
exception when others then return false;
end $$;
revoke all on function public.adle_greek_progress_transition_v1(jsonb,jsonb,jsonb),public.adle_greek_checkpoint_valid_v1(jsonb,jsonb),public.adle_greek_initial_checkpoint_v1(jsonb),public.adle_greek_checkpoint_transition_v1(jsonb,jsonb,jsonb) from public;
commit;
