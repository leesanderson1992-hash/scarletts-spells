-- Also restore installations that applied the initial canonical receipt fix
-- before its explicit ACL assertions were added. No learner rows change.
begin;
revoke all on function public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text),
  public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)
  from public,anon,authenticated;
grant execute on function public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text),
  public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)
  to service_role;
commit;
