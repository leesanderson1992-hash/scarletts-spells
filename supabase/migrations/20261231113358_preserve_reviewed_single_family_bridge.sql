begin;
-- Compatibility callers that ask only for a family may keep a genuinely
-- single reviewed destination. Meaning-aware workbook rows use the strict v2
-- resolver and never default between multiple destination families.
create or replace function public.resolve_reviewed_retired_family_target_v1(p_family text)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare latest record; destinations text[]; item jsonb; resolved jsonb;
begin
 select * into latest from teaching_dictionary_family_disposition_versions where family_key=p_family order by version desc limit 1;
 if latest.version is null then return public.resolve_reviewed_retired_family_target_original_v1(p_family); end if;
 select array_agg(distinct m->>'targetFamilyKey') into destinations from jsonb_array_elements(latest.mappings)m;
 if cardinality(destinations)<>1 then return null; end if;
 for item in select m from jsonb_array_elements(latest.mappings)m loop
  resolved:=public.resolve_family_disposition_v2(p_family,(item->>'wordId')::uuid,item->>'senseId',item->>'componentPartId');
  if resolved->>'target' is distinct from destinations[1] then raise exception 'FAMILY_DISPOSITION_REVIEW_CHANGED'; end if;
 end loop;
 return destinations[1];
end $$;
revoke all on function public.resolve_reviewed_retired_family_target_v1(text) from public,anon,authenticated;
grant execute on function public.resolve_reviewed_retired_family_target_v1(text) to service_role;
notify pgrst,'reload schema';
commit;
