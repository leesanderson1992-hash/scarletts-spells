begin;
-- A component is an identity used in reviewed compound parts, not an extra
-- dictation target. Only explicitly reviewed/published compound drafts can
-- witness an identity-only support entry; whole target words retain all gates.
create function public.reviewed_compound_support_identity_v1(p_word uuid,p_item jsonb,p_binding jsonb,p_manifest jsonb)
returns boolean language sql stable set search_path=public,extensions,pg_temp set jit=off as $$
 select p_binding->>'role'='compound_component' and p_item->'dictation'='null'::jsonb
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
 );
$$;
revoke all on function public.reviewed_compound_support_identity_v1(uuid,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.reviewed_compound_support_identity_v1(uuid,jsonb,jsonb,jsonb) to service_role;
do $$
declare body text; marker text:='if prior is distinct from item and not exists(';
begin
 select pg_get_functiondef('public.publish_teaching_dictionary_reviewed_closure_v1(uuid,jsonb,jsonb,text,uuid)'::regprocedure) into body;
 if position(marker in body)=0 then raise exception 'COMPOUND_CLOSURE_BODY_CHANGED'; end if;
 body:=replace(body,marker,'if prior is distinct from item and not (v_schema=2 and public.reviewed_compound_support_identity_v1(w.id,item,binding,p_manifest)) and not exists(');
 body:=replace(body,$old$raise exception 'TEACHING_CLOSURE_REVIEW_REQUIRED'$old$,$new$raise exception 'TEACHING_CLOSURE_REVIEW_REQUIRED: %',w.display_word$new$);
 execute body;
end $$;
notify pgrst,'reload schema';
commit;
