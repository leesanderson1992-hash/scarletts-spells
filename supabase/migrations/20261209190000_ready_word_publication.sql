begin;

-- Read-only selection; no fact approval or draft rewriting takes place.
create or replace function public.ready_teaching_dictionary_lesson_versions(p_route text,p_skill text,p_versions uuid[])
returns uuid[] language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(array_agg(c.id order by c.id),'{}'::uuid[])
  from public.teaching_dictionary_route_content_versions c
  join public.teaching_dictionary_manager_drafts d on d.id=c.draft_id
  where cardinality(p_versions)<=2000 and c.id=any(p_versions) and c.route_id=p_route and c.micro_skill_key=p_skill
    and not exists(select 1 from public.teaching_dictionary_manager_drafts newer where newer.canonical_word_id=c.canonical_word_id
      and newer.created_at>d.created_at and exists(select 1 from jsonb_array_elements(coalesce(newer.payload->'routeContents','[]'::jsonb)) route
        where route->>'routeId'=c.route_id and route->>'microSkillKey'=c.micro_skill_key));
$$;
revoke all on function public.ready_teaching_dictionary_lesson_versions(text,text,uuid[]) from public,anon,authenticated;
grant execute on function public.ready_teaching_dictionary_lesson_versions(text,text,uuid[]) to service_role;

alter table public.teaching_dictionary_prefix_publish_jobs add column if not exists blocked_reviews jsonb not null default '[]';
alter table public.teaching_dictionary_compound_publish_jobs add column if not exists blocked_reviews jsonb not null default '[]';
notify pgrst,'reload schema';
commit;
