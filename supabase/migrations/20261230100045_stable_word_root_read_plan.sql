begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Replan this small word-scoped read with its actual UUID each time. A cached
-- generic plan can otherwise expand the complete root graph on editor reloads.
-- Keep the existing view as the only owner of root assignment semantics.
create or replace function public.teaching_dictionary_word_root_language_assignments(p_word uuid)
returns setof public.teaching_dictionary_root_language_assignments
language plpgsql stable security definer set search_path=public,pg_temp set jit=off as $$
begin
 return query execute
   'select * from public.teaching_dictionary_root_language_assignments where canonical_word_id=$1'
   using p_word;
end $$;
revoke all on function public.teaching_dictionary_word_root_language_assignments(uuid) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_word_root_language_assignments(uuid) to service_role;
notify pgrst,'reload schema';
commit;
