begin;
-- The application and SQL publication gate must both preserve reviewed joins.
create or replace function public.teaching_dictionary_prefix_joined_surface(p_parts jsonb,p_joins jsonb)
returns text language plpgsql immutable set search_path=public,pg_temp as $surface$
declare v_surface text:='';v_part jsonb;v_join jsonb;v_index integer;
begin
 if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_typeof(p_joins) is distinct from 'array' then return null;end if;
 if jsonb_array_length(p_parts)<2 or jsonb_array_length(p_joins)<>jsonb_array_length(p_parts)-1 then return null;end if;
 if (select count(distinct part->>'id') from jsonb_array_elements(p_parts) part)<>jsonb_array_length(p_parts) then return null;end if;
 for v_index in 0..jsonb_array_length(p_parts)-1 loop
  v_part:=p_parts->v_index;
  if nullif(btrim(v_part->>'id'),'') is null or nullif(v_part->>'surfaceText','') is null then return null;end if;
  if v_index>0 then
   v_join:=p_joins->(v_index-1);
   if v_join->>'afterPartId' is distinct from p_parts->(v_index-1)->>'id'
    or v_join->>'beforePartId' is distinct from v_part->>'id'
    or coalesce(v_join->>'joinType','') not in ('none','hyphen','space') then return null;end if;
   v_surface:=v_surface||case v_join->>'joinType' when 'hyphen' then '-' when 'space' then ' ' else '' end;
  end if;
  v_surface:=v_surface||(v_part->>'surfaceText');
 end loop;
 return v_surface;
end $surface$;
revoke all on function public.teaching_dictionary_prefix_joined_surface(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_prefix_joined_surface(jsonb,jsonb) to service_role;

-- Preserve every existing publication, review, identity and approval guard.
-- Replace only the old concatenation expression in both publisher entry points.
do $patch$
declare v_name text;v_definition text;v_old text:=$old$(select string_agg(part.value->>'surfaceText','' order by part.ordinality)
      from jsonb_array_elements(v_parts) with ordinality part(value,ordinality))$old$;
 v_new text:='public.teaching_dictionary_prefix_joined_surface(v_parts,v_joins)';
begin
 foreach v_name in array array['publish_teaching_dictionary_prefix_content','publish_teaching_dictionary_prefix_reviewed_content'] loop
  select pg_get_functiondef(to_regprocedure('public.'||v_name||'(uuid,uuid)')) into v_definition;
  if v_definition is null then raise exception 'PREFIX_PUBLISHER_NOT_FOUND: %',v_name;end if;
  if position(v_new in v_definition)>0 then continue;end if;
  if position(v_old in v_definition)=0 then raise exception 'PREFIX_SURFACE_GUARD_CHANGED: %',v_name;end if;
  execute replace(v_definition,v_old,v_new);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
