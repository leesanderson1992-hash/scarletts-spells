begin;
-- Component identity remains the reviewed singular base. A regular plural
-- surface is permitted only for the final component of the selected noun
-- analysis, with its approved suffix and unchanged base spelling.
create function public.compound_component_identity_matches_reviewed_v1(
 p_whole uuid,p_component uuid,p_surface text,p_ordinal integer,p_count integer,p_sense text
) returns boolean language plpgsql stable set search_path=public,pg_temp set jit=off as $$
declare base_surface text;
begin
 select display_word into base_surface from public.canonical_teaching_dictionary_words
 where id=p_component and row_status='active' and review_status='approved_for_first_exposure';
 if not found then return false; end if;
 if base_surface=p_surface then return true; end if;
 if p_ordinal<>p_count or p_count<2 or p_sense is null then return false; end if;
 return exists(
   select 1 from public.teaching_dictionary_current_sense_morphology m
   join public.teaching_dictionary_reviewed_sense_sets r on r.canonical_word_id=m.canonical_word_id
   cross join lateral jsonb_array_elements(r.sense_set->'senses') s
   where m.canonical_word_id=p_whole and m.sense_id=p_sense and s->>'id'=p_sense and s->>'partOfSpeech'='noun'
   and jsonb_array_length(m.morphology_parts)=p_count+1
   and jsonb_array_length(m.morphology_joins)=p_count
   and not exists(select 1 from jsonb_array_elements(m.morphology_parts) with ordinality part(v,n)
     where n<=p_count and (v->>'kind' is distinct from 'base' or v->>'sourceText' is distinct from v->>'surfaceText'))
   and m.morphology_parts->(p_count-1)->>'sourceText'=base_surface
   and m.morphology_parts->p_count->>'kind'='suffix'
   and m.morphology_parts->p_count->>'sourceText' in ('s','es')
   and m.morphology_parts->p_count->>'surfaceText'=m.morphology_parts->p_count->>'sourceText'
   and p_surface=base_surface||(m.morphology_parts->p_count->>'surfaceText')
   and m.morphology_joins->(p_count-1)->>'joinType'='none'
   and m.morphology_joins->(p_count-1)->>'afterPartId'=m.morphology_parts->(p_count-1)->>'id'
   and m.morphology_joins->(p_count-1)->>'beforePartId'=m.morphology_parts->p_count->>'id'
 );
end;
$$;
revoke all on function public.compound_component_identity_matches_reviewed_v1(uuid,uuid,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.compound_component_identity_matches_reviewed_v1(uuid,uuid,text,integer,integer,text) to service_role;

do $$
declare body text; old text;
begin
 select pg_get_functiondef('public.publish_adle_compound_word_structure_authority_v1(jsonb,text,text)'::regprocedure) into body;
 old:=$old$if not exists(select 1 from public.canonical_teaching_dictionary_words where id=(v_component->>'canonicalWordId')::uuid and display_word=v_component->>'displaySurface' and row_status='active' and review_status='approved_for_first_exposure') then raise exception 'Compound component identity unavailable'; end if;$old$;
 if position(old in body)=0 then raise exception 'COMPOUND_PUBLISHER_BODY_CHANGED'; end if;
 body:=replace(body,old,$new$if not public.compound_component_identity_matches_reviewed_v1((v_structure->>'wholeCanonicalWordId')::uuid,(v_component->>'canonicalWordId')::uuid,v_component->>'displaySurface',(v_component->>'ordinal')::integer,jsonb_array_length(v_structure->'components'),v_structure#>>'{morphologyProvenance,reviewedSenseId}') then raise exception 'Compound component identity unavailable for %: % (component %)',v_structure->>'displayForm',v_component->>'displaySurface',v_component->>'ordinal'; end if;$new$);
 execute body;
 select pg_get_functiondef('public.assert_canonical_compound_structure_v2(uuid)'::regprocedure) into body;
 old:='if v_component.display_surface is distinct from v_component.canonical_component_surface then';
 if position(old in body)=0 then raise exception 'COMPOUND_ASSERT_BODY_CHANGED'; end if;
 body:=replace(body,'select component.component_ordinal,','select component.canonical_component_word_id, component.component_ordinal,');
 body:=replace(body,old,$new$if not exists(select 1 from public.canonical_teaching_dictionary_compound_structures_v2 st where st.id=p_structure_id and public.compound_component_identity_matches_reviewed_v1(st.canonical_word_id,v_component.canonical_component_word_id,v_component.display_surface,v_component.component_ordinal,v_component_count,st.morphology_provenance->>'reviewedSenseId')) then$new$);
 execute body;
end $$;
notify pgrst,'reload schema';
commit;
