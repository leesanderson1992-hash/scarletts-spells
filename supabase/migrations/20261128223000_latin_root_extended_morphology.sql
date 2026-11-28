-- Support extended, dictionary-bound word structures. Existing saved lessons remain valid.
begin;
create function public.adle_latin_root_fixed_part_v2(word jsonb,part jsonb) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select case when word ? 'familyRootPartId' then part->>'id'=word->>'familyRootPartId' else part->>'role'='root' end
$$;
create function public.adle_latin_root_presented_parts_v2(fact jsonb,family jsonb) returns jsonb
language sql immutable set search_path=public,pg_temp as $$
 select jsonb_agg(jsonb_build_object('id',p.value->>'id','sourceText',p.value->>'sourceText',
  'text',p.value->>'surfaceText','role',p.value->>'kind','meaning',case
   when p.value->>'id'=fact->>'componentPartId' then family->>'meaning'
   when p.value->>'kind'='connector' and nullif(btrim(p.value->>'gloss'),'') is null then 'linking vowel; no separate meaning'
   else p.value->>'gloss' end) order by p.ordinality)
 from jsonb_array_elements(fact->'parts') with ordinality p
$$;
create or replace function public.adle_latin_root_trees_valid_v1(content jsonb,state jsonb,require_complete boolean)
returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare family jsonb; snapshot jsonb; word jsonb; placements jsonb; part jsonb; actual_part jsonb;
 piece text; source_word jsonb; slot integer; part_position integer; used text[];
begin
 if jsonb_typeof(state->'familyProgress') is distinct from 'object' then return false; end if;
 if exists(select 1 from jsonb_object_keys(state->'familyProgress') k where not exists(
  select 1 from jsonb_array_elements(content->'families') f where f.value->>'id'=k)) then return false; end if;
 for family in select value from jsonb_array_elements(content->'families') loop
  snapshot:=state->'familyProgress'->(family->>'id'); used:=array[]::text[];
  if snapshot is null then if require_complete then return false; else continue; end if; end if;
  if jsonb_typeof(snapshot->'placements') is distinct from 'object'
    or jsonb_typeof(snapshot->'completedTargetIds') is distinct from 'array'
    or (select count(*) from jsonb_array_elements(snapshot->'completedTargetIds'))<>
       (select count(distinct value) from jsonb_array_elements_text(snapshot->'completedTargetIds'))
    or exists(select 1 from jsonb_array_elements_text(snapshot->'completedTargetIds') id where not exists(
      select 1 from jsonb_array_elements(family->'words') w where w.value->>'id'=id)) then return false; end if;
  if require_complete and jsonb_array_length(snapshot->'completedTargetIds')<>jsonb_array_length(family->'words') then return false; end if;
  for word in select value from jsonb_array_elements(family->'words') loop
   placements:=snapshot->'placements'->(word->>'id');
   if placements is null then
    if snapshot->'completedTargetIds' ? (word->>'id') then return false; else continue; end if;
   end if;
   if jsonb_typeof(placements) is distinct from 'array' or jsonb_array_length(placements)<>
      (select count(*) from jsonb_array_elements(word->'parts') p where not public.adle_latin_root_fixed_part_v2(word,p.value)) then return false; end if;
   slot:=0;
   for part in select value from jsonb_array_elements(word->'parts') where not public.adle_latin_root_fixed_part_v2(word,value) loop
    piece:=placements->>slot; slot:=slot+1;
    if piece is null then
     if snapshot->'completedTargetIds' ? (word->>'id') then return false; else continue; end if;
    end if;
    if piece=any(used) then return false; end if;
    used:=array_append(used,piece);
    select value into source_word from jsonb_array_elements(family->'words') where value->>'id'=split_part(piece,':',1);
    part_position:=split_part(piece,':',2)::integer;
    actual_part:=source_word->'parts'->part_position;
    if source_word is null or actual_part is null or part_position<0
      or piece is distinct from (source_word->>'id')||':'||part_position::text
      or public.adle_latin_root_fixed_part_v2(source_word,actual_part) then return false; end if;
    if snapshot->'completedTargetIds' ? (word->>'id') and (
      actual_part->>'role' is distinct from part->>'role'
      or coalesce(actual_part->>'sourceText',actual_part->>'text') is distinct from coalesce(part->>'sourceText',part->>'text')
      or actual_part->>'meaning' is distinct from part->>'meaning') then return false; end if;
   end loop;
  end loop;
 end loop;
 return true;
exception when others then return false;
end $$;


-- Preserve the old presentation projection for immutable pre-upgrade lessons.
do $migration$ declare original text; patched text; old_projection text; new_projection text;
begin
 select pg_get_functiondef('public.assert_adle_latin_root_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid)'::regprocedure) into original;
 old_projection:=$old$select jsonb_agg(jsonb_build_object('text',part.value->>'surfaceText','role',part.value->>'kind',
      'meaning',case when part.value->>'kind'='root' then source_family->>'meaning' else part.value->>'gloss' end) order by part.ordinality)
      into expected_parts from jsonb_array_elements(fact->'parts') with ordinality part;$old$;
 new_projection:=$new$if content_word ? 'familyRootPartId' then
      expected_parts:=public.adle_latin_root_presented_parts_v2(fact,source_family);
      if content_word->>'familyRootPartId' is distinct from fact->>'componentPartId'
        or content_word->>'wordSum' is distinct from fact->>'wordSum'
        or content_word->'transformations' is distinct from fact->'transformations'
        then raise exception 'LATIN_ROOT_MORPHOLOGY_FACTS_CHANGED'; end if;
    else
      $new$||old_projection||$new$
    end if;$new$;
 patched:=replace(original,old_projection,new_projection);
 if patched=original or position('LATIN_ROOT_MORPHOLOGY_FACTS_CHANGED' in patched)=0 then
  raise exception 'LATIN_ROOT_EXTENDED_FACT_BINDING_PATCH_NOT_FOUND'; end if;
 execute patched;
end $migration$;
revoke all on function public.adle_latin_root_fixed_part_v2(jsonb,jsonb),public.adle_latin_root_presented_parts_v2(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.adle_latin_root_fixed_part_v2(jsonb,jsonb),public.adle_latin_root_presented_parts_v2(jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
