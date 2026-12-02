begin;
-- Missing component-role evidence must be false, never SQL NULL.
create or replace function public.reviewed_compound_support_identity_v1(p_word uuid,p_item jsonb,p_binding jsonb,p_manifest jsonb)
returns boolean language sql stable set search_path=public,extensions,pg_temp set jit=off as $$
 select coalesce(p_binding->>'role'='compound_component' and p_item->'dictation'='null'::jsonb
 and not(p_item ? 'dictationVariants')
 and not exists(select 1 from public.teaching_dictionary_route_content_versions c
   where c.canonical_word_id=p_word and c.route_id='compound_word_lab'
   and p_manifest->'approvalRefs' @> jsonb_build_array('admin-review:'||c.id::text))
 and exists(
  select 1 from public.teaching_dictionary_route_content_versions c
  join public.teaching_dictionary_manager_drafts d on d.id=c.draft_id
  join public.teaching_dictionary_manager_publications p on p.draft_id=d.id and p.canonical_word_id=c.canonical_word_id
  join public.teaching_dictionary_overview_reviews r on r.draft_id=d.id and r.content_fingerprint=public.teaching_dictionary_overview_fingerprint(d.payload)
  join public.teaching_dictionary_route_content_reviews cr on cr.content_version_id=c.id
    and cr.content_sha256=encode(extensions.digest(convert_to(c.content::text,'UTF8'),'sha256'),'hex')
  cross join lateral jsonb_array_elements(c.content#>'{content,components}') part
  where c.route_id='compound_word_lab' and p_manifest->'approvalRefs' @> jsonb_build_array('admin-review:'||c.id::text)
    and part->>'canonicalWordId'=p_word::text
 ),false);
$$;

notify pgrst,'reload schema';
commit;
