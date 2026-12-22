-- Extend the existing ending engine to a separately published Drop-e -ed lesson.
begin;
alter table public.teaching_dictionary_ed_lesson_choices drop constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check;
alter table public.teaching_dictionary_ed_lesson_choices add constraint teaching_dictionary_ed_lesson_choices_micro_skill_key_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND'));
alter table public.teaching_dictionary_staging_ing_meaning_choices drop constraint td_staging_ending_choice_skill_check;
alter table public.teaching_dictionary_staging_ing_meaning_choices add constraint td_staging_ending_choice_skill_check check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y'));
CREATE OR REPLACE FUNCTION public.adle_ing_word_valid_v1(w jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer; stresses text[]; pattern text:=w->>'doublingPattern'; rule text; base text:=w->>'base'; spelling text:=w->>'word'; expected text;
begin
  rule:=case w->>'microSkillKey' when 'D4_INF_PAST_TENSE_ED_DROP_E' then 'drop_e' when 'D4_INF_PAST_TENSE_ED_REGULAR' then 'regular' when 'D4_INF_ING_ENDINGS_REGULAR' then 'regular'
    when 'D4_INF_ING_ENDINGS_DROP_E' then 'drop_e'
    when 'D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT' then 'double_final_consonant'
    when 'D4_INF_ING_ENDINGS_IE_TO_Y' then 'ie_to_y' end;
  if rule is null or coalesce(base,'')!~'^[a-z]+$' or coalesce(spelling,'')!~'^[a-z]+$'
    or coalesce(w->>'canonicalWordId','')!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    or w->>'rowStatus' is distinct from 'active' or w->>'reviewStatus' is distinct from 'approved_for_first_exposure'
    or nullif(btrim(w->>'reviewerRef'),'') is null or nullif(btrim(w->>'approvalRef'),'') is null
    or nullif(btrim(w->>'meaning'),'') is null or nullif(btrim(w->>'dictationSentence'),'') is null
    or w->>'audioText' is distinct from w->>'dictationSentence'
    or jsonb_typeof(w->'sourceRefs') is distinct from 'array' or jsonb_array_length(w->'sourceRefs')<1
    or exists(select 1 from jsonb_array_elements(w->'sourceRefs') ref where jsonb_typeof(ref.value)<>'string' or nullif(btrim(ref.value#>>'{}'),'') is null)
    then return false; end if;
  if rule='drop_e' and (right(base,1)<>'e' or right(base,2)='ie' and w->>'microSkillKey'<>'D4_INF_PAST_TENSE_ED_DROP_E') then return false; end if;
  if rule='ie_to_y' and right(base,2)<>'ie' then return false; end if;
  if rule='double_final_consonant' then
    if base!~'[aeiou][b-df-hj-np-tv-z]$' or base~'[wxy]$'
      or coalesce(pattern,'') not in ('short_cvc','stressed_final_syllable','british_final_l') then return false; end if;
    if w ? 'facts' then
      n:=(w#>>'{facts,pronunciation,spokenSyllableCount}')::integer;
      stresses:=string_to_array(w#>>'{facts,pronunciation,stressPattern}','-');
      if n is null or n<2 or cardinality(stresses) is distinct from n or stresses[n] is distinct from 'unstressed' then return false; end if;
      if pattern='british_final_l' then
        if right(base,1)<>'l' or n<3 or stresses[n-1] is distinct from 'unstressed' then return false; end if;
      else
        if stresses[n-1] is distinct from 'primary'
          or (base~'[aeiou]{2}[b-df-hj-np-tv-z]$' and base!~'qu[aeiou][b-df-hj-np-tv-z]$')
          or (pattern='short_cvc' and n<>2) or (pattern='stressed_final_syllable' and n<3) then return false; end if;
      end if;
    else
      -- Keep the historical two-pattern contract for issued legacy snapshots.
      if pattern='british_final_l'
        or (pattern='short_cvc' and (char_length(base)>4 or char_length(regexp_replace(base,'[^aeiou]','','g'))<>1))
        or (pattern='stressed_final_syllable' and char_length(base)<=4) then return false; end if;
    end if;
  end if;
  expected:=case rule when 'drop_e' then left(base,-1)||case when w->>'microSkillKey'='D4_INF_PAST_TENSE_ED_DROP_E' then 'ed' else 'ing' end when 'ie_to_y' then left(base,-2)||'ying'
    when 'double_final_consonant' then base||right(base,1)||'ing' else base||case when w->>'microSkillKey'='D4_INF_PAST_TENSE_ED_REGULAR' then 'ed' else 'ing' end end;
  if w->>'microSkillKey' in ('D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_DROP_E') and (not (w ? 'facts') or not (w ? 'baseFacts') or jsonb_typeof(w->'completeBaseChoice') is distinct from 'object' or w#>>'{completeBaseChoice,senseId}' is distinct from w#>>'{baseFacts,senseId}' or coalesce(w#>>'{completeBaseChoice,canonicalWordId}','')!~'^[0-9a-fA-F-]{36}$' or coalesce(w->>'grammaticalFunction','') not in ('past_tense','past_participle','adjective')) then return false; end if;
  if spelling<>expected or (select count(*) from regexp_matches(lower(w->>'dictationSentence'),'\m'||spelling||'\M','g'))<>1 then return false; end if;
  return true;
exception when others then return false;
end $function$
;
CREATE OR REPLACE FUNCTION public.publish_adle_ing_package_v1(p_package jsonb, p_package_file_sha256 text, p_published_by text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$'
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'ing_endings_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'ing_endings_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills') not in (1,4) or (jsonb_array_length(m->'microSkills')=1 and m#>>'{microSkills,0,microSkillKey}' not in ('D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_DROP_E')) or (jsonb_array_length(m->'microSkills')=4 and exists(select 1 from jsonb_array_elements(m->'microSkills') x where x->>'microSkillKey' in ('D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_PAST_TENSE_ED_DROP_E')))
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>jsonb_array_length(m->'microSkills')
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3*jsonb_array_length(m->'microSkills')
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3*jsonb_array_length(m->'microSkills')
    then raise exception 'ing package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('ing_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ing dependency invalid'; end if;
    if a->>'authorityType'='ing_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ing approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_ing_word_valid_v1(w) or w->>'microSkillKey'<>a#>>'{semanticProjection,microSkillKey}'
          or not exists(select 1 from public.canonical_teaching_dictionary_words where id=(w->>'canonicalWordId')::uuid and display_word=w->>'word' and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure')
          then raise exception 'ing word not approved in canonical dictionary'; end if;
        if w ? 'meaningVariants' then
          if w->>'microSkillKey'<>'D4_INF_ING_ENDINGS_IE_TO_Y'
            or jsonb_typeof(w->'meaningVariants') is distinct from 'array'
            or nullif(w->>'senseId','') is null
            or exists(select 1 from jsonb_array_elements(w->'meaningVariants') v
              where not public.adle_ing_word_valid_v1(v.value)
                or v.value ? 'meaningVariants'
                or v.value->>'canonicalWordId' is distinct from w->>'canonicalWordId'
                or v.value->>'word' is distinct from w->>'word'
                or v.value->>'microSkillKey' is distinct from w->>'microSkillKey'
                or nullif(v.value->>'senseId','') is null)
            or (select count(distinct v.value->>'senseId') from jsonb_array_elements(jsonb_build_array(w) || (w->'meaningVariants')) v)
              <> 1 + jsonb_array_length(w->'meaningVariants')
            then raise exception 'ing meaning variants invalid'; end if;
        end if;
      end loop;
    end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ing immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  for a in select value from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='ing_word_members' loop
    select value->'semanticProjection' into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure' and value#>>'{semanticProjection,microSkillKey}'=a#>>'{semanticProjection,microSkillKey}';
    if d->>'capability'<>'single_ing_word_audio' or d->'words' is distinct from
      (select jsonb_agg(jsonb_build_object('canonicalWordId',w.value->>'canonicalWordId','word',w.value->>'word','sentence',w.value->>'dictationSentence','audioText',w.value->>'audioText') order by member.ordinality,w.ordinality)
       from jsonb_array_elements(a#>'{semanticProjection,words}') with ordinality member,
         lateral jsonb_array_elements(jsonb_build_array(member.value) || coalesce(member.value->'meaningVariants','[]'::jsonb)) with ordinality w) then raise exception 'ing audio closure mismatch'; end if;
  end loop;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'ing_endings_word_lab','v1','ing_endings_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ing immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' not in ('D4_INF_PAST_TENSE_ED_DROP_E','D4_INF_PAST_TENSE_ED_REGULAR','D4_INF_ING_ENDINGS_REGULAR','D4_INF_ING_ENDINGS_DROP_E','D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT','D4_INF_ING_ENDINGS_IE_TO_Y')
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['ing_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ing exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end $function$
;
commit;
