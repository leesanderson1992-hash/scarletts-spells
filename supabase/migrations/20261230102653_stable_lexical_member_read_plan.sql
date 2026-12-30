begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Keep both existing scopes and the 500-family bound. Separate dynamic plans
-- allow the exact word/family predicate to reach the unchanged member view.
create or replace function public.teaching_dictionary_lexical_members_read_v1(p_word uuid default null,p_families text[] default null)
returns table(family_key text,revision integer,canonical_word_id uuid,canonical_morphology_id uuid)
language plpgsql stable security invoker set search_path=public,pg_temp set jit=off as $$
begin
 if p_word is not null then
  return query execute 'select m.family_key,m.revision,m.canonical_word_id,m.canonical_morphology_id from public.teaching_dictionary_spelling_lexical_members m where m.canonical_word_id=$1' using p_word;
 elsif cardinality(p_families)<=500 then
  return query execute 'select m.family_key,m.revision,m.canonical_word_id,m.canonical_morphology_id from public.teaching_dictionary_spelling_lexical_members m where m.family_key=any($1)' using p_families;
 end if;
end $$;
revoke all on function public.teaching_dictionary_lexical_members_read_v1(uuid,text[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_lexical_members_read_v1(uuid,text[]) to service_role;
notify pgrst,'reload schema';
commit;
