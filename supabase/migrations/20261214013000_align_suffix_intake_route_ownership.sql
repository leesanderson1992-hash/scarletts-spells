-- The runtime owns the current suffix curriculum. Do not pin atomic admission
-- to the pre-migration list of ten keys. The existing branch still requires an
-- exact active, approved, production-enabled profile/member and assignable skill.
do $$
declare signature text:='public.adle_persist_canonical_intake_r8b_delegate(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text)'; definition text; updated text;
begin
 select pg_get_functiondef(signature::regprocedure) into definition;
 updated:=regexp_replace(definition,'v_is_affix boolean := p_micro_skill_key in \([^;]+\);',
  'v_is_affix boolean := p_micro_skill_key like ''D4_MOR_SUFFIXES_%'';');
 if updated=definition then raise exception 'SUFFIX_INTAKE_ROUTE_GUARD_NOT_FOUND'; end if;
 execute updated;
end $$;
