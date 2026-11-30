begin;
create function public.adle_greek_snapshot_shape_valid_v3(p jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare a jsonb; expected jsonb;
begin
 a:=jsonb_build_object('childId',p#>'{assignment,childId}','parentUserId',p#>'{assignment,parentUserId}','date',p#>'{assignment,date}');
 expected:=public.adle_greek_compile_snapshot_v3(p#>'{payload,resolvedLesson}',a,p->'release',p#>'{payload,teaching}');
 return coalesce(p=expected->'snapshot',false);
exception when others then return false;
end $$;
-- Retain the installed dispatcher's other branches verbatim.
do $migration$
declare original text; patched text;
begin
 select pg_get_functiondef('public.adle_lesson_snapshot_is_structurally_valid(jsonb)'::regprocedure) into original;
 patched:=replace(original,'when ''latin_root_word_lab'' then', 'when ''greek_root_word_lab'' then public.adle_greek_snapshot_shape_valid_v3(p_snapshot) when ''latin_root_word_lab'' then');
 if patched=original then raise exception 'GREEK_SNAPSHOT_DISPATCH_BASELINE_CHANGED';end if;
 execute patched;
end $migration$;
revoke all on function public.adle_greek_snapshot_shape_valid_v3(jsonb) from public,anon,authenticated;
grant execute on function public.adle_greek_snapshot_shape_valid_v3(jsonb) to service_role;
commit;
