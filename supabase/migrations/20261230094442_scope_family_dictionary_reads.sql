begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- These small word-scoped reads should not pay the compilation cost of the
-- complete relationship graph. No predicates or returned facts are changed.
alter function public.adle_released_inflection_memberships_v1(text,uuid[]) set jit=off;
alter function public.adle_released_inflection_memberships_v2(text,uuid[],text) set jit=off;
create function public.teaching_dictionary_word_root_language_assignments(p_word uuid)
returns setof public.teaching_dictionary_root_language_assignments
language sql stable security definer set search_path=public,pg_temp set jit=off as $$
 select * from public.teaching_dictionary_root_language_assignments where canonical_word_id=p_word;
$$;
revoke all on function public.teaching_dictionary_word_root_language_assignments(uuid) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_word_root_language_assignments(uuid) to service_role;
notify pgrst,'reload schema';
commit;
