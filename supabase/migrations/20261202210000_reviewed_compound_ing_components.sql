begin;
-- Match the bounded projection used by compoundLessonParts. Canonical parts
-- remain the authority; -ing surfaces are never accepted from spelling alone.
create or replace function public.compound_component_identity_matches_reviewed_v1(
 p_whole uuid,p_component uuid,p_surface text,p_ordinal integer,p_count integer,p_sense text
) returns boolean language plpgsql stable set search_path=public,pg_temp set jit=off as $$
declare base_surface text; m record; parts jsonb; joins jsonb; part jsonb; ending jsonb;
 i integer; ordinal integer; candidate text; matched boolean; pos text;
 has_suffix boolean; ing boolean; plural boolean;
begin
 select display_word into base_surface from public.canonical_teaching_dictionary_words
 where id=p_component and row_status='active' and review_status='approved_for_first_exposure';
 if not found then return false; end if;
 if base_surface=p_surface then return true; end if;
 if p_count<2 or p_ordinal<1 or p_ordinal>p_count or p_sense is null then return false; end if;
 for m in
  select a.morphology_parts,a.morphology_joins,s->>'partOfSpeech' part_of_speech
  from public.teaching_dictionary_current_sense_morphology a
  join public.teaching_dictionary_reviewed_sense_sets r on r.canonical_word_id=a.canonical_word_id
  cross join lateral jsonb_array_elements(r.sense_set->'senses') s
  where a.canonical_word_id=p_whole and a.sense_id=p_sense and s->>'id'=p_sense
 loop
  parts:=m.morphology_parts; joins:=m.morphology_joins; pos:=m.part_of_speech;
  if jsonb_array_length(joins)<>jsonb_array_length(parts)-1 then continue; end if;
  if exists(select 1 from jsonb_array_elements(parts) p where nullif(btrim(p->>'id'),'') is null
    or nullif(btrim(p->>'gloss'),'') is null or nullif(p->>'sourceText','') is null
    or nullif(p->>'surfaceText','') is null)
    or (select count(distinct p->>'id') from jsonb_array_elements(parts) p)<>jsonb_array_length(parts) then continue; end if;
  if exists(select 1 from jsonb_array_elements(joins) with ordinality j(v,n)
   where v->>'afterPartId' is distinct from parts->(n::int-1)->>'id'
    or v->>'beforePartId' is distinct from parts->n::int->>'id'
    or coalesce(v->>'joinType','') not in ('none','space','hyphen')) then continue; end if;
  i:=0; ordinal:=0; matched:=false;
  while i<jsonb_array_length(parts) loop
   part:=parts->i; ending:=parts->(i+1);
   if part->>'kind' is distinct from 'base' then ordinal:=-1; exit; end if;
   has_suffix:=coalesce(ending->>'kind'='suffix',false);
   ing:=coalesce(has_suffix and ending->>'sourceText'='ing' and ending->>'surfaceText'='ing' and pos in ('noun','adjective'),false);
   plural:=coalesce(has_suffix and i+1=jsonb_array_length(parts)-1 and pos='noun'
    and ending->>'sourceText' in ('s','es') and ending->>'sourceText'=ending->>'surfaceText',false);
   if has_suffix and (not (ing or plural) or joins->i->>'joinType'<>'none') then ordinal:=-1; exit; end if;
   if lower(part->>'sourceText')<>lower(part->>'surfaceText') and not
    (ing and right(part->>'sourceText',1)='e' and left(part->>'sourceText',length(part->>'sourceText')-1)=part->>'surfaceText')
    then ordinal:=-1; exit; end if;
   ordinal:=ordinal+1;
   candidate:=(part->>'surfaceText')||case when has_suffix then ending->>'surfaceText' else '' end;
   if ordinal=p_ordinal and part->>'sourceText'=base_surface and candidate=p_surface then matched:=true; end if;
   i:=i+case when has_suffix then 2 else 1 end;
  end loop;
  if ordinal=p_count and matched then return true; end if;
 end loop;
 return false;
end;
$$;
revoke all on function public.compound_component_identity_matches_reviewed_v1(uuid,uuid,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.compound_component_identity_matches_reviewed_v1(uuid,uuid,text,integer,integer,text) to service_role;
notify pgrst,'reload schema';
commit;
