-- Base Word's immutable 18-item specialist can be appended after R6 Review.
-- Preserve the completed Review item and its separate evidence on Finish/replay.
begin;

create function public.adle_base_word_r6_assignment_valid_v1(p_assignment_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists (
    select 1 from public.daily_assignments a
    join public.adle_today_session_orchestrations o on o.daily_assignment_id=a.id
      and o.child_id=a.child_id and o.parent_user_id=a.parent_user_id and o.assignment_date=a.assignment_date
    where a.id=p_assignment_id and a.title='ADLE Daily Plan'
      and a.assignment_generation_source='adle_composer_v1'
      and o.major_stage in ('specialist_lesson','session_complete')
      and o.review_generation_status='completed' and o.specialist_generation_status='ready'
      and a.compiled_lesson_snapshot#>>'{route,routeId}'='base_word_lab'
      and public.adle_lesson_snapshot_is_structurally_valid(a.compiled_lesson_snapshot)
      and (select count(*) from public.assignment_items i where i.daily_assignment_id=a.id)=19
      and exists(select 1 from public.assignment_items i join public.adle_review_sessions r
          on r.id::text=i.source_entity_id and r.child_id=a.child_id
        where i.daily_assignment_id=a.id and i.position=0 and i.status='completed'
          and i.item_type='review_writing_challenge' and i.source_type='adle_review_session'
          and i.metadata->>'sectionKey'='review_writing_challenge'
          and r.stage='completed' and r.completed_at is not null)
  )
$$;
revoke all on function public.adle_base_word_r6_assignment_valid_v1(uuid) from public,anon,authenticated;
grant execute on function public.adle_base_word_r6_assignment_valid_v1(uuid) to service_role;

do $migration$
declare definition text; old text; replacement text; function_name text;
begin
  foreach function_name in array array['complete_adle_base_word_family_pilot_v1','complete_adle_base_word_family_pilot_v2'] loop
    definition:=pg_get_functiondef(('public.'||function_name||'(uuid,uuid,uuid,date,text,text,uuid[],jsonb,jsonb,jsonb)')::regprocedure);
    if function_name='complete_adle_base_word_family_pilot_v1' then
      old:=$old$title = 'ADLE Base-word Family Pilot' and assignment_generation_source = 'adle_base_word_family_pilot_v1'$old$;
      replacement:=$new$((title = 'ADLE Base-word Family Pilot' and assignment_generation_source = 'adle_base_word_family_pilot_v1') or public.adle_base_word_r6_assignment_valid_v1(p_assignment_id))$new$;
    else
      old:=$old$assignment.title = 'ADLE Base-word Family Pilot'
     and assignment.assignment_generation_source = 'adle_base_word_family_pilot_v1'$old$;
      replacement:=$new$((assignment.title = 'ADLE Base-word Family Pilot'
     and assignment.assignment_generation_source = 'adle_base_word_family_pilot_v1')
       or public.adle_base_word_r6_assignment_valid_v1(p_assignment_id))$new$;
    end if;
    if strpos(definition,old)=0 then raise exception 'Base Word R6 ownership predecessor mismatch: %',function_name; end if;
    definition:=replace(definition,old,replacement);
    if function_name='complete_adle_base_word_family_pilot_v1' then
      old:='(select count(*) from public.assignment_items where daily_assignment_id = p_assignment_id) <> 18';
      replacement:='(select count(*) from public.assignment_items where daily_assignment_id = p_assignment_id) <> (case when public.adle_base_word_r6_assignment_valid_v1(p_assignment_id) then 19 else 18 end)';
      if strpos(definition,old)=0 then raise exception 'Base Word R6 item-count predecessor mismatch'; end if;
      definition:=replace(definition,old,replacement);
      -- All section and skill assertions apply to the 18 specialist IDs only.
      definition:=replace(definition,'where daily_assignment_id = p_assignment_id and metadata',
        'where daily_assignment_id = p_assignment_id and id = any(p_assignment_item_ids) and metadata');
      old:='from public.adle_assignment_attempt_events where daily_assignment_id=p_assignment_id;';
      replacement:='from public.adle_assignment_attempt_events where daily_assignment_id=p_assignment_id and assignment_item_id=any(p_assignment_item_ids);';
      if strpos(definition,old)=0 then raise exception 'Base Word R6 attempt-count predecessor mismatch'; end if;
      definition:=replace(definition,old,replacement);
      -- Return the actual learner-backed count for the additive fallback too.
      definition:=replace(definition,$old$'authenticTargets',2$old$,
        $new$'authenticTargets',jsonb_array_length(p_lesson->'scheduleWords')$new$);
      -- IDs must match every frozen specialist binding, never the Review item.
      old:=$old$  if jsonb_array_length(p_attempts) <> 18$old$;
      replacement:=$new$  if public.adle_base_word_r6_assignment_valid_v1(p_assignment_id) and exists (
    select 1 from public.daily_assignments a,
      jsonb_array_elements(a.compiled_lesson_snapshot->'activities') activity,
      jsonb_array_elements(activity->'itemBindings') binding
    where a.id=p_assignment_id and not exists (
      select 1 from public.assignment_items i where i.daily_assignment_id=a.id
        and i.id=any(p_assignment_item_ids) and i.source_entity_id=binding->>'sourceEntityId'
        and i.position=(binding->>'position')::integer
    )) then raise exception 'Base Word R6 completion requires the frozen specialist bindings'; end if;
  if jsonb_array_length(p_attempts) <> 18$new$;
      if strpos(definition,old)=0 then raise exception 'Base Word R6 binding predecessor mismatch'; end if;
      definition:=replace(definition,old,replacement);
    end if;
    execute definition;
  end loop;
end $migration$;
commit;
