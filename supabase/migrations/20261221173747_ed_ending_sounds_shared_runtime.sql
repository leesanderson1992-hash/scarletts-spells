-- Additive shared -ed route. This file publishes no words and activates no lesson.
begin;

-- Append-only lesson decisions; shared facts remain in the Dictionary.
create table public.teaching_dictionary_ed_lesson_choices (
 id uuid primary key default gen_random_uuid(),
 environment_key text not null check(environment_key in ('local','staging','production')),
 canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
 micro_skill_key text not null check(micro_skill_key in ('D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND')),
 sense_id text not null, sense_fingerprint text not null check(sense_fingerprint ~ '^[0-9a-f]{64}$'),
 base_word_id uuid references public.canonical_teaching_dictionary_words(id),base_sense_id text,
 grammatical_function text not null check(grammatical_function in ('past_tense','past_participle','adjective')),
 reviewed_by uuid not null,reviewed_at timestamptz not null default clock_timestamp(),
 source_fingerprint text not null unique check(source_fingerprint ~ '^[0-9a-f]{64}$'),
 check((base_word_id is null)=(base_sense_id is null))
);
alter table public.teaching_dictionary_ed_lesson_choices enable row level security;
revoke all on public.teaching_dictionary_ed_lesson_choices from public,anon,authenticated;
grant select,insert on public.teaching_dictionary_ed_lesson_choices to service_role;
create index teaching_dictionary_ed_lesson_choices_lookup on public.teaching_dictionary_ed_lesson_choices(environment_key,micro_skill_key,canonical_word_id,sense_id,reviewed_at desc);
create table public.adle_ed_balloon_results(
 daily_assignment_id uuid primary key references public.daily_assignments(id),
 child_id uuid not null references public.children(id),
 score integer not null check(score between 0 and 180),
 recorded_at timestamptz not null default clock_timestamp()
);
alter table public.adle_ed_balloon_results enable row level security;
revoke all on public.adle_ed_balloon_results from public,anon,authenticated;
grant select,insert on public.adle_ed_balloon_results to service_role;
create index adle_ed_balloon_results_child on public.adle_ed_balloon_results(child_id,score desc);
do $$ declare t text; c text; definition text; begin
 foreach t in array array['adle_curriculum_dependency_authorities','adle_curriculum_release_dependencies'] loop
  c:=t||'_type_check';select pg_get_constraintdef(oid) into strict definition from pg_constraint where conrelid=('public.'||t)::regclass and conname=c;
  if position('ed_sound_word_members' in definition)=0 then
   if position('ing_word_members' in definition)=0 then raise exception 'ed dependency constraint witness changed';end if;
   execute format('alter table public.%I drop constraint %I',t,c);
   execute format('alter table public.%I add constraint %I %s',t,c,replace(definition,'''ing_word_members''','''ing_word_members'',''ed_sound_word_members'''));
  end if;
 end loop;
