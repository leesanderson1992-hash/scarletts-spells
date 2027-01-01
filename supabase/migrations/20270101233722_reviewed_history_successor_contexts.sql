begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
-- A fresh exact-context History review can supersede an older broad succession.
-- The original succession stays immutable and is pinned in the new version.
alter table public.teaching_dictionary_family_disposition_versions add column prior_succession jsonb;
do $patch$
declare body text; old text; replacement text;
begin
 select pg_get_functiondef('public.preview_family_disposition_v2(text,jsonb)'::regprocedure) into body;
 old:=$old$jsonb_build_object('family',to_jsonb(original),'mappings',mapped)$old$;
 replacement:=$new$jsonb_build_object('family',to_jsonb(original),'mappings',mapped,'priorSuccession',(select to_jsonb(s) from teaching_dictionary_lexical_family_successions s where old_family_key=p_family order by old_revision desc limit 1))$new$;
 if position(old in body)=0 then raise exception 'HISTORY_PREVIEW_PREIMAGE'; end if;
 execute replace(body,old,replacement);
 select pg_get_functiondef('public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text)'::regprocedure) into body;
 if position(old in body)=0 or position('or exists(select 1 from teaching_dictionary_lexical_family_successions where old_family_key=p_family)' in body)=0 then raise exception 'HISTORY_REVIEW_PREIMAGE'; end if;
 body:=replace(body,old,replacement);
 body:=replace(body,'  or exists(select 1 from teaching_dictionary_lexical_family_successions where old_family_key=p_family)'||chr(10),'');
 body:=replace(body,'source_family,mappings,reviewed_by,reason)','source_family,mappings,reviewed_by,reason,prior_succession)');
 old:=$old$values(p_family,current_version+1,p_request,to_jsonb(original),mapped,p_actor,p_reason);$old$;
 replacement:=$new$values(p_family,current_version+1,p_request,to_jsonb(original),mapped,p_actor,p_reason,(select to_jsonb(s) from teaching_dictionary_lexical_family_successions s where old_family_key=p_family order by old_revision desc limit 1));$new$;
 if position(old in body)=0 then raise exception 'HISTORY_INSERT_PREIMAGE'; end if;
 execute replace(body,old,replacement);
 select pg_get_functiondef('public.resolve_family_disposition_v2(text,uuid,text,text,text)'::regprocedure) into body;
 old:='  or exists(select 1 from teaching_dictionary_current_sense_family_memberships where family_key=p_family)';
 replacement:='  or (select to_jsonb(s) from teaching_dictionary_lexical_family_successions s where old_family_key=p_family order by old_revision desc limit 1) is distinct from latest.prior_succession'||chr(10)||old;
 if position(old in body)=0 then raise exception 'HISTORY_RESOLVE_PREIMAGE'; end if;
 execute replace(body,old,replacement);
end $patch$;
revoke all on function public.preview_family_disposition_v2(text,jsonb),public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text),public.resolve_family_disposition_v2(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.preview_family_disposition_v2(text,jsonb),public.review_family_disposition_v2(uuid,text,integer,jsonb,uuid,text,text),public.resolve_family_disposition_v2(text,uuid,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
