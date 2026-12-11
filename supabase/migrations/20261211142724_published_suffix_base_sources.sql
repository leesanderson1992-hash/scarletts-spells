begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Bounded support lookup: a complete teaching base need not be assigned as a target.
create or replace function public.teaching_dictionary_published_suffix_base_sources(p_skill text,p_words uuid[])
returns table(canonical_word_id uuid,content_version_id uuid,payload jsonb)
language plpgsql stable security invoker set search_path=public,pg_temp as $$
begin
 if p_skill <> 'D4_MOR_SUFFIXES_ABLE_IBLE' or cardinality(p_words)>100 then
  raise exception 'INVALID_NESTED_SUFFIX_SOURCE_SCOPE';
 end if;
 return query
 select distinct on (v.canonical_word_id) v.canonical_word_id,v.id,d.payload
 from public.teaching_dictionary_route_content_versions v
 join public.teaching_dictionary_route_content_publications p on p.content_version_id=v.id
 join public.teaching_dictionary_manager_drafts d on d.id=v.draft_id
 where v.canonical_word_id=any(p_words) and v.micro_skill_key=p_skill
 and v.route_id='dynamic_affix_word_lab'
 and not exists(select 1 from public.teaching_dictionary_route_content_rollbacks r where r.content_version_id=v.id)
 order by v.canonical_word_id,p.published_at desc,v.id desc;
end;
$$;
revoke all on function public.teaching_dictionary_published_suffix_base_sources(text,uuid[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_published_suffix_base_sources(text,uuid[]) to service_role;
notify pgrst,'reload schema';
commit;