end; $$;
create or replace function public.adle_ed_sound_word_valid_v1(w jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare sound text; ipa text; expected text; token text;
begin
 ipa:=replace(replace(w->>'pronunciationIpa','/',''),'.','');sound:=w->>'sound';
 expected:=case when ipa~'(^|[^aeɔ])ɪd$' then 'id' when right(ipa,1)='t' then 't' when right(ipa,1)='d' then 'd' end;
 if expected is null or sound is distinct from expected or w->>'microSkillKey' is distinct from (case sound when 't' then 'D4_INF_PAST_TENSE_ED_T_SOUND' when 'd' then 'D4_INF_PAST_TENSE_ED_D_SOUND' when 'id' then 'D4_INF_PAST_TENSE_ED_ID_SOUND' end)
  or coalesce(w->>'canonicalWordId','')!~'^[0-9a-f-]{36}$' or nullif(w->>'senseId','') is null or nullif(w->>'approvalRef','') is null
  or w#>>'{facts,senseId}' is distinct from w->>'senseId' or w#>>'{facts,meaning}' is distinct from w->>'meaning'
  or w#>>'{facts,pronunciation,id}' is distinct from w->>'pronunciationId' or w#>>'{facts,pronunciation,ipa}' is distinct from w->>'pronunciationIpa'
  or w#>>'{facts,dictationSentence}' is distinct from w->>'dictationSentence' or w#>>'{facts,dictationTargetTokenIndex}' is distinct from w->>'dictationTargetTokenIndex'
  or coalesce(w->>'word','')!~'^[a-z]+ed$' or w->>'stem' is distinct from left(w->>'word',-2)
  or w->>'grammaticalFunction' not in ('past_tense','past_participle','adjective')
  or jsonb_typeof(w#>'{facts,parts}') is distinct from 'array' or jsonb_array_length(w#>'{facts,parts}')<2
  or w#>>'{facts,parts,-1,kind}' is distinct from 'suffix' or w#>>'{facts,parts,-1,sourceText}' is distinct from 'ed'
  or nullif(w#>>'{baseFacts,meaning}','') is null or (w->>'spokenSyllableCount')::integer<1 then return false;end if;
 token:=(regexp_split_to_array(lower(w->>'dictationSentence'),'\s+'))[(w->>'dictationTargetTokenIndex')::integer+1];
 return regexp_replace(token,'^[^a-z]+|[^a-z]+$','','g')=w->>'word';
exception when others then return false;
end; $$;
create or replace function public.adle_ed_sounds_snapshot_valid_v3(p jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=p#>'{payload,resolvedLesson}'; n integer; a jsonb;
begin
 if jsonb_typeof(l) is distinct from 'object' or jsonb_typeof(l->'words') is distinct from 'array' or jsonb_typeof(l->'targets') is distinct from 'array' then return false;end if;
 n:=jsonb_array_length(l->'targets');
 if p->>'snapshotSchemaVersion' is distinct from '3' or p#>>'{route,routeId}' is distinct from 'ed_ending_sounds_word_lab' or p#>>'{route,routeVersion}' is distinct from 'v1'
  or p#>>'{payload,kind}' is distinct from 'ed_ending_sounds_lesson_v1' or p#>>'{runtime,adapterKey}' is distinct from 'ed_ending_sounds_v1'
  or p#>>'{runtime,rendererKey}' is distinct from 'ed_ending_sounds_guided' or l->>'authority' is distinct from 'reviewed_content'
  or l->>'routeId' is distinct from 'ed_ending_sounds_word_lab' or l->>'clusterKey' is distinct from 'D4_INF_ED_ENDING_SOUNDS'
  or p#>>'{taxonomy,microSkillKey}' is distinct from l->>'microSkillKey' or n not between 1 and 4
  or jsonb_array_length(l->'words')<>4 or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(l->'words'))<>4
  or (select count(distinct value->>'learningItemId') from jsonb_array_elements(l->'targets'))<>n
  or exists(select 1 from jsonb_array_elements(l->'words') w where not public.adle_ed_sound_word_valid_v1(w.value))
  or exists(select 1 from jsonb_array_elements(l->'targets') t where not exists(select 1 from jsonb_array_elements(l->'words') w where w.value->>'canonicalWordId'=t.value->>'canonicalWordId' and w.value->>'senseId'=t.value->>'senseId' and w.value->>'microSkillKey'=t.value->>'microSkillKey' and w.value->>'learningItemId'=t.value->>'learningItemId'))
  or public.adle_ing_snapshot_json_sha256_v1(p#-'{provenance,sourceFingerprint}') is distinct from p#>>'{provenance,sourceFingerprint}' then return false;end if;
 for a in select value from jsonb_array_elements(p->'activities') loop
  if concat(a#>>'{canonical,concept}','.',a#>>'{canonical,mode}','@',a#>>'{canonical,contractVersion}') not in ('INTRODUCTION.teaching_page@1','CLEAVER.ed_transform_target@1','BALLOON_POP.ending_sound@1','WORD_ASSEMBLY.ed_spelling_choice@1','COVER_CHECK.whole_word@1','DICTATION.whole_sentence@1','LESSON_REFLECTION.standard_lesson_reflection@1') then return false;end if;
 end loop;
 return (select count(*)=(p#>>'{assignment,itemCount}')::integer and count(*)=count(distinct b.value->>'sourceEntityId') from jsonb_array_elements(p->'activities') a,jsonb_array_elements(a.value->'itemBindings') b);
exception when others then return false;
end; $$;
do $$ declare definition text; witness text:='when ''ing_endings_word_lab'' then public.adle_ing_snapshot_valid_v3(p_snapshot)'; begin
 select pg_get_functiondef('public.adle_lesson_snapshot_is_structurally_valid(jsonb)'::regprocedure) into definition;
 if position('ed_ending_sounds_word_lab' in definition)=0 then
  if position(witness in definition)=0 then raise exception 'ed snapshot dispatch witness changed';end if;
  execute replace(definition,witness,witness||E'\n  when ''ed_ending_sounds_word_lab'' then public.adle_ed_sounds_snapshot_valid_v3(p_snapshot)');
 end if;
end; $$;
create or replace function public.adle_ed_dictionary_facts_current_v1(p_word_id uuid,p_word text,p_facts jsonb)
returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
 select exists(
 select 1 from public.canonical_teaching_dictionary_words w
 join public.teaching_dictionary_reviewed_sense_sets ss on ss.canonical_word_id=w.id
 join public.teaching_dictionary_current_sense_morphology sm on sm.canonical_word_id=w.id and sm.sense_id=p_facts->>'senseId',
 lateral jsonb_array_elements(ss.sense_set->'senses') s,
 lateral jsonb_array_elements(ss.sense_set->'pronunciations') p
 where w.id=p_word_id and lower(w.display_word)=lower(p_word) and w.row_status='active' and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB'
 and w.age_band is not null and w.frequency_band is not null and w.complexity_band is not null
 and s.value->>'id'=p_facts->>'senseId' and s.value->>'definition'=p_facts->>'meaning'
 and s.value->>'pronunciationId'=p.value->>'id' and p.value=p_facts->'pronunciation'
 and s.value->>'dictationSentence'=p_facts->>'dictationSentence' and s.value->>'dictationTargetTokenIndex'=p_facts->>'dictationTargetTokenIndex'
 and sm.morphology_parts=p_facts->'parts' and sm.morphology_joins=p_facts->'joins' and sm.morphology_transformations=p_facts->'transformations' and sm.word_sum=p_facts->>'wordSum'
 and (select m.written_syllable_breakdown from public.canonical_teaching_dictionary_word_metadata m where m.canonical_word_id=w.id and m.row_status='active' and m.review_status='approved_for_first_exposure' order by m.created_at desc,m.id desc limit 1)=p_facts->>'spokenDivisions'
 );
$$;
revoke all on function public.adle_ed_dictionary_facts_current_v1(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.adle_ed_dictionary_facts_current_v1(uuid,text,jsonb) to service_role;

create or replace function public.publish_adle_ed_sounds_package_v1(p_package jsonb,p_package_file_sha256 text,p_published_by text)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$'
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'ed_ending_sounds_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'ed_ending_sounds_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>3
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>3
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>9
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>9
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('ed_sound_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='ed_sound_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<4
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_ed_sound_word_valid_v1(w) or w->>'microSkillKey'<>a#>>'{semanticProjection,microSkillKey}'
          or not exists(select 1 from public.canonical_teaching_dictionary_words where id=(w->>'canonicalWordId')::uuid and display_word=w->>'word' and dialect_code='en-GB' and row_status='active' and review_status='approved_for_first_exposure')
          then raise exception 'ed word not approved in canonical dictionary'; end if;
        for d in select w union all select value from jsonb_array_elements(coalesce(w->'meaningVariants','[]')) loop
          if not public.adle_ed_dictionary_facts_current_v1((d->>'canonicalWordId')::uuid,d->>'word',d->'facts')
            or not public.adle_ed_dictionary_facts_current_v1((d->>'baseCanonicalWordId')::uuid,d->>'base',d->'baseFacts')
            or not exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key='staging' and b.canonical_word_id=(d->>'canonicalWordId')::uuid and b.micro_skill_key=d->>'microSkillKey' and b.sense_id=d->>'senseId')
            or not exists(select 1 from (select * from public.teaching_dictionary_ed_lesson_choices c where c.environment_key='staging' and c.canonical_word_id=(d->>'canonicalWordId')::uuid and c.micro_skill_key=d->>'microSkillKey' and c.sense_id=d->>'senseId' order by c.reviewed_at desc limit 1) c where c.grammatical_function=d->>'grammaticalFunction' and (c.base_word_id is null or (c.base_word_id=(d->>'baseCanonicalWordId')::uuid and c.base_sense_id=d#>>'{baseFacts,senseId}')))
            then raise exception 'ed reviewed word, base, binding or lesson choice changed';end if;
          if not public.adle_ed_sound_word_valid_v1(d) or not exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,
            lateral jsonb_array_elements(ss.sense_set->'senses') selected,
            lateral jsonb_array_elements(ss.sense_set->'pronunciations') pronunciation
            where ss.canonical_word_id=(d->>'canonicalWordId')::uuid and selected.value->>'id'=d->>'senseId'
              and selected.value->>'definition'=d->>'meaning' and selected.value->>'pronunciationId'=pronunciation.value->>'id'
              and pronunciation.value=d#>'{facts,pronunciation}' and selected.value->>'dictationSentence'=d->>'dictationSentence'
              and selected.value->>'dictationTargetTokenIndex'=d->>'dictationTargetTokenIndex')
            or not exists(select 1 from public.teaching_dictionary_current_sense_morphology sm where sm.canonical_word_id=(d->>'canonicalWordId')::uuid
              and sm.sense_id=d->>'senseId' and sm.morphology_parts=d#>'{facts,parts}' and sm.morphology_joins=d#>'{facts,joins}') then raise exception 'ed selected canonical facts changed';end if;
        end loop;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' then
      if jsonb_array_length(a#>'{semanticProjection,contrasts}')<>4 or (select array_agg(value->>'word' order by value->>'word') from jsonb_array_elements(a#>'{semanticProjection,contrasts}')) is distinct from array['band','guest','mist','solid'] then raise exception 'ed complete contrast set required';end if;
      for d in select value from jsonb_array_elements(a#>'{semanticProjection,contrasts}') loop
        if not public.adle_ed_dictionary_facts_current_v1((d->>'canonicalWordId')::uuid,d->>'word',d->'facts') then raise exception 'ed contrast canonical facts changed';end if;
      end loop;
    end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  for a in select value from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure' loop
    if a#>>'{semanticProjection,capability}' is distinct from 'ed_selected_sense_word_and_sentence_audio' then raise exception 'ed audio closure missing';end if;
    for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
      if not exists(select 1 from jsonb_array_elements(p_package->'authorities') member,
        lateral jsonb_array_elements(member.value#>'{semanticProjection,words}') mw
        where member.value->>'authorityType'='ed_sound_word_members' and mw.value->>'canonicalWordId'=w->>'canonicalWordId'
          and (mw.value->>'senseId'=w->>'senseId' or exists(select 1 from jsonb_array_elements(coalesce(mw.value->'meaningVariants','[]')) v where v.value->>'senseId'=w->>'senseId')))
        then raise exception 'ed audio closure has an unknown selected meaning';end if;
    end loop;
  end loop;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'ed_ending_sounds_word_lab','v1','ed_ending_sounds_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' not in ('D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND')
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['ed_sound_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $$;

-- Snapshot fingerprints use an explicit bytewise key order. Release authority
-- fingerprints retain the established database canonicalizer.

create or replace function public.assert_adle_ed_sounds_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
  if not public.adle_ed_sounds_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'ed_ending_sounds_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
  if r.route_id<>'ed_ending_sounds_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='ed_sound_word_members';
  if members is null or jsonb_array_length(members)<>jsonb_array_length(p_snapshot#>'{payload,resolvedLesson,balloonPool}')
    or not members @> p_snapshot#>'{payload,resolvedLesson,balloonPool}' or not members <@ p_snapshot#>'{payload,resolvedLesson,balloonPool}' then raise exception 'ed practice pool outside release';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key=t->>'microSkillKey' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,edSoundsActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $$;

create or replace function public.append_adle_ed_sounds_stage_r6(p_daily_assignment_id uuid,p_snapshot jsonb,p_items jsonb,p_intakes jsonb,p_lesson_route_metadata jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;
begin
  select * into strict h from public.daily_assignments where id=p_daily_assignment_id for update;
  if p_intakes<>'[]'::jsonb then raise exception 'ed companion practice cannot create needs'; end if;
  if h.compiled_lesson_snapshot is null then perform public.assert_adle_ed_sounds_assignment_v1(p_snapshot,p_lesson_route_metadata,p_items,h.child_id,h.parent_user_id); end if;
  return public.append_adle_specialist_stage_r6(p_daily_assignment_id,p_snapshot,p_items,p_intakes,p_lesson_route_metadata);
end; $$;

create or replace function public.persist_adle_ed_sounds_daily_plan_v3(p_parent_user_id uuid,p_child_id uuid,p_plan_date date,p_header jsonb,p_items jsonb,p_intakes jsonb,p_snapshot jsonb)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare id uuid; previous jsonb; i jsonb;
begin
  if p_intakes<>'[]'::jsonb or p_header->>'childId'<>p_child_id::text or p_header->>'parentUserId'<>p_parent_user_id::text or p_header->>'assignmentDate'<>p_plan_date::text
    or not exists(select 1 from public.children where children.id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false)) then raise exception 'ed ownership invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':'||p_plan_date::text||':ADLE Daily Plan',0));
  select daily_assignments.id,compiled_lesson_snapshot into id,previous from public.daily_assignments where child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date and title='ADLE Daily Plan';
  if id is not null then if previous#>>'{provenance,sourceFingerprint}' is distinct from p_snapshot#>>'{provenance,sourceFingerprint}' then raise exception 'ed idempotency conflict'; end if; return id; end if;
  perform public.assert_adle_ed_sounds_assignment_v1(p_snapshot,p_header->'lessonRouteMetadata',p_items,p_child_id,p_parent_user_id);
  insert into public.daily_assignments(child_id,parent_user_id,assignment_date,title,status,target_words,review_words,assignment_generation_source,lesson_route_metadata,compiled_lesson_snapshot)
  values(p_child_id,p_parent_user_id,p_plan_date,'ADLE Daily Plan','pending',array(select jsonb_array_elements_text(p_header->'targetWords')),array[]::text[],'adle_composer_v1',p_header->'lessonRouteMetadata',p_snapshot) returning daily_assignments.id into id;
  for i in select value from jsonb_array_elements(p_items) loop
    insert into public.assignment_items(daily_assignment_id,child_id,parent_user_id,domain_module,item_type,source_type,source_entity_id,template_key,target_word,position,status,prompt_data,metadata)
    values(id,p_child_id,p_parent_user_id,'spelling',i->>'itemType','adle_composer',i->>'sourceEntityId',i->>'templateKey',i->>'targetWord',(i->>'position')::integer,'ready',i->'promptData',i->'metadata');
  end loop;
  return id;
end; $$;

create or replace function public.guard_ed_sounds_checkpoint_v1() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb; k text; v jsonb;
begin
  select compiled_lesson_snapshot into s from public.daily_assignments where id=new.daily_assignment_id;
  if s#>>'{route,routeId}' is distinct from 'ed_ending_sounds_word_lab' then return new; end if;
  if new.adapter_key is distinct from 'ed_ending_sounds_v1' or new.checkpoint_schema_version is distinct from 'ed_sounds_progress_v1'
    or new.checkpoint_payload#>>'{state,assignmentKey}' is distinct from s#>>'{payload,resolvedLesson,assignmentKey}' then raise exception 'ed checkpoint invalid'; end if;
  if tg_op='INSERT' and new.checkpoint_payload#>'{state,finished}' is distinct from 'false'::jsonb then raise exception 'ed checkpoint invalid'; end if;
  if tg_op='UPDATE' then
    if new.checkpoint_payload#>'{state,finished}'='true'::jsonb
      and (old.checkpoint_payload#>'{state,finished}' is distinct from 'false'::jsonb
        or new.checkpoint_payload is distinct from jsonb_set(old.checkpoint_payload,'{state,finished}','true'::jsonb)
        or new.completed_at is null) then raise exception 'ed checkpoint completion invalid'; end if;
    if old.checkpoint_payload#>'{state,finished}'='true'::jsonb and old.checkpoint_payload is distinct from new.checkpoint_payload then raise exception 'ed completed progress locked'; end if;
    for k,v in select * from jsonb_each(old.checkpoint_payload#>'{state,rocketFirstChoices}') loop
      if new.checkpoint_payload#>'{state,rocketFirstChoices}'->k is distinct from v then raise exception 'ed first choice locked';end if;
    end loop;
    if not (new.checkpoint_payload#>'{state,balloonRounds}') @> (old.checkpoint_payload#>'{state,balloonRounds}') then raise exception 'ed completed balloon rounds locked';end if;
    for k,v in select * from jsonb_each(old.checkpoint_payload#>'{state,coverAttempts}') loop
      if new.checkpoint_payload#>'{state,coverAttempts}'->k is distinct from v then raise exception 'ed cover answer locked'; end if;
    end loop;
    for v in select value from jsonb_array_elements(old.checkpoint_payload#>'{state,dictationChecked}') loop
      k:=v#>>'{}';
      if not (new.checkpoint_payload#>'{state,dictationChecked}') ? k
        or new.checkpoint_payload#>'{state,dictationValues}'->k is distinct from old.checkpoint_payload#>'{state,dictationValues}'->k then raise exception 'ed dictation answer locked'; end if;
    end loop;
  end if;
  return new;
end; $$;
create trigger ed_sounds_checkpoint_answer_lock before insert or update on public.adle_specialist_stage_checkpoints for each row execute function public.guard_ed_sounds_checkpoint_v1();


revoke all on function public.publish_adle_ed_sounds_package_v1(jsonb,text,text),public.assert_adle_ed_sounds_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid),public.append_adle_ed_sounds_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb),public.persist_adle_ed_sounds_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.publish_adle_ed_sounds_package_v1(jsonb,text,text),public.assert_adle_ed_sounds_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid),public.append_adle_ed_sounds_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb),public.persist_adle_ed_sounds_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) to service_role;

create or replace function public.complete_adle_ed_sounds_finish_day_v1(
 p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_source_ref text,
 p_assignment_item_ids uuid[],p_attempts jsonb,p_partitions jsonb,p_reflection jsonb,p_expected_completed_on date
) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; lesson jsonb; state jsonb; part jsonb; completion jsonb; target jsonb; word jsonb; row jsonb;
 skill text; skill_source text; word_id uuid; bundle_id uuid; schedule_id uuid; committed_at timestamptz:=timezone('utc',now());n integer; expected integer;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and parent_user_id=p_parent_user_id and child_id=p_child_id and assignment_date=p_plan_date for update;
 if not public.adle_ed_sounds_snapshot_valid_v3(h.compiled_lesson_snapshot) then raise exception 'ed Finish snapshot invalid';end if;
 lesson:=h.compiled_lesson_snapshot#>'{payload,resolvedLesson}';n:=(h.compiled_lesson_snapshot#>>'{assignment,itemCount}')::integer;
 select checkpoint_payload->'state' into strict state from public.adle_specialist_stage_checkpoints where daily_assignment_id=p_assignment_id for update;
 if p_source_ref is distinct from 'lesson:'||p_child_id||':'||p_plan_date||':ed_ending_sounds'
  or state->>'stageId' is distinct from 'reflection' or char_length(btrim(coalesce(state->>'reflection',''))) not between 1 and 2000
  or state->>'reflection' is distinct from p_reflection->>'reflectionText' or p_reflection->>'promptText' is distinct from lesson->>'reflectionPrompt'
  or jsonb_array_length(state->'balloonRounds')<>3 or (select count(*) from jsonb_each(state->'coverAttempts'))<>4
  or jsonb_array_length(state->'dictationChecked')<>4 or (select count(*) from jsonb_each(state->'dictationValues'))<>4
  or array_length(p_assignment_item_ids,1)<>n or (select count(distinct id) from unnest(p_assignment_item_ids) id)<>n
  or (select count(*) from public.assignment_items where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids))<>n
  or jsonb_array_length(p_attempts)<>n-1 or (select count(distinct value->>'assignmentItemId') from jsonb_array_elements(p_attempts))<>n-1
  or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(p_partitions))<>jsonb_array_length(p_partitions)
  or jsonb_array_length(p_partitions)<>(select count(distinct value->>'microSkillKey') from jsonb_array_elements(lesson->'targets')) then raise exception 'ed Finish incomplete';end if;
 if h.status='completed' then return jsonb_build_object('status','already_completed');end if;
 if p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 if not public.adle_release_activation_allows_child_v2((h.lesson_route_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid,p_child_id)
  or not public.adle_route_activation_revision_is_current_v2((h.lesson_route_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid,(h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid,h.lesson_route_metadata#>>'{curriculumRelease,releaseManifestSha256}',h.lesson_route_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed Finish activation changed';end if;
 for word in select value from jsonb_array_elements(lesson->'words') loop
  if nullif(btrim(state->'coverAttempts'->>(word->>'canonicalWordId')),'') is null or nullif(btrim(state->'dictationValues'->>(word->>'canonicalWordId')),'') is null
   or state#>>array['cleaverProgress',word->>'canonicalWordId','selectedOptionId'] is distinct from word->>'grammaticalFunction'
   or state#>array['cleaverProgress',word->>'canonicalWordId','revealed'] is distinct from 'true'::jsonb
   or state#>array['cleaverProgress',word->>'canonicalWordId','questionShown'] is distinct from 'true'::jsonb
   then raise exception 'ed word tasks incomplete';end if;
 end loop;
 for row in select value from jsonb_array_elements(h.compiled_lesson_snapshot->'activities') where value#>>'{canonical,mode}'='ed_spelling_choice' loop
  if state->'rocketChoices'->>(row#>>'{payload,question,id}') is distinct from row#>>'{payload,question,answer}' then raise exception 'ed rocket incomplete';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p_attempts) e left join public.assignment_items i on i.id=(e.value->>'assignmentItemId')::uuid
  where i.id is null or i.daily_assignment_id<>p_assignment_id or e.value->>'childId' is distinct from p_child_id::text
   or e.value->>'parentUserId' is distinct from p_parent_user_id::text or e.value->>'dailyAssignmentId' is distinct from p_assignment_id::text
   or e.value->>'canonicalWordId' is distinct from i.metadata->>'canonicalWordId' or e.value->>'microSkillKey' is distinct from i.metadata->>'microSkillKey'
   or e.value->>'sourceRef' not like p_source_ref||'%'
   or (e.value->>'attemptKind'='lesson_production' and e.value->>'attemptText' is distinct from state->'coverAttempts'->>(i.metadata->>'canonicalWordId'))
   or (e.value->>'attemptKind'='lesson_dictation' and e.value->>'attemptText' is distinct from state->'dictationValues'->>(i.metadata->>'canonicalWordId'))) then raise exception 'ed attempt lineage mismatch';end if;
 for target in select value from jsonb_array_elements(lesson->'targets') loop
  perform 1 from public.adle_learning_items where id=(target->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(target->>'canonicalWordId')::uuid and micro_skill_key=target->>'microSkillKey' and row_status='active' and item_status in ('pending','pending_reteach','in_lesson') for update;
  if not found then raise exception 'ed target lineage changed';end if;
 end loop;
 for part in select value from jsonb_array_elements(p_partitions) loop
  skill:=part->>'microSkillKey';skill_source:=p_source_ref||':'||skill;completion:=part->'completion';
  select count(*) into expected from jsonb_array_elements(lesson->'targets') t where t.value->>'microSkillKey'=skill;
  if expected=0 or part->>'sourceRef' is distinct from skill_source or jsonb_array_length(completion->'taughtEvents')<>expected
   or exists(select 1 from jsonb_array_elements(completion->'taughtEvents') e where e.value->>'sourceRef' is distinct from skill_source or not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and t.value->>'microSkillKey'=skill))
   or exists(select 1 from jsonb_array_elements(completion->'itemTransitions') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'learningItemId'=e.value->>'learningItemId' and t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and t.value->>'microSkillKey'=skill))
   or exists(select 1 from jsonb_array_elements(completion->'scheduleWords') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and t.value->>'microSkillKey'=skill)) then raise exception 'ed partition target mismatch';end if;
  if completion->'bundle'<>'null'::jsonb then
   bundle_id:=(completion#>>'{bundle,bundleId}')::uuid;
   insert into public.adle_review_bundles(id,child_id,source_ref,interval_index,next_due_on,schedule_policy_version,bundle_status,row_status)
    values(bundle_id,p_child_id,skill_source,(completion#>>'{bundle,intervalIndex}')::integer,(completion#>>'{bundle,nextDueOn}')::date,completion#>>'{bundle,schedulePolicyVersion}',completion#>>'{bundle,bundleStatus}','active');
  else bundle_id:=null;end if;
  for row in select value from jsonb_array_elements(completion->'scheduleWords') loop
   word_id:=(row->>'canonicalWordId')::uuid;
   if exists(select 1 from public.adle_review_schedule_words where child_id=p_child_id and canonical_word_id=word_id and row_status='active') then raise exception 'ed schedule changed; refresh and retry';end if;
   insert into public.adle_review_schedule_words(child_id,canonical_word_id,bundle_id,membership_status,catch_up_stage,next_retest_due_on,failed_review_on,pre_retirement_check_due_on,last_28_day_review_on,reteach_cycle_count,taught_on,row_status)
    values(p_child_id,word_id,bundle_id,row->>'membershipStatus',(row->>'catchUpStage')::integer,nullif(row->>'nextRetestDueOn','')::date,nullif(row->>'failedReviewOn','')::date,nullif(row->>'preRetirementCheckDueOn','')::date,nullif(row->>'last28DayReviewOn','')::date,(row->>'reteachCycleCount')::integer,(row->>'taughtOn')::date,'active') returning id into schedule_id;
   insert into public.adle_review_schedule_word_routes(schedule_word_id,learning_item_id,micro_skill_key,attached_on,attachment_ordinal,row_status)
    select schedule_id,item.id,item.micro_skill_key,(row->>'taughtOn')::date,1,'active' from public.adle_learning_items item join public.assignment_items ai on ai.daily_assignment_id=p_assignment_id and ai.metadata->>'sectionKey'='lesson_production' and ai.metadata->>'adleLearningItemRef'=item.id::text
     where item.child_id=p_child_id and item.canonical_word_id=word_id and item.micro_skill_key=skill and item.row_status='active';
   if not found then raise exception 'ed schedule lost learner lineage';end if;
  end loop;
  insert into public.adle_taught_word_history(child_id,canonical_word_id,event_kind,occurred_on,source_ref,row_status,attempt_text)
   select p_child_id,(value->>'canonicalWordId')::uuid,value->>'eventKind',(value->>'occurredOn')::date,skill_source,'active',value->>'attemptText' from jsonb_array_elements(completion->'taughtEvents') on conflict do nothing;
  for row in select value from jsonb_array_elements(completion->'itemTransitions') loop
   update public.adle_learning_items set item_status=row->>'itemStatus',reteach_priority=(row->>'reteachPriority')::boolean,ejected_on=nullif(row->>'ejectedOn','')::date,row_status=row->>'rowStatus',updated_at=committed_at
    where id=(row->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(row->>'canonicalWordId')::uuid and micro_skill_key=skill;
   if not found then raise exception 'ed learning-item identity changed';end if;
  end loop;
 end loop;
 insert into public.adle_assignment_attempt_events(child_id,parent_user_id,daily_assignment_id,assignment_item_id,canonical_word_id,micro_skill_key,section_key,template_key,target_word,attempt_text,is_correct,attempt_kind,evidence_class,source_ref)
  select (value->>'childId')::uuid,(value->>'parentUserId')::uuid,(value->>'dailyAssignmentId')::uuid,(value->>'assignmentItemId')::uuid,nullif(value->>'canonicalWordId','')::uuid,nullif(value->>'microSkillKey',''),value->>'sectionKey',nullif(value->>'templateKey',''),nullif(value->>'targetWord',''),value->>'attemptText',nullif(value->>'isCorrect','')::boolean,value->>'attemptKind',value->>'evidenceClass',value->>'sourceRef' from jsonb_array_elements(p_attempts) on conflict(assignment_item_id,attempt_kind,source_ref) do nothing;
 insert into public.adle_assignment_attempt_event_routes(attempt_event_id,learning_item_id,micro_skill_key)
  select event.id,(item.metadata->>'adleLearningItemRef')::uuid,item.metadata->>'microSkillKey' from public.adle_assignment_attempt_events event join public.assignment_items item on item.id=event.assignment_item_id
   where event.daily_assignment_id=p_assignment_id and item.daily_assignment_id=p_assignment_id and nullif(item.metadata->>'adleLearningItemRef','') is not null and event.attempt_kind in ('lesson_production','lesson_dictation') on conflict(attempt_event_id,learning_item_id) do nothing;
 insert into public.adle_child_learning_reflections(child_id,parent_user_id,daily_assignment_id,micro_skill_key,content_version,prompt_key,prompt_text,reflection_text,updated_at)
  values(p_child_id,p_parent_user_id,p_assignment_id,lesson->>'microSkillKey','ed_ending_sounds_word_lab:v1','ed:shared:reflection:v1',lesson->>'reflectionPrompt',btrim(state->>'reflection'),committed_at) on conflict(daily_assignment_id,prompt_key) do nothing;
 if exists(select 1 from jsonb_array_elements(state->'balloonRounds') r where jsonb_array_length(r.value->'selections')>6) then raise exception 'ed balloon round invalid';end if;
 insert into public.adle_ed_balloon_results(daily_assignment_id,child_id,score)
 select p_assignment_id,p_child_id,count(*)*10 from jsonb_array_elements(state->'balloonRounds') r,
 lateral jsonb_array_elements_text(r.value->'selections') chosen
 where exists(select 1 from jsonb_array_elements(lesson->'balloonPool') w where w.value->>'canonicalWordId'=chosen and w.value->>'sound'=r.value->>'sound')
 on conflict(daily_assignment_id) do nothing;
 update public.assignment_items set status='completed' where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids);
 update public.adle_specialist_stage_checkpoints set checkpoint_payload=jsonb_set(checkpoint_payload,'{state,finished}','true'),completed_at=committed_at where daily_assignment_id=p_assignment_id;
 update public.daily_assignments set status='completed' where id=p_assignment_id;
 return jsonb_build_object('status','completed','committedAt',committed_at);
end; $$;
revoke all on function public.complete_adle_ed_sounds_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_ed_sounds_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;

-- Publish and activate all three sound skills in a single staging transaction.
create or replace function public.publish_activate_adle_ed_sounds_staging_v1(p_package jsonb,p_package_file_sha256 text,p_expected_heads jsonb,p_readiness_report jsonb,p_actor uuid)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare release_id uuid;release_sha text;skill text;head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>3 or not p_expected_heads ?& array['D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND']
  or p_readiness_report#>>'{scope,kind}' is distinct from 'child_allowlist' or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
  or p_readiness_report->>'schemaVersion' is distinct from '1' or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true'
  or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived)) then raise exception 'ed staging scope invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('staging:ed_ending_sounds_word_lab:v1:shared',0));
 release_id:=public.publish_adle_ed_sounds_package_v1(p_package,p_package_file_sha256,p_actor::text);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 foreach skill in array array['D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND'] loop
  select current_revision_id into head from public.adle_route_activation_heads where environment_key='staging' and route_id='ed_ending_sounds_word_lab' and route_version='v1' and micro_skill_key=skill for update;
  if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
  if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'ed shared activation changed; review the current preview';end if;
  perform public.set_adle_route_activation_revision_v2(release_sha,skill,'staging','enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed shared -ed ending sounds lesson on staging');
 end loop;
 return release_id;
end; $$;
revoke all on function public.publish_activate_adle_ed_sounds_staging_v1(jsonb,text,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_ed_sounds_staging_v1(jsonb,text,jsonb,jsonb,uuid) to service_role;

commit;
