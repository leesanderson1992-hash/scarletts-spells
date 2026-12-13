begin;
-- Extend only the named suffix scope. All existing concurrency, fact,
-- assignment, witness and publication checks remain byte-for-byte intact.
do $migration$
declare body text;
  previous text := '''D4_MOR_SUFFIXES_CIAN_PEOPLE'']';
  replacement text := '''D4_MOR_SUFFIXES_CIAN_PEOPLE'',''D4_MOR_SUFFIXES_WISE'']';
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)'::regprocedure) into body;
  if position(replacement in body)=0 then
    if (length(body)-length(replace(body,previous,'')))/length(previous)<>1 then
      raise exception 'WISE_CANONICAL_PUBLISH_SCOPE_CHANGED';
    end if;
    execute replace(body,previous,replacement);
  end if;
end $migration$;
-- Reuse the existing reviewed-join validator, scoped to the new WISE lesson.
-- Other suffix publishers retain their previous spelling checks.
do $joins$
declare v_name text;v_field text;v_joins text;v_body text;v_old text;v_new text;
begin
  if to_regprocedure('public.teaching_dictionary_prefix_joined_surface(jsonb,jsonb)') is null then
    raise exception 'WISE_REVIEWED_JOIN_VALIDATOR_MISSING';
  end if;
  foreach v_name in array array['publish_teaching_dictionary_suffix_content','publish_teaching_dictionary_suffix_reviewed_content'] loop
    select pg_get_functiondef(to_regprocedure('public.'||v_name||'(uuid,uuid)')) into v_body;
    if v_body is null then raise exception 'WISE_SUFFIX_PUBLISHER_MISSING'; end if;
    foreach v_field in array array['teachingSplitParts','trueMorphologyParts'] loop
      v_joins:=case v_field when 'teachingSplitParts' then 'teachingSplitJoins' else 'trueMorphologyJoins' end;
      v_old:=format($old$(select string_agg(part.value->>'surfaceText','' order by part.ordinality)
      from jsonb_array_elements(v_member->%L) with ordinality part(value,ordinality))$old$,v_field);
      v_new:=format($new$(case when c.micro_skill_key='D4_MOR_SUFFIXES_WISE' then public.teaching_dictionary_prefix_joined_surface(v_member->%L,v_member->%L) else %s end)$new$,v_field,v_joins,v_old);
      if position(v_new in v_body)=0 then
        if (length(v_body)-length(replace(v_body,v_old,'')))/length(v_old)<>1 then
          raise exception 'WISE_SUFFIX_SURFACE_GUARD_CHANGED: % %',v_name,v_field;
        end if;
        v_body:=replace(v_body,v_old,v_new);
      end if;
    end loop;
    execute v_body;
  end loop;
end $joins$;

-- The newly provisioned, inactive review profile used string choices and
-- omitted examples. Normalize its schema without approving any word facts.
do $profile$
declare profile record;
begin
  for profile in select * from public.canonical_teaching_dictionary_suffix_profiles
    where micro_skill_key='D4_MOR_SUFFIXES_WISE' and row_status='active' for update loop
    if jsonb_typeof(profile.suffix_choices->0)='string' or not(profile.intro_content ? 'examples') then
      if profile.production_enabled or profile.suffix_choices<>'["wise","wize"]'::jsonb
        or profile.intro_content ? 'examples' then
        raise exception 'WISE_REVIEW_PROFILE_CHANGED';
      end if;
      update public.canonical_teaching_dictionary_suffix_profiles set
        suffix_choices='[{"text":"wise","label":"-wise","status":"target","meaning":"In a particular way or direction; when thinking about something.","outcome":null},{"text":"wize","label":"-wize","status":"unsupported","meaning":null,"outcome":null}]'::jsonb,
        intro_content=jsonb_set(intro_content,'{examples}','[]'::jsonb)
      where id=profile.id and not production_enabled;
    end if;
  end loop;
end $profile$;
commit;
