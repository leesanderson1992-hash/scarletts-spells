begin;
-- JavaScript's whitespace set, including NBSP and BOM. Attempts stay raw in
-- evidence; these helpers only reproduce the existing correctness comparators.
create function public.adle_greek_trim_v1(t text) returns text language sql immutable as $$
 select btrim(t,E'\t\n\f\r '||chr(11)||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279))
$$;
create function public.adle_greek_exact_form_v1(attempt text,target text) returns boolean language sql immutable as $$
 select public.adle_greek_trim_v1(target)<>'' and replace(translate(public.adle_greek_trim_v1(attempt),'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'),chr(8490),'k')=replace(translate(public.adle_greek_trim_v1(target),'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'),chr(8490),'k')
$$;
create function public.adle_greek_sentence_token_v1(t text,token_index integer) returns text language plpgsql immutable as $$
declare white text:=E'\t\n\f\r '||chr(11)||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279);r text;
begin
 select token into r from (select regexp_replace(replace(replace(translate(raw,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz'),chr(304),'i'),chr(8490),'k'),'[^a-z''-]','','g') token from regexp_split_to_table(translate(t,white,repeat(' ',char_length(white))),' +') raw) x where token<>'' offset token_index limit 1;
 return coalesce(r,'');
end $$;
create function public.adle_greek_completion_projection_v1(s jsonb,p jsonb,assignment_id uuid,items jsonb) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare expected jsonb;i jsonb;e jsonb;w jsonb;l jsonb;id text;section text;attempt text;kind text;class text;source text;correct boolean;token text;
 attempts jsonb:='[]';produced jsonb:='[]';policies jsonb:='[]';reward_words jsonb:='[]';source_ref text:='lesson:'||(s#>>'{assignment,childId}')||':'||(s#>>'{assignment,date}')||':'||(s#>>'{taxonomy,microSkillKey}');authentic boolean;
begin
 if not public.adle_greek_checkpoint_valid_v1(s,p) or not public.adle_greek_checkpoint_valid_v1(s,jsonb_set(p,'{state,trial,finished}','true'::jsonb)) then raise exception 'GREEK_FINISH_INCOMPLETE';end if;
 expected:=public.adle_greek_compile_snapshot_v3(s#>'{payload,resolvedLesson}',jsonb_build_object('childId',s#>'{assignment,childId}','parentUserId',s#>'{assignment,parentUserId}','date',s#>'{assignment,date}'),s->'release',s#>'{payload,teaching}')->'items';
 if jsonb_array_length(items)<>jsonb_array_length(expected) or (select count(distinct x->>'id') from jsonb_array_elements(items) x)<>jsonb_array_length(items) then raise exception 'GREEK_FINISH_ITEMS_INVALID';end if;
 for i,e in select a.value,b.value from jsonb_array_elements(items) with ordinality a(value,n) join jsonb_array_elements(expected) with ordinality b(value,n) using(n) loop
  if not public.adle_greek_uuid_v1(i->>'id') or i->>'daily_assignment_id'<>assignment_id::text or i->>'child_id' is distinct from e->>'childId' or i->>'parent_user_id' is distinct from e->>'parentUserId' or i->>'domain_module' is distinct from e->>'domainModule' or i->>'item_type' is distinct from e->>'itemType' or i->>'source_type' is distinct from e->>'sourceType' or i->>'source_entity_id' is distinct from e->>'sourceEntityId' or i->>'template_key' is distinct from e->>'templateKey' or i->'target_word' is distinct from e->'targetWord' or i->'position' is distinct from e->'position' or i->'prompt_data' is distinct from e->'promptData' or i->'metadata' is distinct from e->'metadata' or coalesce(i->>'status','') not in('ready','pending','completed') or i->>'learning_item_id' is not null then raise exception 'GREEK_FINISH_ITEM_BINDING_INVALID';end if;
  id:=i#>>'{metadata,canonicalWordId}';section:=i#>>'{metadata,sectionKey}';
  if section in('lesson_intro','guided_practice') then attempt:='completed';correct:=null;kind:='guided_practice';class:='guided_practice_attempt';source:=source_ref||':guided:'||(i->>'id');
  else
   select value into strict w from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') where value->>'canonicalWordId'=id;
   if section='lesson_production' then attempt:=p#>>array['state','trial','coverAttempts',id];correct:=public.adle_greek_exact_form_v1(attempt,w->>'spelling');kind:='lesson_production';
   elsif section='lesson_dictation' then attempt:=p#>>array['state','trial','sentenceAttempts',id];token:=public.adle_greek_sentence_token_v1(attempt,(w->>'targetTokenIndex')::integer);correct:=public.adle_greek_exact_form_v1(token,w->>'spelling');kind:='lesson_dictation';
   else raise exception 'GREEK_FINISH_ITEM_SECTION_INVALID';end if;
   class:='first_exposure_lesson_attempt';source:=source_ref||':'||(i->>'position');
  end if;
  attempts:=attempts||jsonb_build_array(jsonb_build_object('childId',s#>'{assignment,childId}','parentUserId',s#>'{assignment,parentUserId}','dailyAssignmentId',assignment_id,'assignmentItemId',i->'id','canonicalWordId',i#>'{metadata,canonicalWordId}','microSkillKey',i#>'{metadata,microSkillKey}','sectionKey',section,'templateKey',i->'template_key','targetWord',i->'target_word','attemptText',attempt,'isCorrect',correct,'attemptKind',kind,'evidenceClass',class,'sourceRef',source));
  if section='lesson_production' and i#>>'{metadata,adleLearningItemRef}' is not null then reward_words:=reward_words||jsonb_build_array(jsonb_build_object('assignmentItemId',i->'id','targetWord',i->'target_word'));end if;
 end loop;
 for w in select value from jsonb_array_elements(s#>'{payload,resolvedLesson,facts,words}') loop
  id:=w->>'canonicalWordId';select value into strict l from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') where value->>'canonicalWordId'=id;authentic:=l->>'learningItemId' is not null;
  token:=public.adle_greek_sentence_token_v1(p#>>array['state','trial','sentenceAttempts',id],(w->>'targetTokenIndex')::integer);
  produced:=produced||jsonb_build_array(jsonb_build_object('canonicalWordId',id,'attemptText',token,'correct',public.adle_greek_exact_form_v1(p#>>array['state','trial','coverAttempts',id],w->>'spelling') and public.adle_greek_exact_form_v1(token,w->>'spelling')));
  policies:=policies||jsonb_build_array(jsonb_build_object('canonicalWordId',id,'evidenceEligible',authentic,'scheduleEligible',authentic,'learningItemTransitionEligible',authentic,'rewardEligible',authentic));
 end loop;
 return jsonb_build_object('sourceRef',source_ref,'attempts',attempts,'producedWords',produced,'wordPolicies',policies,'rewardWordItems',reward_words,'reflection',jsonb_build_object('childId',s#>'{assignment,childId}','parentUserId',s#>'{assignment,parentUserId}','assignmentId',assignment_id,'microSkillKey',s#>'{taxonomy,microSkillKey}','contentVersion',s#>'{payload,resolvedLesson,contentVersion}','promptKey','greek-root:'||(s#>>'{taxonomy,microSkillKey}')||':reflection:v1','promptText',s#>'{payload,teaching,reflectionPrompt}','reflectionText',p#>'{state,trial,reflection}'));
end $$;
revoke all on function public.adle_greek_completion_projection_v1(jsonb,jsonb,uuid,jsonb) from public,anon,authenticated,service_role;
-- Independent validation of the existing onLessonCompleted result. The
-- TypeScript helper remains the planner; mismatches cannot become effects.
create function public.adle_greek_legacy_finish_plan_valid_v1(s jsonb,c jsonb,p jsonb,legacy jsonb) returns boolean
language plpgsql immutable set search_path=public,pg_temp as $$
declare active_policy jsonb;word jsonb;line jsonb;item jsonb;fact jsonb;bundle jsonb:='null';schedule jsonb:='[]';taught jsonb:='[]';transitions jsonb:='[]';bundle_id jsonb:=legacy#>'{bundle,bundleId}';eligible integer:=0;is_pinned boolean;
begin
 if (select count(*) from jsonb_array_elements(c->'policies') x where x->>'is_active'='true')<>1 then return false;end if;
 select value into strict active_policy from jsonb_array_elements(c->'policies') where value->>'is_active'='true';
 if active_policy->>'schedule_policy_version'<>'review_policy_v1_2026-07-04' or jsonb_typeof(active_policy->'catch_up_offsets_days')<>'array' then return false;end if;
 for word in select value from jsonb_array_elements(p->'producedWords') loop
  select value into strict line from jsonb_array_elements(s#>'{payload,resolvedLesson,lineage}') where value->'canonicalWordId'=word->'canonicalWordId';
  if line->>'learningItemId' is null then continue;end if;
  select value into strict item from jsonb_array_elements(c->'learningItems') where value->'id'=line->'learningItemId';
  if item->'child_id' is distinct from s#>'{assignment,childId}' or item->'canonical_word_id' is distinct from word->'canonicalWordId' or item->'micro_skill_key' is distinct from s#>'{taxonomy,microSkillKey}' or item->>'row_status'<>'active' or coalesce(item->>'item_status','') not in('pending','pending_reteach') or item->'source_kind' is distinct from line->'sourceKind' or item->'source_ref' is distinct from line->'sourceRef' then return false;end if;
  taught:=taught||jsonb_build_array(jsonb_build_object('childId',s#>'{assignment,childId}','canonicalWordId',word->'canonicalWordId','eventKind','taught','occurredOn',s#>'{assignment,date}','sourceRef',p->'sourceRef','rowStatus','active','attemptText',word->'attemptText'));
  fact:=jsonb_build_object('learningItemId',item->'id','childId',item->'child_id','canonicalWordId',item->'canonical_word_id','microSkillKey',item->'micro_skill_key','itemStatus',item->'item_status','sourceKind',item->'source_kind','sourceRef',item->'source_ref','sourceAttemptText',item->'source_attempt_text','reteachPriority',item->'reteach_priority','ejectedOn',item->'ejected_on','intakeOn',item->'intake_on','rowStatus',item->'row_status');
  if word->>'correct'='true' then fact:=jsonb_set(fact,'{itemStatus}','"awaiting_review_outcome"');end if;
  transitions:=transitions||jsonb_build_array(fact);
  is_pinned:=exists(select 1 from jsonb_array_elements(c->'schedules') x where x->'canonical_word_id'=word->'canonicalWordId' and x->>'word_schedule_policy_version'='ADLE_SPACED_REVIEW_REGRESSION_V1' and x->>'word_schedule_version'='adle_review_per_word_schedule_v2');
  if word->>'correct'='true' and not is_pinned then
   eligible:=eligible+1;
   schedule:=schedule||jsonb_build_array(jsonb_build_object('childId',s#>'{assignment,childId}','canonicalWordId',word->'canonicalWordId','bundleId',bundle_id,'membershipStatus','scheduled','catchUpStage',0,'nextRetestDueOn',null,'failedReviewOn',null,'preRetirementCheckDueOn',null,'last28DayReviewOn',null,'reteachCycleCount',case when item->>'source_kind'='review_ejection' and item->>'reteach_priority'='true' then 1 else 0 end,'taughtOn',s#>'{assignment,date}','rowStatus','active'));
  end if;
 end loop;
 if eligible>0 then
  if not public.adle_greek_uuid_v1(legacy#>>'{bundle,bundleId}') then return false;end if;
  bundle:=jsonb_build_object('bundleId',bundle_id,'childId',s#>'{assignment,childId}','sourceRef',p->'sourceRef','intervalIndex',0,'nextDueOn',((s#>>'{assignment,date}')::date+(active_policy#>>'{interval_ladder_days,0}')::integer)::text,'schedulePolicyVersion',active_policy->'schedule_policy_version','bundleStatus','active','rowStatus','active');
 end if;
 return legacy=jsonb_build_object('bundle',bundle,'scheduleWords',schedule,'taughtEvents',taught,'itemTransitions',transitions);
exception when others then return false;
end $$;
revoke all on function public.adle_greek_legacy_finish_plan_valid_v1(jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;
commit;
