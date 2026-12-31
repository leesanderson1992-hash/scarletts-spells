begin;
set local lock_timeout='5s';
-- Pin the target analysis as well as the source component.
do $$
declare body text;
begin
 select pg_get_functiondef('public.family_disposition_facts_v2(uuid,text,text,text,uuid)'::regprocedure) into body;
 body:=replace(body,' select * into morphology from teaching_dictionary_current_sense_morphology',
  ' select * into base_morph from teaching_dictionary_current_sense_morphology where canonical_word_id=target.canonical_base_word_id and sense_id=target.canonical_base_sense_id;
 select * into morphology from teaching_dictionary_current_sense_morphology');
 body:=replace(body,'if source is null or target_sense is null or morphology.id is null','if source is null or target_sense is null or base_morph.id is null or morphology.id is null');
 body:=replace(body,'''targetWordId'',target.canonical_base_word_id',
  '''targetMorphology'',jsonb_build_object(''id'',base_morph.id,''parts'',base_morph.morphology_parts,''joins'',base_morph.morphology_joins,''transformations'',base_morph.morphology_transformations,''wordSum'',base_morph.word_sum),''targetWordId'',target.canonical_base_word_id');
 execute body;
end $$;

create function public.preview_family_disposition_v2(p_family text,p_mappings jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare original record; item jsonb; mapped jsonb:='[]'; version integer;
begin
 if jsonb_typeof(p_mappings)<>'array' or jsonb_array_length(p_mappings) not between 1 and 100 then raise exception 'FAMILY_DISPOSITION_REVIEW_REQUIRED'; end if;
 select * into original from canonical_teaching_dictionary_lexical_base_families where family_key=p_family order by revision desc limit 1;
 if original.family_key is null then raise exception 'FAMILY_DISPOSITION_SOURCE_SCOPE_REQUIRED'; end if;
 for item in select m from jsonb_array_elements(p_mappings)m loop
  mapped:=mapped||jsonb_build_array(item||jsonb_build_object('facts',public.family_disposition_facts_v2((item->>'wordId')::uuid,item->>'senseId',item->>'componentPartId',item->>'targetFamilyKey',nullif(item->>'verbFormId','')::uuid)));
 end loop;
 select coalesce(max(v.version),0) into version from teaching_dictionary_family_disposition_versions v where v.family_key=p_family;
 return jsonb_build_object('fingerprint',md5(jsonb_build_object('family',to_jsonb(original),'mappings',mapped)::text),'version',version,'mappings',mapped);
end $$;
revoke all on function public.preview_family_disposition_v2(text,jsonb) from public,anon,authenticated;
grant execute on function public.preview_family_disposition_v2(text,jsonb) to service_role;

do $$
declare body text; marker text;
begin
 select pg_get_functiondef('public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text)'::regprocedure) into body;
 if position('p_reason text)' in body)=0 then raise exception 'FAMILY_DISPOSITION_REVIEW_PREIMAGE'; end if;
 body:=replace(body,'p_reason text)','p_reason text, p_expected_facts text)');
 body:=replace(body,'if item ? ''facts'' or item->>''targetFamilyKey''=p_family',
  'if exists(select 1 from jsonb_object_keys(item) k where k not in (''wordId'',''senseId'',''componentPartId'',''targetFamilyKey'',''verbFormId'')) or item->>''targetFamilyKey''=p_family');
 marker:=' insert into teaching_dictionary_lexical_family_retirements';
 if position(marker in body)=0 then raise exception 'FAMILY_DISPOSITION_REVIEW_PREIMAGE'; end if;
 body:=overlay(body placing ' if p_expected_facts is distinct from md5(jsonb_build_object(''family'',to_jsonb(original),''mappings'',mapped)::text) then raise exception ''FAMILY_DISPOSITION_PREVIEW_CHANGED''; end if;
'||marker from position(marker in body) for length(marker));
 execute 'drop function public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text)';
 execute body;
end $$;
revoke all on function public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text) to service_role;
notify pgrst,'reload schema';
commit;
