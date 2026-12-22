begin;
-- Preserve the intended service-only boundary after repairing native routines,
-- including environments with older default-grant drift. No word facts change.
revoke all on function public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb) to service_role;
revoke all on function public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text) to service_role;
revoke all on function public.publish_teaching_dictionary_schwa_workbook_v1(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.publish_teaching_dictionary_schwa_workbook_v1(uuid,uuid,text,text,text,text) to service_role;
revoke all on function public.complete_adle_release_bound_word_lab_v2(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.complete_adle_release_bound_word_lab_v2(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb) to service_role;
-- Supabase default privileges can grant service_role table writes. Only the
-- publisher's security-definer transaction may append this immutable receipt.
revoke all on public.teaching_dictionary_schwa_shared_publications from public,anon,authenticated,service_role;
grant select on public.teaching_dictionary_schwa_shared_publications to service_role;
notify pgrst,'reload schema';
commit;
