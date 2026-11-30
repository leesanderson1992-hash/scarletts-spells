begin;
create function public.persist_adle_greek_daily_plan_v3(p_parent_user_id uuid,p_child_id uuid,p_plan_date date,p_header jsonb,p_items jsonb,p_intakes jsonb,p_snapshot jsonb) returns uuid
language plpgsql security definer set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; expected_header jsonb; stored_items jsonb; item jsonb; assignment_id uuid;
begin
 perform 1 from public.children where id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false) for share;
 if not found then raise exception 'GREEK_ASSIGNMENT_OWNERSHIP_INVALID';end if;
 expected_header:=jsonb_build_object('childId',p_child_id,'parentUserId',p_parent_user_id,'assignmentDate',p_plan_date::text,'title','ADLE Daily Plan','status','pending','targetWords',(select jsonb_agg(w->'spelling' order by n) from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,facts,words}') with ordinality x(w,n)),'reviewWords','[]'::jsonb,'assignmentGenerationSource','adle_composer_v1','lessonRouteMetadata',p_header->'lessonRouteMetadata');
 if p_header is distinct from expected_header or p_intakes is distinct from '[]'::jsonb then raise exception 'GREEK_ASSIGNMENT_HEADER_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':'||p_plan_date::text||':ADLE Daily Plan',0));
 select * into h from public.daily_assignments where child_id=p_child_id and assignment_date=p_plan_date and title='ADLE Daily Plan' for update;
 if h.id is not null then
  if h.parent_user_id is distinct from p_parent_user_id or h.compiled_lesson_snapshot is distinct from p_snapshot or h.lesson_route_metadata is distinct from p_header->'lessonRouteMetadata' then raise exception 'GREEK_ASSIGNMENT_IDEMPOTENCY_CONFLICT';end if;
  select jsonb_agg(jsonb_build_object('childId',i.child_id,'parentUserId',i.parent_user_id,'domainModule',i.domain_module,'itemType',i.item_type,'sourceType',i.source_type,'sourceEntityId',i.source_entity_id,'templateKey',i.template_key,'targetWord',i.target_word,'position',i.position,'status','ready','promptData',i.prompt_data,'metadata',i.metadata) order by i.position) into stored_items from public.assignment_items i where i.daily_assignment_id=h.id;
  if stored_items is distinct from p_items then raise exception 'GREEK_ASSIGNMENT_ITEM_RETRY_CONFLICT';end if;
  return h.id;
 end if;
 perform public.assert_adle_greek_assignment_v1(p_snapshot,p_header->'lessonRouteMetadata',p_items,p_child_id,p_parent_user_id,p_plan_date);
 insert into public.daily_assignments(child_id,parent_user_id,assignment_date,title,status,target_words,review_words,assignment_generation_source,lesson_route_metadata,compiled_lesson_snapshot)
 values(p_child_id,p_parent_user_id,p_plan_date,'ADLE Daily Plan','pending',array(select jsonb_array_elements_text(p_header->'targetWords')),array[]::text[],'adle_composer_v1',p_header->'lessonRouteMetadata',p_snapshot) returning id into assignment_id;
 for item in select value from jsonb_array_elements(p_items) loop
  insert into public.assignment_items(daily_assignment_id,child_id,parent_user_id,domain_module,item_type,source_type,source_entity_id,template_key,target_word,position,status,prompt_data,metadata)
  values(assignment_id,p_child_id,p_parent_user_id,'spelling',item->>'itemType','adle_composer',item->>'sourceEntityId',item->>'templateKey',item->>'targetWord',(item->>'position')::integer,'ready',item->'promptData',item->'metadata');
 end loop;
 return assignment_id;
end $$;
revoke all on function public.persist_adle_greek_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.persist_adle_greek_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) to service_role;
commit;
