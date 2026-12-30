begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create or replace function public.teaching_dictionary_word_root_language_assignments(p_word uuid)
returns setof public.teaching_dictionary_root_language_assignments
language plpgsql stable security definer set search_path=public,pg_temp set jit=off as $$
begin
 -- A coarse superset of the view's possible root sources. This does not grant
 -- eligibility: all positive cases still pass through the unchanged view.
 -- Historical and withdrawn records intentionally remain in this precheck.
 if not exists(
   with possible_keys as materialized (
     select family_key from teaching_dictionary_sense_family_membership_events where canonical_word_id=p_word
     union select family_key from teaching_dictionary_sense_family_link_events where canonical_word_id=p_word
     union select family_key from canonical_teaching_dictionary_lexical_base_family_members where canonical_word_id=p_word
     union select family_key from teaching_dictionary_reviewed_root_ancestry where canonical_word_id=p_word
     union select unnest(source_family_keys) from canonical_teaching_dictionary_base_family_registry_members where canonical_word_id=p_word
   ), resolved_keys as (
     select family_key from possible_keys
     union select f.canonical_family_key from teaching_dictionary_families_with_current_meaning f
       join possible_keys k on k.family_key=f.family_key
   )
   select 1 from teaching_dictionary_families_with_current_meaning f
   where f.base_kind='bound_root' and (
     f.canonical_base_word_id=p_word or f.family_key in(select family_key from resolved_keys)
   )
 ) then return; end if;
 return query execute
   'select * from public.teaching_dictionary_root_language_assignments where canonical_word_id=$1'
   using p_word;
end $$;
revoke all on function public.teaching_dictionary_word_root_language_assignments(uuid) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_word_root_language_assignments(uuid) to service_role;
notify pgrst,'reload schema';
commit;
