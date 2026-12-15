begin;

-- Presentation metadata only; mirrors parseSubmissionReview's choice-section rules.
create or replace function public.review_queue_choice_count(p_text text) returns integer
language plpgsql immutable security invoker set search_path=public,pg_temp as $$
declare line text; section text := null; total integer := 0;
begin
  foreach line in array string_to_array(replace(coalesce(p_text,''), E'\r\n', E'\n'), E'\n') loop
    line := btrim(line, E' \t\n\r\f' || chr(11) || U&'\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
    if line = 'Selected options:' then section := 'choices';
    elsif line = 'Lesson review summary:' then section := 'summary';
    elsif line = 'Written response:' then section := 'writing';
    elsif section = 'choices' and left(line,2) = '- ' then total := total + 1;
    end if;
  end loop;
  return total;
end $$;
revoke all on function public.review_queue_choice_count(text) from public,anon;
grant execute on function public.review_queue_choice_count(text) to authenticated;

-- One ownership-scoped round trip. Keep complete thread/status facts, but never
-- transfer original writing, full feedback notes or processing payloads to a list.
-- JSON aggregation avoids the Data API's implicit 1,000-row result truncation.
create or replace function public.load_review_queue_facts(p_child_id uuid) returns jsonb
language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare parent_id uuid := (select auth.uid()); result jsonb;
begin
  if parent_id is null or not exists(select 1 from public.children c
    where c.id=p_child_id and c.parent_user_id=parent_id and not c.is_archived) then
    raise exception 'REVIEW_CHILD_NOT_AUTHORISED' using errcode='42501';
  end if;
  with submissions as materialized (
    select s.id,s.task_id,s.course_id,s.child_id,s.submitted_at,s.created_at,
      s.parent_review_status,s.parent_reviewed_at,
      public.review_queue_choice_count(s.submission_text) selected_option_count
    from public.task_submissions s where s.parent_user_id=parent_id and s.child_id=p_child_id
  ), samples as materialized (
    select w.id,w.task_submission_id,w.title,w.source,w.written_at,w.created_at,w.review_completed_at,
      coalesce(length(btrim(w.sample_text, E' \t\n\r\f' || chr(11) || U&'\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'))>0,false) has_written_text
    from public.writing_samples w where w.parent_user_id=parent_id and w.child_id=p_child_id
  ), tasks as materialized (
    select t.id,t.title,t.module_id from public.course_tasks t
    where t.parent_user_id=parent_id and t.id in (select task_id from submissions)
  )
  select jsonb_build_object(
    'submissions',coalesce((select jsonb_agg(to_jsonb(s) order by submitted_at desc,created_at desc,id) from submissions s),'[]'::jsonb),
    'writingSamples',coalesce((select jsonb_agg(to_jsonb(w) order by created_at desc,id) from samples w),'[]'::jsonb),
    'writingIssues',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'task_submission_id',i.task_submission_id,'source_misspelling_instance_id',i.source_misspelling_instance_id,'issue_status',i.issue_status,'final_classification',i.final_classification)) from public.writing_issues i where i.parent_user_id=parent_id and i.child_id=p_child_id),'[]'::jsonb),
    'suggestions',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'task_submission_id',i.task_submission_id,'writing_sample_id',i.writing_sample_id,'misspelling_instance_id',i.misspelling_instance_id,'suggestion_status',i.suggestion_status)) from public.writing_issue_suggestions i where i.parent_user_id=parent_id and i.child_id=p_child_id),'[]'::jsonb),
    'verifications',coalesce((select jsonb_agg(jsonb_build_object('source_entity_id',v.source_entity_id,'task_submission_id',v.task_submission_id,'writing_sample_id',v.writing_sample_id)) from public.parent_verifications v where v.parent_user_id=parent_id and v.child_id=p_child_id),'[]'::jsonb),
    'suppressions',coalesce((select jsonb_agg(jsonb_build_object('misspelled_word',f.misspelled_word,'corrected_word',f.corrected_word)) from public.writing_false_positive_suppressions f where f.parent_user_id=parent_id and f.child_id=p_child_id),'[]'::jsonb),
    'correctionAttempts',coalesce((select jsonb_agg(jsonb_build_object('task_submission_id',a.task_submission_id,'writing_issue_id',a.writing_issue_id)) from public.writing_issue_correction_attempts a where a.parent_user_id=parent_id and a.child_id=p_child_id),'[]'::jsonb),
    'processingJobs',coalesce((select jsonb_agg(jsonb_build_object('submission_id',j.submission_id,'status',j.status)) from public.task_submission_processing_jobs j where j.parent_user_id=parent_id and j.child_id=p_child_id),'[]'::jsonb),
    'courses',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title)) from public.courses c where c.parent_user_id=parent_id and c.id in (select course_id from submissions)),'[]'::jsonb),
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)) from tasks t),'[]'::jsonb),
    'modules',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'title',m.title)) from public.course_modules m where m.parent_user_id=parent_id and m.id in (select module_id from tasks)),'[]'::jsonb),
    'misspellings',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'writing_sample_id',m.writing_sample_id,'misspelled_word',m.misspelled_word,'corrected_word',m.corrected_word,'suggested_word',m.suggested_word,'error_type',m.error_type,'is_false_positive',m.is_false_positive,'notes',m.notes,'context_text',m.context_text,'position_start',m.position_start,'position_end',m.position_end)) from public.misspelling_instances m where m.parent_user_id=parent_id and m.writing_sample_id in (select id from samples)),'[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.load_review_queue_facts(uuid) from public,anon;
grant execute on function public.load_review_queue_facts(uuid) to authenticated;

-- Delegate to the canonical, environment/dialect-aware withdrawal policy. The
-- loop is inside PostgreSQL, replacing one HTTP RPC round trip per word.
create or replace function public.find_review_deassigned_micro_skills_batch(p_words text[],p_dialect_code text,p_environment_key text)
returns table (word text,micro_skill_key text)
language sql stable security invoker set search_path=public,pg_temp as $$
  select words.word, veto.micro_skill_key from (select distinct unnest(p_words) word) words
  cross join lateral public.find_current_deassigned_micro_skill_keys_for_word(words.word,p_dialect_code,p_environment_key) veto;
$$;
revoke all on function public.find_review_deassigned_micro_skills_batch(text[],text,text) from public,anon,authenticated;
grant execute on function public.find_review_deassigned_micro_skills_batch(text[],text,text) to service_role;
commit;
