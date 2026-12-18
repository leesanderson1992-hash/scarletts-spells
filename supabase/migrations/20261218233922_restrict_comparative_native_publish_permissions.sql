begin;
-- Match the native publishers' intended service-only boundary on environments
-- whose older grants differ. Pure validators remain available as before.
revoke all on function public.publish_adle_comparative_package_v1(jsonb,text,text),
  public.launch_teaching_dictionary_governed_package_v1(text,text,uuid[],jsonb,text,uuid,text,text,uuid,jsonb),
  public.rollback_teaching_dictionary_launch_v2(uuid,uuid,text),
  public.teaching_dictionary_package_required_member_ids(jsonb,text)
  from public, anon, authenticated;
grant execute on function public.publish_adle_comparative_package_v1(jsonb,text,text),
  public.launch_teaching_dictionary_governed_package_v1(text,text,uuid[],jsonb,text,uuid,text,text,uuid,jsonb),
  public.rollback_teaching_dictionary_launch_v2(uuid,uuid,text),
  public.teaching_dictionary_package_required_member_ids(jsonb,text) to service_role;
commit;
