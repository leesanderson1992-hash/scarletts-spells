begin;

-- Retrying an unchanged workbook reuses the current approval, even when a row
-- had no durable fact-save checkpoint because its facts were already approved.
-- The v4 fact/binding checks still run. A withdrawal, changed fact snapshot or
-- new rule revision still requires a new immutable decision.
do $migration$
declare
  body text;
  needle text := $old$    v_pronunciation:=v_sense->>'pronunciationId';
    insert into public.teaching_dictionary_candidate_decision_events$old$;
  replacement text := $new$    v_pronunciation:=v_sense->>'pronunciationId';
    perform pg_advisory_xact_lock(hashtextextended(
      'teaching-candidate:'||p_environment||':'||v_key||':'||p_skill_key||':'||(v_fact->>'senseId'),0));
    if exists (
      select 1 from public.teaching_dictionary_current_candidate_decisions d
      where d.environment_key=p_environment and d.canonical_word_id=v_key::uuid
        and d.micro_skill_key=p_skill_key and d.sense_id=v_fact->>'senseId'
        and d.action='approve' and d.rule_revision=p_rule_revision
        and d.pronunciation_id is not distinct from v_pronunciation
        and d.fact_snapshot=v_fact
    ) then
      continue;
    end if;
    insert into public.teaching_dictionary_candidate_decision_events$new$;
begin
  select pg_get_functiondef('public.reconcile_teaching_dictionary_bulk_review_v6(
    text,text,uuid[],uuid[],uuid[],uuid[],uuid[],jsonb,uuid,uuid,text,text,jsonb,text)'::regprocedure)
    into body;
  if position('''teaching-candidate:''||p_environment' in body)>0 then return; end if;
  if (length(body)-length(replace(body,needle,'')))/length(needle)<>1 then
    raise exception 'TEACHING_CANDIDATE_RETRY_FUNCTION_CHANGED';
  end if;
  execute replace(body,needle,replacement);
end $migration$;

notify pgrst,'reload schema';
commit;
