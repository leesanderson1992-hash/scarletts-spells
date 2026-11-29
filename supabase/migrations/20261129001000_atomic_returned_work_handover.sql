-- Expose returned work only when its draft and spelling issues are ready.
create or replace function public.return_course_submission_with_issues_v1(
  p_submission_id uuid,
  p_draft_text text,
  p_draft_review_summary text,
  p_draft_payload jsonb,
  p_issue_updates jsonb,
  p_parent_note text default null,
  p_preparation_id uuid default null
) returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  s task_submissions%rowtype;
  issue_count integer;
  matched_count integer;
  control_mode text;
begin
  select * into s from task_submissions where id = p_submission_id;
  if s.id is null or auth.uid() is null or s.parent_user_id <> auth.uid() then
    raise exception 'RETURNED_WORK_PARENT_OWNERSHIP';
  end if;
  -- Match the lock order used by authentic-use finalisation.
  perform pg_advisory_xact_lock(hashtextextended('authentic-use-parent:' || s.parent_user_id::text, 0));
  select * into s from task_submissions where id = p_submission_id for update;
  if s.parent_review_status = 'approved' or exists (
    select 1 from task_submissions newer
    where newer.task_id = s.task_id and newer.child_id = s.child_id
      and newer.parent_user_id = s.parent_user_id
      and (newer.submitted_at, newer.created_at) > (s.submitted_at, s.created_at)
  ) then raise exception 'RETURNED_WORK_STALE_SUBMISSION'; end if;
  if jsonb_typeof(p_draft_payload) is distinct from 'object'
    or jsonb_typeof(p_issue_updates) is distinct from 'array'
    or jsonb_typeof(p_draft_payload->'__writing_issue_feedback') is distinct from 'array'
  then raise exception 'RETURNED_WORK_PAYLOAD_INVALID'; end if;
  issue_count := jsonb_array_length(p_issue_updates);
  if issue_count <> (select count(distinct (v->>'id')::uuid) from jsonb_array_elements(p_issue_updates) v)
    or issue_count <> jsonb_array_length(p_draft_payload->'__writing_issue_feedback')
    or issue_count <> (select count(distinct (f->>'issue_id')::uuid)
      from jsonb_array_elements(p_draft_payload->'__writing_issue_feedback') f)
    or exists (
      select 1 from jsonb_array_elements(p_draft_payload->'__writing_issue_feedback') f
      where not exists (select 1 from jsonb_array_elements(p_issue_updates) u where u->>'id' = f->>'issue_id')
    )
  then raise exception 'RETURNED_WORK_ISSUE_SCOPE'; end if;
  perform 1 from writing_issues i
    where i.id in (select (v->>'id')::uuid from jsonb_array_elements(p_issue_updates) v)
      and i.parent_user_id = s.parent_user_id and i.child_id = s.child_id and i.task_submission_id = s.id
    order by i.id for update;
  select count(*) into matched_count from writing_issues i
    where i.id in (select (v->>'id')::uuid from jsonb_array_elements(p_issue_updates) v)
      and i.parent_user_id = s.parent_user_id and i.child_id = s.child_id
      and i.task_submission_id = s.id and i.final_classification is null
      and i.issue_status in ('pending_parent_review','sent_back_to_child','child_responded');
  if matched_count <> issue_count then raise exception 'RETURNED_WORK_ISSUE_SCOPE'; end if;

  select mode into control_mode from authentic_use_controls
    where child_id = s.child_id and parent_user_id = s.parent_user_id for share;
  -- Finalise against the same pre-update facts used to prepare the review.
  -- All changes below remain invisible until this transaction commits.
  if coalesce(control_mode, 'off') <> 'off' then
    perform finalise_authentic_use_parent_action(s.id, p_preparation_id, 'returned', p_parent_note);
  else
    update task_submissions set parent_review_status = 'returned',
      parent_review_note = p_parent_note, parent_reviewed_at = now() where id = s.id;
  end if;
  insert into task_submission_drafts(task_id, course_id, child_id, parent_user_id,
    draft_text, draft_review_summary, draft_payload, updated_at)
  values(s.task_id, s.course_id, s.child_id, s.parent_user_id,
    p_draft_text, p_draft_review_summary, p_draft_payload, now())
  on conflict(task_id, child_id) do update set
    draft_text = excluded.draft_text, draft_review_summary = excluded.draft_review_summary,
    draft_payload = excluded.draft_payload, updated_at = excluded.updated_at;
  update writing_issues i set issue_status = 'sent_back_to_child', sent_back_at = now(),
    source_field_key = u.value->>'source_field_key', parent_review_note = u.value->>'child_note'
  from jsonb_array_elements(p_issue_updates) u
  where i.id = (u.value->>'id')::uuid;
  return jsonb_build_object('submission_id', s.id, 'returned', true, 'issue_count', issue_count);
end $$;
revoke all on function public.return_course_submission_with_issues_v1(uuid,text,text,jsonb,jsonb,text,uuid) from public, anon;
grant execute on function public.return_course_submission_with_issues_v1(uuid,text,text,jsonb,jsonb,text,uuid) to authenticated;
