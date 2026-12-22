-- Authority tables intentionally prohibit direct service-role writes. Keep
-- publication behind the reviewed package/scope/concurrent-head checks rather
-- than granting INSERT on the shared immutable authority tables.
create schema if not exists adle_governed_private;
revoke all on schema adle_governed_private from public, anon, authenticated;
grant usage on schema adle_governed_private to service_role;

do $$
declare definition text;
begin
 select pg_get_functiondef('public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text)'::regprocedure) into definition;
 if position('ED shared activation changed; review the current preview' in definition)=0
   or position('public.publish_adle_ed_sounds_package_v2' in definition)=0
   or position('ED test learner scope invalid' in definition)=0
   or (select prosecdef from pg_proc where oid='public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text)'::regprocedure) then
   raise exception 'Reviewed ED publication witnesses changed';
 end if;
 definition:=replace(definition,'public.publish_activate_adle_ed_sounds_v2(',
   'adle_governed_private.publish_activate_ed_sounds_checked(');
 definition:=replace(definition,'LANGUAGE plpgsql','LANGUAGE plpgsql SECURITY DEFINER');
 definition:=replace(definition,'SET search_path TO ''public'', ''extensions'', ''pg_temp''',
   'SET search_path TO ''pg_catalog'', ''public'', ''extensions'', ''pg_temp''');
 definition:=replace(definition,E'begin\n if p_environment_key',E'begin\n if current_setting(''role'',true) is distinct from ''service_role'' then raise exception ''ED publication requires the server service role'';end if;\n if p_actor is null or not exists(select 1 from auth.users where id=p_actor) then raise exception ''ED publication actor unavailable'';end if;\n if p_environment_key');
 if position('ED publication requires the server service role' in definition)=0
   or position('''pg_catalog''' in definition)=0 then
   raise exception 'ED publication boundary witnesses changed';
 end if;
 execute definition;
end $$;

revoke all on function adle_governed_private.publish_activate_ed_sounds_checked(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function adle_governed_private.publish_activate_ed_sounds_checked(jsonb,text,jsonb,jsonb,uuid,text) to service_role;

create or replace function public.publish_activate_adle_ed_sounds_v2(
 p_package jsonb,p_package_file_sha256 text,p_expected_heads jsonb,
 p_readiness_report jsonb,p_actor uuid,p_environment_key text
) returns uuid language sql security invoker set search_path='' as $$
 select adle_governed_private.publish_activate_ed_sounds_checked(
   p_package,p_package_file_sha256,p_expected_heads,p_readiness_report,p_actor,p_environment_key);
$$;
revoke all on function public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text) to service_role;
notify pgrst,'reload schema';
