begin;
-- Add only the regular plural authority; established routes keep their checks.
do $migration$
declare table_name text;constraint_name text;definition text;
begin
 foreach table_name in array array['adle_curriculum_dependency_authorities','adle_curriculum_release_dependencies'] loop
  constraint_name:=table_name||'_type_check';
  select pg_get_constraintdef(oid) into strict definition from pg_constraint where conrelid=('public.'||table_name)::regclass and conname=constraint_name;
  if position('plural_s_word_members' in definition)=0 then
   if position('irregular_past_word_members' in definition)=0 then raise exception 'PLURAL_DEPENDENCY_CONSTRAINT_WITNESS_CHANGED';end if;
   execute format('alter table public.%I drop constraint %I',table_name,constraint_name);
   execute format('alter table public.%I add constraint %I %s',table_name,constraint_name,replace(definition,'''irregular_past_word_members''','''irregular_past_word_members'',''plural_s_word_members'''));
  end if;
 end loop;
end $migration$;

create function public.adle_plural_s_word_valid_v1(w jsonb) returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare f jsonb;spelling text;syllables integer;token text;
begin
 if jsonb_typeof(w) is distinct from 'object' or coalesce(w->>'canonicalWordId','')!~'^[a-f0-9-]{36}$' or coalesce(w->>'baseCanonicalWordId','')!~'^[a-f0-9-]{36}$'
  or nullif(w->>'senseId','') is null or nullif(w->>'baseSenseId','') is null or nullif(w->>'relationshipId','') is null or nullif(w->>'familyKey','') is null or nullif(w->>'approvalRef','') is null
  or w->>'partOfSpeech' is distinct from 'noun' or w->>'basePartOfSpeech' is distinct from 'noun'
  or coalesce(w->>'meaningActivity','') not in ('match_only','transformation') or jsonb_typeof(w->'singularSortEligible') is distinct from 'boolean'
  or coalesce(w->>'word','')!~'^[a-z]+(-[a-z]+)*$' or coalesce(w->>'base','')!~'^[a-z]+(-[a-z]+)*$'
  or w->>'word' is distinct from (w->>'base')||'s' or w->>'base' ~ '(s|sh|ch|x|z|[^aeiou]y)$'
  or w#>>'{facts,senseId}' is distinct from w->>'senseId' or w#>>'{baseFacts,senseId}' is distinct from w->>'baseSenseId' then return false;end if;
 for f,spelling in select w->'facts',w->>'word' union all select w->'baseFacts',w->>'base' loop
  syllables:=(f#>>'{pronunciation,spokenSyllableCount}')::integer;
  if nullif(f->>'meaning','') is null or nullif(f#>>'{pronunciation,id}','') is null or coalesce(f#>>'{pronunciation,ipa}','') not like '%ˈ%'
   or replace(f->>'spokenDivisions','·','') is distinct from spelling or syllables not between 1 and 20
   or cardinality(string_to_array(f->>'spokenDivisions','·'))<>syllables
   or cardinality(string_to_array(f#>>'{pronunciation,stressPattern}','-'))<>syllables
   or exists(select 1 from unnest(string_to_array(f#>>'{pronunciation,stressPattern}','-')) s where s not in ('primary','secondary','unstressed'))
   or jsonb_typeof(f->'parts') is distinct from 'array' or jsonb_array_length(f->'parts')<1
   or jsonb_typeof(f->'joins') is distinct from 'array' or jsonb_array_length(f->'joins')<>jsonb_array_length(f->'parts')-1
   or jsonb_typeof(f->'transformations') is distinct from 'array' or nullif(f->>'wordSum','') is null
   or exists(select 1 from jsonb_array_elements(f->'parts') part where nullif(part->>'id','') is null or nullif(part->>'sourceText','') is null or nullif(part->>'surfaceText','') is null or nullif(btrim(part->>'gloss'),'') is null or part->>'kind' not in ('base','root','prefix','suffix','connector')) then return false;end if;
  token:=(regexp_split_to_array(lower(f->>'dictationSentence'),'\s+'))[(f->>'dictationTargetTokenIndex')::integer+1];
  if regexp_replace(token,'^[^a-z]+|[^a-z]+$','','g') is distinct from spelling then return false;end if;
 end loop;
 return true;
exception when others then return false;end $$;
create function public.adle_plural_s_word_current_v1(w jsonb,p_environment text) returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
 select p_environment='staging' and public.adle_plural_s_word_valid_v1(w)
 and public.adle_ed_dictionary_facts_current_v1((w->>'canonicalWordId')::uuid,w->>'word',w->'facts')
 and public.adle_ed_dictionary_facts_current_v1((w->>'baseCanonicalWordId')::uuid,w->>'base',w->'baseFacts')
 and exists(select 1 from public.teaching_dictionary_plural_form_versions r join public.teaching_dictionary_plural_s_choices c on c.relationship_id=r.id
  where r.id=(w->>'relationshipId')::uuid and r.canonical_word_id=(w->>'canonicalWordId')::uuid and r.sense_id=w->>'senseId'
   and r.base_word_id=(w->>'baseCanonicalWordId')::uuid and r.base_sense_id=w->>'baseSenseId' and r.family_key=w->>'familyKey'
   and r.word_facts=w->'facts' and r.base_facts=w->'baseFacts' and c.environment_key=p_environment
   and c.meaning_activity=w->>'meaningActivity' and c.singular_sort_eligible=(w->>'singularSortEligible')::boolean and 'plural-choice:'||c.id::text=w->>'approvalRef')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'canonicalWordId')::uuid and s->>'id'=w->>'senseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_reviewed_sense_sets ss,lateral jsonb_array_elements(ss.sense_set->'senses') s where ss.canonical_word_id=(w->>'baseCanonicalWordId')::uuid and s->>'id'=w->>'baseSenseId' and s->>'partOfSpeech'='noun')
 and exists(select 1 from public.teaching_dictionary_effective_lesson_sense_bindings b where b.environment_key=p_environment and b.canonical_word_id=(w->>'canonicalWordId')::uuid and b.micro_skill_key='D4_INF_PLURALS_S' and b.sense_id=w->>'senseId')
 and not exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=p_environment and e.canonical_word_id=(w->>'canonicalWordId')::uuid and e.micro_skill_key='D4_INF_PLURALS_S')
 and not exists(select 1 from public.teaching_dictionary_pair_latest_decisions d where d.environment_key=p_environment and d.canonical_word_id=(w->>'canonicalWordId')::uuid and d.micro_skill_key='D4_INF_PLURALS_S' and d.action='deassign');
$$;
create function public.adle_plural_s_snapshot_valid_v3(p jsonb) returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare l jsonb:=p#>'{payload,resolvedLesson}';n integer;activity_row jsonb;q jsonb;w jsonb;pair jsonb;key text;
begin
 if jsonb_typeof(l) is distinct from 'object' or jsonb_typeof(l->'words') is distinct from 'array' or jsonb_typeof(l->'targets') is distinct from 'array' then return false;end if;
 n:=jsonb_array_length(l->'targets');
 if p->>'snapshotSchemaVersion' is distinct from '3' or p#>>'{route,routeId}' is distinct from 'plural_s_word_lab' or p#>>'{route,routeVersion}' is distinct from 'v1'
  or p#>>'{recipe,recipeKey}' is distinct from 'plural_s_word_lab' or p#>>'{recipe,recipeVersion}' is distinct from 'v1'
  or p#>>'{payload,kind}' is distinct from 'plural_s_lesson_v1' or p#>>'{payload,version}' is distinct from '1' or p#>>'{runtime,adapterKey}' is distinct from 'plural_s_v1' or p#>>'{runtime,rendererKey}' is distinct from 'plural_s_guided'
  or l->>'authority' is distinct from 'reviewed_content' or l->>'routeKey' is distinct from 'plural_s_word_lab:v1' or l->>'routeId' is distinct from 'plural_s_word_lab' or l->>'microSkillKey' is distinct from 'D4_INF_PLURALS_S' or p#>>'{taxonomy,microSkillKey}' is distinct from l->>'microSkillKey'
  or l->>'teachingContentVersion' is distinct from 'plural_s_reading_v1' or coalesce(l->>'practiceDate','')!~'^\d{4}-\d{2}-\d{2}$' or nullif(l->>'assignmentKey','') is null or coalesce(l->>'contentFingerprint','')!~'^[a-f0-9]{64}$'
  or n not between 1 and 6 or jsonb_array_length(l->'words')<>6 or (select count(distinct x->>'canonicalWordId') from jsonb_array_elements(l->'words') x)<>6 or (select count(distinct x->>'word') from jsonb_array_elements(l->'words') x)<>6
  or (select count(distinct x->>'learningItemId') from jsonb_array_elements(l->'targets') x)<>n or (select count(*) from jsonb_array_elements(l->'words') x where x->>'learningItemId' is not null)<>n
  or exists(select 1 from jsonb_array_elements(l->'words') x where not public.adle_plural_s_word_valid_v1(x))
  or exists(select 1 from jsonb_array_elements(l->'targets') t where not exists(select 1 from jsonb_array_elements(l->'words') x where x->>'canonicalWordId'=t->>'canonicalWordId' and x->>'senseId'=t->>'senseId' and x->>'learningItemId'=t->>'learningItemId'))
  or p#>>'{assignment,itemCount}' is distinct from '23' or public.adle_ing_snapshot_json_sha256_v1(p#-'{provenance,sourceFingerprint}') is distinct from p#>>'{provenance,sourceFingerprint}'
  or jsonb_array_length(p->'activities')<>22 or jsonb_array_length(l#>'{teaching,pages}')<>4 or jsonb_array_length(l#>'{teaching,meetWords,words}')<>6
 then return false;end if;
 for activity_row in select value from jsonb_array_elements(p->'activities') loop
  if concat(activity_row#>>'{canonical,concept}','.',activity_row#>>'{canonical,mode}','@',activity_row#>>'{canonical,contractVersion}') not in ('INTRODUCTION.teaching_page@1','MEANING_SORT.meaning@1','MEANING_MATCH.singular_to_plural@1','BALLOON_POP.untimed_sentence_choice@1','COVER_CHECK.whole_word@1','DICTATION.whole_sentence@1','LESSON_REFLECTION.standard_lesson_reflection@1') then return false;end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='BALLOON_POP')<>6 or (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='COVER_CHECK')<>6 or (select count(*) from jsonb_array_elements(p->'activities') a where a#>>'{canonical,concept}'='DICTATION')<>6 then return false;end if;
 for w in select value from jsonb_array_elements(l->'words') loop
  key:=(w->>'canonicalWordId')||':'||(w->>'senseId');
  select a#>'{payload,question}' into strict q from jsonb_array_elements(p->'activities') a where a->>'activityId'='archery:'||(w->>'canonicalWordId');
  if q->>'id' is distinct from key or q->>'answer' is distinct from w->>'word' or jsonb_array_length(q->'choices')<>3 or (select count(distinct x) from jsonb_array_elements_text(q->'choices') x)<>3
   or not (q->'choices')?&(array[w->>'word',(w->>'base')||chr(39)||'s',(w->>'base')||'es'])
   or q->'choiceIds' is distinct from (select jsonb_agg(key||':'||x order by ordinality) from jsonb_array_elements_text(q->'choices') with ordinality t(x,ordinality)) then return false;end if;
  if not exists(select 1 from jsonb_array_elements(p->'activities') a where a->>'activityId'='cover:'||(w->>'canonicalWordId') and a#>>'{payload,word}'=w->>'word' and a#>>'{payload,canonicalWordId}'=w->>'canonicalWordId')
   or not exists(select 1 from jsonb_array_elements(p->'activities') a where a->>'activityId'='dictation:'||(w->>'canonicalWordId') and a#>>'{payload,senseId}'=w->>'senseId' and a#>>'{payload,sentence}'=w#>>'{facts,dictationSentence}' and a#>>'{payload,audioText}'=w#>>'{facts,dictationSentence}' and a#>>'{payload,targetTokenIndex}'=w#>>'{facts,dictationTargetTokenIndex}' and a#>>'{payload,pronunciationId}'=w#>>'{facts,pronunciation,id}')
  then return false;end if;
  select x into strict pair from jsonb_array_elements(p->'activities') a,lateral jsonb_array_elements(a#>'{payload,pairs}') x where a->>'activityId'='plural-match' and x->>'pairId'=key;
  if pair#>>'{singular,wordId}' is distinct from w->>'baseCanonicalWordId' or pair#>>'{singular,senseId}' is distinct from w->>'baseSenseId' or pair#>>'{singular,word}' is distinct from w->>'base' or pair#>>'{plural,wordId}' is distinct from w->>'canonicalWordId' or pair#>>'{plural,senseId}' is distinct from w->>'senseId' or pair#>>'{plural,word}' is distinct from w->>'word' then return false;end if;
 end loop;
 return (select count(*)=23 and count(*)=count(distinct b->>'sourceEntityId') from jsonb_array_elements(p->'activities') a,lateral jsonb_array_elements(a->'itemBindings') b);
exception when others then return false;end $$;
create function public.adle_plural_s_progress_valid_v1(s jsonb,l jsonb) returns boolean language plpgsql stable set search_path=public,pg_temp as $$
declare ids jsonb;destinations jsonb;expected jsonb;r jsonb;prior jsonb;answer jsonb;item jsonb;word jsonb;key text;value jsonb;choice text;correct boolean;sorted boolean;matched boolean;archery boolean;covered boolean;dictated boolean;stage integer;idx integer:=0;
begin
 select jsonb_agg((w->>'canonicalWordId')||':'||(w->>'senseId') order by ordinality) into ids from jsonb_array_elements(l->'words') with ordinality t(w,ordinality);
 if jsonb_typeof(s) is distinct from 'object' or s->>'version' is distinct from '1' or s->>'runId' is distinct from l->>'assignmentKey' or s->>'source' is distinct from l->>'contentFingerprint' or s->>'date' is distinct from l->>'practiceDate' or s->'ids' is distinct from ids
  or jsonb_typeof(s->'finished') is distinct from 'boolean' or s->>'finishCount' is distinct from (case when s->>'finished'='true' then '1' else '0' end)
  or coalesce(s->>'revision','')!~'^\d+$' or coalesce(s->>'page','')!~'^\d+$' or (s->>'page')::integer>4
  or coalesce(s->>'stage','') not in ('teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection')
  or coalesce(s->>'coverIndex','')!~'^[0-5]$' or coalesce(s->>'dictationIndex','')!~'^[0-5]$'
  or jsonb_typeof(s->'reflection') is distinct from 'string' or length(s->>'reflection')>2000
  or jsonb_typeof(s->'archery') is distinct from 'array' or jsonb_array_length(s->'archery') not between 1 and 1000
  or (s->>'archeryPass')::integer is distinct from jsonb_array_length(s->'archery')-1
  or jsonb_typeof(s#>'{sort,placements}') is distinct from 'object' or jsonb_typeof(s#>'{sort,firstChoices}') is distinct from 'object' or jsonb_typeof(s#>'{sort,misses}') is distinct from 'object'
  or jsonb_typeof(s#>'{match,connected}') is distinct from 'array' or jsonb_typeof(s#>'{match,misses}') is distinct from 'object'
  or jsonb_typeof(s->'coverAttempts') is distinct from 'object' or jsonb_typeof(s->'coverStates') is distinct from 'object' or jsonb_typeof(s->'dictationAttempts') is distinct from 'object' or jsonb_typeof(s->'drafts') is distinct from 'object' then return false;end if;
 select jsonb_object_agg('plural:'||(w->>'canonicalWordId')||':'||(w->>'senseId'),'plural') into destinations from jsonb_array_elements(l->'words') w;
 destinations:=destinations||coalesce((select jsonb_object_agg('singular:'||base_id||':'||base_sense,'singular') from (
  select base_id,base_sense,min(ordinality) ord from (
   select w->>'baseCanonicalWordId' base_id,w->>'baseSenseId' base_sense,ordinality from jsonb_array_elements(l->'words') with ordinality t(w,ordinality) where w->>'singularSortEligible'='true'
  ) candidates group by base_id,base_sense order by ord limit 3
 ) selected),'{}'::jsonb);
 for key,value in select * from jsonb_each(s#>'{sort,firstChoices}') loop
  if not destinations?key or value#>>'{}' not in ('singular','plural') then return false;end if;
 end loop;
 for key,value in select * from jsonb_each(s#>'{sort,placements}') loop
  if destinations->key is distinct from value or not(s#>'{sort,firstChoices}')?key then return false;end if;
 end loop;
 for key,value in select * from jsonb_each(s#>'{sort,misses}') loop if not destinations?key or (value#>>'{}')!~'^\d+$' then return false;end if;end loop;
 if (select count(*) from jsonb_array_elements(s#>'{match,connected}'))<>(select count(distinct x) from jsonb_array_elements(s#>'{match,connected}') x)
  or exists(select 1 from jsonb_array_elements_text(s#>'{match,connected}') x where not ids?x) then return false;end if;
 for key,value in select * from jsonb_each(s#>'{match,misses}') loop if not ids?key or (value#>>'{}')!~'^\d+$' then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'coverAttempts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(btrim(value#>>'{}')) not between 1 and 100 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'coverStates') loop if not ids?key or value->>'state' not in ('look','cover','write','check') or jsonb_typeof(value->'attempt') is distinct from 'string' or length(value->>'attempt')>100 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'dictationAttempts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(btrim(value#>>'{}')) not between 1 and 2000 then return false;end if;end loop;
 for key,value in select * from jsonb_each(s->'drafts') loop if not ids?key or jsonb_typeof(value)<>'string' or length(value#>>'{}')>2000 then return false;end if;end loop;
 expected:=ids;
 for r in select x from jsonb_array_elements(s->'archery') x loop
  if idx>0 and prior->>'phase' is distinct from 'complete' then return false;end if;
  if jsonb_array_length(expected)<1 or jsonb_typeof(r->'roundOrder') is distinct from 'array' or jsonb_typeof(r->'answers') is distinct from 'object' or coalesce(r->>'roundIndex','')!~'^\d+$' then return false;end if;
  if r->>'phase'='ready' then
   if r->>'roundIndex'<>'0' or r->'roundOrder'<>'[]'::jsonb or r->'answers'<>'{}'::jsonb then return false;end if;
  else
   if coalesce(r->>'phase','') not in ('active','complete') or not(r->'roundOrder')@>expected or not expected@>(r->'roundOrder')
    or jsonb_array_length(r->'roundOrder')<>jsonb_array_length(expected) or (select count(distinct x) from jsonb_array_elements(r->'roundOrder') x)<>jsonb_array_length(expected)
    or (r->>'roundIndex')::integer>jsonb_array_length(expected) or (select count(*) from jsonb_each(r->'answers'))<>(r->>'roundIndex')::integer
    or ((r->>'phase'='complete')<>((r->>'roundIndex')::integer=jsonb_array_length(expected))) then return false;end if;
   for item in select x from jsonb_array_elements(r->'roundOrder') with ordinality t(x,ordinality) where ordinality<=(r->>'roundIndex')::integer loop
    key:=item#>>'{}';answer:=r->'answers'->key;
    select w into strict word from jsonb_array_elements(l->'words') w where (w->>'canonicalWordId')||':'||(w->>'senseId')=key;
    choice:=answer->>'selectedChoiceId';correct:=choice=key||':'||(word->>'word');
    if jsonb_typeof(answer->'correct') is distinct from 'boolean' or (answer->>'correct')::boolean is distinct from correct
     or choice not in (key||':'||(word->>'word'),key||':'||(word->>'base')||chr(39)||'s',key||':'||(word->>'base')||'es') then return false;end if;
   end loop;
  end if;
  select coalesce(jsonb_agg(x order by ordinality),'[]'::jsonb) into expected from jsonb_array_elements(r->'roundOrder') with ordinality t(x,ordinality) where r->'answers'->(x#>>'{}')->>'correct'='false';
  prior:=r;idx:=idx+1;
 end loop;
 sorted:=(select bool_and(s#>'{sort,placements}'->entry.key=entry.value) from jsonb_each(destinations) entry);
 matched:=jsonb_array_length(s#>'{match,connected}')=6;
 archery:=prior->>'phase'='complete' and not exists(select 1 from jsonb_array_elements_text(ids) k where not exists(select 1 from jsonb_array_elements(s->'archery') round where round->'answers'->k->>'correct'='true'));
 covered:=(select count(*) from jsonb_each(s->'coverAttempts'))=6;dictated:=(select count(*) from jsonb_each(s->'dictationAttempts'))=6;
 stage:=array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],s->>'stage');
 if stage>2 and sorted is distinct from true or stage>3 and not matched or stage>4 and archery is distinct from true or stage>5 and not covered or stage>6 and not dictated then return false;end if;
 return s->>'finished'='false' or (stage=7 and sorted and matched and archery and covered and dictated and length(btrim(s->>'reflection'))>0 and (s->>'date')::date<=(current_timestamp at time zone 'Europe/London')::date);
exception when others then return false;end $$;
create function public.guard_plural_s_checkpoint_v1() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare snapshot jsonb;l jsonb;s jsonb:=new.checkpoint_payload->'state';old_state jsonb;k text;v jsonb;prior_round jsonb;current_round jsonb;ordinal integer;status text;
begin
 select compiled_lesson_snapshot,daily_assignments.status into snapshot,status from public.daily_assignments where id=new.daily_assignment_id;
 if snapshot#>>'{route,routeId}' is distinct from 'plural_s_word_lab' then return new;end if;
 l:=snapshot#>'{payload,resolvedLesson}';
 if new.adapter_key is distinct from 'plural_s_v1' or new.checkpoint_schema_version is distinct from 'plural_s_progress_v1' or new.lesson_snapshot_fingerprint is distinct from snapshot#>>'{provenance,sourceFingerprint}' or not public.adle_plural_s_progress_valid_v1(s,l)
  or (s->>'finished'='true' and status<>'completed' and current_setting('app.adle_lesson_finish_timing',true) is distinct from 'ADLE_LESSON_FINISH_DAY_V1') then raise exception 'PLURAL_CHECKPOINT_CONTRACT_INVALID';end if;
 if tg_op='UPDATE' then
  old_state:=old.checkpoint_payload->'state';
  if old_state->>'finished'='true' and old.checkpoint_payload is distinct from new.checkpoint_payload then raise exception 'PLURAL_COMPLETED_CHECKPOINT_LOCKED';end if;
  for k,v in select * from jsonb_each(old_state->'coverAttempts') loop if s->'coverAttempts'->k is distinct from v then raise exception 'PLURAL_FIRST_COVER_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state->'dictationAttempts') loop if s->'dictationAttempts'->k is distinct from v then raise exception 'PLURAL_FIRST_DICTATION_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,firstChoices}') loop if s#>'{sort,firstChoices}'->k is distinct from v then raise exception 'PLURAL_FIRST_SORT_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,placements}') loop if s#>'{sort,placements}'->k is distinct from v then raise exception 'PLURAL_SORT_PLACEMENT_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{sort,misses}') loop if coalesce((s#>'{sort,misses}'->>k)::integer,0)<(v#>>'{}')::integer then raise exception 'PLURAL_SORT_MISSES_LOCKED';end if;end loop;
  for k,v in select * from jsonb_each(old_state#>'{match,misses}') loop if coalesce((s#>'{match,misses}'->>k)::integer,0)<(v#>>'{}')::integer then raise exception 'PLURAL_MATCH_MISSES_LOCKED';end if;end loop;
  if not(s#>'{match,connected}')@>(old_state#>'{match,connected}') or jsonb_array_length(s->'archery')<jsonb_array_length(old_state->'archery') or (s->>'coverIndex')::integer<(old_state->>'coverIndex')::integer or (s->>'dictationIndex')::integer<(old_state->>'dictationIndex')::integer
   or array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],s->>'stage')<array_position(array['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'],old_state->>'stage') then raise exception 'PLURAL_COMPLETED_GUIDED_ANSWERS_LOCKED';end if;
  for prior_round,ordinal in select x,ordinality::integer-1 from jsonb_array_elements(old_state->'archery') with ordinality t(x,ordinality) loop
   current_round:=s->'archery'->ordinal;
   if prior_round->>'phase'<>'ready' and current_round->'roundOrder' is distinct from prior_round->'roundOrder' or prior_round->>'phase'='complete' and current_round is distinct from prior_round then raise exception 'PLURAL_ARCHERY_ROUND_LOCKED';end if;
   for k,v in select * from jsonb_each(prior_round->'answers') loop if current_round->'answers'->k is distinct from v then raise exception 'PLURAL_FIRST_ARCHERY_ANSWER_LOCKED';end if;end loop;
  end loop;
 end if;
 return new;
end $$;
create trigger plural_s_checkpoint_answer_lock before insert or update on public.adle_specialist_stage_checkpoints for each row execute function public.guard_plural_s_checkpoint_v1();

do $migration$
declare definition text;witness text:='when ''irregular_past_word_lab'' then public.adle_irregular_past_snapshot_valid_v3(p_snapshot)';
begin
 select pg_get_functiondef('public.adle_lesson_snapshot_is_structurally_valid(jsonb)'::regprocedure) into definition;
 if position('when ''plural_s_word_lab''' in definition)=0 then
  if position(witness in definition)=0 then raise exception 'PLURAL_SNAPSHOT_DISPATCH_WITNESS_CHANGED';end if;
  execute replace(definition,witness,witness||E'\n when ''plural_s_word_lab'' then public.adle_plural_s_snapshot_valid_v3(p_snapshot)');
 end if;
end $migration$;

create or replace function public.publish_adle_plural_s_package_v1(p_package jsonb,p_package_file_sha256 text,p_published_by text)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare m jsonb:=p_package->'manifest'; a jsonb; s jsonb; d jsonb; w jsonb; aid uuid; rid uuid; fp text; sha text;
begin
  if jsonb_typeof(p_package) is distinct from 'object' or p_package->>'schemaVersion'<>'1' or p_package->>'activation'<>'inactive'
    or nullif(btrim(p_published_by),'') is null or coalesce(p_package_file_sha256,'')!~'^[a-f0-9]{64}$' or public.adle_generic_snapshot_json_sha256_v1(p_package) is distinct from p_package_file_sha256
    or public.adle_generic_snapshot_json_sha256_v1(p_package-'packageSha256')<>p_package->>'packageSha256'
    or m#>>'{route,routeId}'<>'plural_s_word_lab' or m#>>'{route,routeVersion}'<>'v1'
    or m#>>'{route,activationRouteKey}'<>'plural_s_word_lab:v1' or m#>>'{route,payloadVersion}'<>'1'
    or jsonb_typeof(m->'approvalRefs') is distinct from 'array' or jsonb_array_length(m->'approvalRefs')<1
    or jsonb_typeof(m->'microSkills') is distinct from 'array' or jsonb_array_length(m->'microSkills')<>1
    or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(m->'microSkills'))<>1
    or jsonb_typeof(p_package->'authorities') is distinct from 'array' or jsonb_array_length(p_package->'authorities')<>3
    or (select count(distinct (value->>'authorityType',value#>>'{semanticProjection,microSkillKey}')) from jsonb_array_elements(p_package->'authorities'))<>3
    then raise exception 'ed package invalid'; end if;
  for a in select value from jsonb_array_elements(p_package->'authorities') loop
    fp:=public.adle_generic_snapshot_json_sha256_v1(a->'semanticProjection');
    if a->>'semanticFingerprint'<>fp or a->>'schemaVersion'<>'1' or a->>'authorityType' not in ('plural_s_word_members','teaching_content','teaching_dictionary_closure') then raise exception 'ed dependency invalid'; end if;
    if a->>'authorityType'='plural_s_word_members' then
      if jsonb_typeof(a#>'{semanticProjection,words}') is distinct from 'array' or jsonb_array_length(a#>'{semanticProjection,words}')<6
        or (select count(distinct value->>'canonicalWordId') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}')
        or (select count(distinct value->>'word') from jsonb_array_elements(a#>'{semanticProjection,words}'))<>jsonb_array_length(a#>'{semanticProjection,words}') then raise exception 'ed approved pool incomplete'; end if;
      for w in select value from jsonb_array_elements(a#>'{semanticProjection,words}') loop
        if not public.adle_plural_s_word_current_v1(w,'staging') then raise exception 'past selected canonical facts, relationship, choices or binding changed';end if;
      end loop;
    end if;
    if a->>'authorityType'='teaching_content' and a->'semanticProjection' is distinct from '{"schemaVersion":1,"microSkillKey":"D4_INF_PLURALS_S","teachingVersion":1,"readingContentVersion":"plural_s_reading_v1","stageSequence":["teaching","sort","match","archery","cover","dictation","reflection"],"reflectionPrompt":"What will help you remember how to make these nouns plural?"}'::jsonb then raise exception 'PLURAL_CODED_TEACHING_VERSION_REQUIRED';end if;
    insert into public.adle_curriculum_dependency_authorities(authority_key,authority_type,schema_version,source_classification,manifest_file_sha256,authority_manifest,authority_manifest_sha256,semantic_projection,semantic_fingerprint,source_provenance,approval_refs,published_by)
    values(a->>'authorityKey',a->>'authorityType',1,'mixed_governed_sources',p_package_file_sha256,a,public.adle_canonical_json_sha256_v1(a),a->'semanticProjection',fp,jsonb_build_object('packageSha256',p_package->>'packageSha256'),m->'approvalRefs',p_published_by)
    on conflict(authority_type,authority_key) do nothing returning id into aid;
    if aid is null then select id into aid from public.adle_curriculum_dependency_authorities where authority_key=a->>'authorityKey' and authority_type=a->>'authorityType' and semantic_projection=a->'semanticProjection' and manifest_file_sha256=p_package_file_sha256; if aid is null then raise exception 'ed immutable authority conflict'; end if; end if;
    aid:=null;
  end loop;
  select value into strict a from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_dictionary_closure';
  select value into strict d from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='plural_s_word_members';
  select value into strict s from jsonb_array_elements(p_package->'authorities') where value->>'authorityType'='teaching_content';
  if a#>>'{semanticProjection,capability}' is distinct from 'plural_s_selected_noun_word_and_sentence_audio' or a#>'{semanticProjection,words}' is distinct from (select jsonb_agg(jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseSenseId',closure.member->'baseSenseId','baseFacts',closure.member->'baseFacts') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)) then raise exception 'past exact canonical closure required';end if;
  sha:=public.adle_canonical_json_sha256_v1(m); fp:=public.adle_canonical_json_sha256_v1(m->'microSkills');
  insert into public.adle_curriculum_release_manifests(release_key,schema_version,manifest_file_sha256,manifest_payload,release_manifest_sha256,dependency_fingerprint,route_id,route_version,activation_route_key,payload_version,approval_refs,published_by)
  values(m->>'releaseKey',2,p_package_file_sha256,m,sha,fp,'plural_s_word_lab','v1','plural_s_word_lab:v1',1,m->'approvalRefs',p_published_by)
  on conflict(release_key) do nothing returning id into rid;
  if rid is null then select id into rid from public.adle_curriculum_release_manifests where release_key=m->>'releaseKey' and manifest_payload=m and manifest_file_sha256=p_package_file_sha256; if rid is null then raise exception 'ed immutable release conflict'; end if; return rid; end if;
  for s in select value from jsonb_array_elements(m->'microSkills') loop
    if s->>'microSkillKey' is distinct from 'D4_INF_PLURALS_S'
      or (select array_agg(value->>'authorityType' order by ordinality) from jsonb_array_elements(s->'dependencies') with ordinality)<>array['plural_s_word_members','teaching_content','teaching_dictionary_closure'] then raise exception 'ed exact dependencies required'; end if;
    for d in select value from jsonb_array_elements(s->'dependencies') loop
      select id into strict aid from public.adle_curriculum_dependency_authorities where authority_type=d->>'authorityType' and authority_key=d->>'authorityKey' and schema_version=1 and semantic_fingerprint=d->>'semanticFingerprint' and semantic_projection->>'microSkillKey'=s->>'microSkillKey';
      insert into public.adle_curriculum_release_dependencies(release_manifest_id,micro_skill_key,authority_type,authority_key,authority_schema_version,semantic_fingerprint,authority_id)
      values(rid,s->>'microSkillKey',d->>'authorityType',d->>'authorityKey',1,d->>'semanticFingerprint',aid);
    end loop;
  end loop;
  return rid;
end; $$;


create or replace function public.assert_adle_plural_s_assignment_v1(p_snapshot jsonb,p_metadata jsonb,p_items jsonb,p_child uuid,p_parent uuid)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare w jsonb; t jsonb; r public.adle_route_activation_revisions%rowtype; members jsonb;
begin
  if not public.adle_plural_s_snapshot_valid_v3(p_snapshot) or not public.adle_lesson_route_metadata_is_valid_v2(p_metadata)
    or p_metadata#>>'{route,routeId}' is distinct from 'plural_s_word_lab'
    or jsonb_array_length(p_items)<>(p_snapshot#>>'{assignment,itemCount}')::integer then raise exception 'ed assignment contract invalid'; end if;
  select * into strict r from public.adle_route_activation_revisions where id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid;
  if r.route_id<>'plural_s_word_lab' or r.route_version<>'v1' or r.micro_skill_key<>p_snapshot#>>'{taxonomy,microSkillKey}'
    or not public.adle_release_activation_allows_child_v2(r.id,p_child)
    or not public.adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,p_metadata#>>'{curriculumRelease,releaseManifestSha256}',p_metadata#>>'{curriculumRelease,dependencyFingerprint}') then raise exception 'ed activation changed'; end if;
  select jsonb_agg(member.value) into members from public.adle_curriculum_release_dependencies d
    join public.adle_curriculum_dependency_authorities a on a.id=d.authority_id,
    lateral jsonb_array_elements(a.semantic_projection->'words') member
    where d.release_manifest_id=r.release_manifest_id and d.authority_type='plural_s_word_members';
  if members is null then raise exception 'past published pool missing';end if;
  for w in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,words}') loop
    if not exists(select 1 from jsonb_array_elements(members) member where member.value-'learningItemId'=w-'learningItemId'
      or exists(select 1 from jsonb_array_elements(coalesce(member.value->'meaningVariants','[]')) variant where variant.value-'learningItemId'=w-'learningItemId')) then raise exception 'ed selected word outside release';end if;
  end loop;
  if r.environment_key is distinct from 'staging' or p_snapshot#>>'{payload,resolvedLesson,teachingContentVersion}' is distinct from 'plural_s_reading_v1' or not exists(select 1 from public.children c where c.id=p_child and c.parent_user_id=p_parent and not c.is_archived) then raise exception 'PLURAL_ASSIGNMENT_SCOPE_INVALID';end if;
  for t in select value from jsonb_array_elements(p_snapshot#>'{payload,resolvedLesson,targets}') loop
    if not exists(select 1 from public.adle_learning_items where id=(t->>'learningItemId')::uuid and child_id=p_child and canonical_word_id=(t->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_S' and row_status='active' and item_status in ('pending','pending_reteach')) then raise exception 'ed target lineage unavailable';end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_items) i where i.value->>'childId'<>p_child::text or i.value->>'parentUserId'<>p_parent::text or i.value->>'sourceType'<>'adle_composer')
    or exists(with bindings as(select a.value activity,b.value binding from jsonb_array_elements(p_snapshot->'activities') a,jsonb_array_elements(a.value->'itemBindings') b)
      select 1 from bindings full join jsonb_array_elements(p_items) i on i.value->>'sourceEntityId'=bindings.binding->>'sourceEntityId'
      where i.value is null or bindings.binding is null or i.value->>'position'<>bindings.binding->>'position' or i.value#>>'{promptData,pluralActivityId}'<>bindings.activity->>'activityId') then raise exception 'ed item binding mismatch'; end if;
end; $$;

create or replace function public.append_adle_plural_s_stage_r6(p_daily_assignment_id uuid,p_snapshot jsonb,p_items jsonb,p_intakes jsonb,p_lesson_route_metadata jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype;
begin
  select * into strict h from public.daily_assignments where id=p_daily_assignment_id for update;
  if p_intakes<>'[]'::jsonb then raise exception 'ed companion practice cannot create needs'; end if;
  if h.compiled_lesson_snapshot is null then perform public.assert_adle_plural_s_assignment_v1(p_snapshot,p_lesson_route_metadata,p_items,h.child_id,h.parent_user_id); end if;
  return public.append_adle_specialist_stage_r6(p_daily_assignment_id,p_snapshot,p_items,p_intakes,p_lesson_route_metadata);
end; $$;

create or replace function public.persist_adle_plural_s_daily_plan_v3(p_parent_user_id uuid,p_child_id uuid,p_plan_date date,p_header jsonb,p_items jsonb,p_intakes jsonb,p_snapshot jsonb)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare id uuid; previous jsonb; i jsonb;
begin
  if p_intakes<>'[]'::jsonb or p_header->>'childId'<>p_child_id::text or p_header->>'parentUserId'<>p_parent_user_id::text or p_header->>'assignmentDate'<>p_plan_date::text
    or not exists(select 1 from public.children where children.id=p_child_id and parent_user_id=p_parent_user_id and not coalesce(is_archived,false)) then raise exception 'ed ownership invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child_id::text||':'||p_plan_date::text||':ADLE Daily Plan',0));
  select daily_assignments.id,compiled_lesson_snapshot into id,previous from public.daily_assignments where child_id=p_child_id and parent_user_id=p_parent_user_id and assignment_date=p_plan_date and title='ADLE Daily Plan';
  if id is not null then if previous#>>'{provenance,sourceFingerprint}' is distinct from p_snapshot#>>'{provenance,sourceFingerprint}' then raise exception 'ed idempotency conflict'; end if; return id; end if;
  perform public.assert_adle_plural_s_assignment_v1(p_snapshot,p_header->'lessonRouteMetadata',p_items,p_child_id,p_parent_user_id);
  insert into public.daily_assignments(child_id,parent_user_id,assignment_date,title,status,target_words,review_words,assignment_generation_source,lesson_route_metadata,compiled_lesson_snapshot)
  values(p_child_id,p_parent_user_id,p_plan_date,'ADLE Daily Plan','pending',array(select jsonb_array_elements_text(p_header->'targetWords')),array[]::text[],'adle_composer_v1',p_header->'lessonRouteMetadata',p_snapshot) returning daily_assignments.id into id;
  for i in select value from jsonb_array_elements(p_items) loop
    insert into public.assignment_items(daily_assignment_id,child_id,parent_user_id,domain_module,item_type,source_type,source_entity_id,template_key,target_word,position,status,prompt_data,metadata)
    values(id,p_child_id,p_parent_user_id,'spelling',i->>'itemType','adle_composer',i->>'sourceEntityId',i->>'templateKey',i->>'targetWord',(i->>'position')::integer,'ready',i->'promptData',i->'metadata');
  end loop;
  return id;
end; $$;



create function public.adle_plural_s_issued_finish_authority_v1(p_metadata jsonb,p_child uuid)
returns boolean language sql stable security invoker set search_path=public,pg_temp as $$
 select p_child is not null
 and public.adle_incomplete_assignment_runtime_policy_v2((p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid)='allow_existing'
 and exists(select 1 from public.adle_route_activation_revisions issued
   join public.adle_curriculum_release_manifests release on release.id=issued.release_manifest_id
   where issued.id=(p_metadata#>>'{curriculumRelease,activationRevisionId}')::uuid
    and issued.release_manifest_id=(p_metadata#>>'{curriculumRelease,releaseManifestId}')::uuid
    and issued.release_manifest_sha256=p_metadata#>>'{curriculumRelease,releaseManifestSha256}'
    and issued.dependency_fingerprint=p_metadata#>>'{curriculumRelease,dependencyFingerprint}'
    and release.release_manifest_sha256=issued.release_manifest_sha256 and release.dependency_fingerprint=issued.dependency_fingerprint
    and issued.environment_key='staging' and issued.route_id='plural_s_word_lab' and issued.route_version='v1'
    and issued.activation_route_key='plural_s_word_lab:v1' and issued.micro_skill_key='D4_INF_PLURALS_S'
    and issued.activation_status='enabled' and issued.readiness_report->>'schemaVersion'='1'
    and issued.readiness_report->>'emergencyDisableAvailable'='true'
    and ((issued.readiness_report#>>'{scope,kind}'='child_allowlist'
        and jsonb_typeof(issued.readiness_report#>'{scope,childIds}')='array'
        and issued.readiness_report#>'{scope,childIds}' ? p_child::text)));
$$;
revoke all on function public.adle_plural_s_issued_finish_authority_v1(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.adle_plural_s_issued_finish_authority_v1(jsonb,uuid) to service_role;

create or replace function public.complete_adle_plural_s_finish_day_v1(
 p_parent_user_id uuid,p_child_id uuid,p_assignment_id uuid,p_plan_date date,p_source_ref text,
 p_assignment_item_ids uuid[],p_attempts jsonb,p_partitions jsonb,p_reflection jsonb,p_expected_completed_on date
) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare h public.daily_assignments%rowtype; lesson jsonb; state jsonb; part jsonb; completion jsonb; target jsonb; word jsonb; row jsonb;
 skill text; skill_source text; word_id uuid; bundle_id uuid; schedule_id uuid; committed_at timestamptz:=timezone('utc',now());n integer; expected integer;
begin
 select * into strict h from public.daily_assignments where id=p_assignment_id and parent_user_id=p_parent_user_id and child_id=p_child_id and assignment_date=p_plan_date for update;
 if not public.adle_plural_s_snapshot_valid_v3(h.compiled_lesson_snapshot) then raise exception 'ed Finish snapshot invalid';end if;
 lesson:=h.compiled_lesson_snapshot#>'{payload,resolvedLesson}';n:=(h.compiled_lesson_snapshot#>>'{assignment,itemCount}')::integer;
  select checkpoint_payload->'state' into strict state from public.adle_specialist_stage_checkpoints where daily_assignment_id=p_assignment_id for update;
 if not public.adle_plural_s_progress_valid_v1(jsonb_set(jsonb_set(state,'{finished}','true'),'{finishCount}','1'),lesson) then raise exception 'PLURAL_FINISH_TASKS_INCOMPLETE';end if;
 if p_plan_date>(clock_timestamp() at time zone 'Europe/London')::date then raise exception 'PLURAL_FUTURE_LESSON_CANNOT_FINISH';end if;
 -- Adapt frozen compound meaning keys to the common ledger's canonical IDs.
 state:=state||jsonb_build_object('stageId',state->'stage','sorted',true,
  'connected',(select jsonb_agg(member->'canonicalWordId') from jsonb_array_elements(lesson->'words') member),
  'dictationChecked',(select jsonb_agg(member->'canonicalWordId') from jsonb_array_elements(lesson->'words') member),
  'coverAttempts',(select jsonb_object_agg(member->>'canonicalWordId',state->'coverAttempts'->((member->>'canonicalWordId')||':'||(member->>'senseId'))) from jsonb_array_elements(lesson->'words') member),
  'dictationValues',(select jsonb_object_agg(member->>'canonicalWordId',state->'dictationAttempts'->((member->>'canonicalWordId')||':'||(member->>'senseId'))) from jsonb_array_elements(lesson->'words') member));
 if p_source_ref is distinct from 'lesson:'||p_child_id||':'||p_plan_date||':plural_s'
  or state->>'stageId' is distinct from 'reflection' or char_length(btrim(coalesce(state->>'reflection',''))) not between 1 and 2000
  or state->>'reflection' is distinct from p_reflection->>'reflectionText' or p_reflection->>'promptText' is distinct from lesson->>'reflectionPrompt'
  or jsonb_array_length(state->'connected')<>6 or (select count(distinct value) from jsonb_array_elements_text(state->'connected'))<>6 or state->>'sorted' is distinct from 'true' or (select count(*) from jsonb_each(state->'coverAttempts'))<>6
  or jsonb_array_length(state->'dictationChecked')<>6 or (select count(*) from jsonb_each(state->'dictationValues'))<>6
  or array_length(p_assignment_item_ids,1)<>n or (select count(distinct id) from unnest(p_assignment_item_ids) id)<>n
  or (select count(*) from public.assignment_items where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids))<>n
  or jsonb_array_length(p_attempts)<>n-1 or (select count(distinct value->>'assignmentItemId') from jsonb_array_elements(p_attempts))<>n-1
  or (select count(distinct value->>'microSkillKey') from jsonb_array_elements(p_partitions))<>jsonb_array_length(p_partitions)
  or jsonb_array_length(p_partitions)<>1 then raise exception 'ed Finish incomplete';end if;
 if h.status='completed' then return jsonb_build_object('status','already_completed');end if;
 if p_expected_completed_on is distinct from (clock_timestamp() at time zone 'Europe/London')::date then raise exception 'ADLE_LESSON_FINISH_DAY_CHANGED_REPLAN';end if;
 perform set_config('app.adle_lesson_finish_timing','ADLE_LESSON_FINISH_DAY_V1',true);
 perform set_config('app.adle_lesson_finish_day',p_expected_completed_on::text,true);
 perform set_config('app.adle_lesson_allow_partial_rebase','false',true);
 if not public.adle_plural_s_issued_finish_authority_v1(h.lesson_route_metadata,p_child_id) then raise exception 'ed Finish activation changed';end if;
 for word in select value from jsonb_array_elements(lesson->'words') loop
  if nullif(btrim(state->'coverAttempts'->>(word->>'canonicalWordId')),'') is null or nullif(btrim(state->'dictationValues'->>(word->>'canonicalWordId')),'') is null or not (state->'connected')?(word->>'canonicalWordId') or not (state->'dictationChecked')?(word->>'canonicalWordId') then raise exception 'past word tasks incomplete';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p_attempts) e left join public.assignment_items i on i.id=(e.value->>'assignmentItemId')::uuid
  where i.id is null or i.daily_assignment_id<>p_assignment_id or e.value->>'childId' is distinct from p_child_id::text
   or e.value->>'parentUserId' is distinct from p_parent_user_id::text or e.value->>'dailyAssignmentId' is distinct from p_assignment_id::text
   or e.value->>'canonicalWordId' is distinct from i.metadata->>'canonicalWordId' or e.value->>'microSkillKey' is distinct from i.metadata->>'microSkillKey'
   or e.value->>'sourceRef' not like p_source_ref||'%'
   or (e.value->>'attemptKind'='lesson_production' and e.value->>'attemptText' is distinct from state->'coverAttempts'->>(i.metadata->>'canonicalWordId'))
   or (e.value->>'attemptKind'='lesson_dictation' and e.value->>'attemptText' is distinct from state->'dictationValues'->>(i.metadata->>'canonicalWordId'))) then raise exception 'ed attempt lineage mismatch';end if;
 for target in select value from jsonb_array_elements(lesson->'targets') loop
  perform 1 from public.adle_learning_items where id=(target->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(target->>'canonicalWordId')::uuid and micro_skill_key='D4_INF_PLURALS_S' and row_status='active' and item_status in ('pending','pending_reteach','in_lesson') for update;
  if not found then raise exception 'ed target lineage changed';end if;
 end loop;
 for part in select value from jsonb_array_elements(p_partitions) loop
  skill:=part->>'microSkillKey';skill_source:=p_source_ref||':'||skill;completion:=part->'completion';
  select count(*) into expected from jsonb_array_elements(lesson->'targets') t where skill='D4_INF_PLURALS_S';
  if expected=0 or part->>'sourceRef' is distinct from skill_source or jsonb_array_length(completion->'taughtEvents')<>expected
   or exists(select 1 from jsonb_array_elements(completion->'taughtEvents') e where e.value->>'sourceRef' is distinct from skill_source or not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_S'))
   or exists(select 1 from jsonb_array_elements(completion->'itemTransitions') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'learningItemId'=e.value->>'learningItemId' and t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_S'))
   or exists(select 1 from jsonb_array_elements(completion->'scheduleWords') e where not exists(select 1 from jsonb_array_elements(lesson->'targets') t where t.value->>'canonicalWordId'=e.value->>'canonicalWordId' and skill='D4_INF_PLURALS_S')) then raise exception 'ed partition target mismatch';end if;
  if completion->'bundle'<>'null'::jsonb then
   bundle_id:=(completion#>>'{bundle,bundleId}')::uuid;
   insert into public.adle_review_bundles(id,child_id,source_ref,interval_index,next_due_on,schedule_policy_version,bundle_status,row_status)
    values(bundle_id,p_child_id,skill_source,(completion#>>'{bundle,intervalIndex}')::integer,(completion#>>'{bundle,nextDueOn}')::date,completion#>>'{bundle,schedulePolicyVersion}',completion#>>'{bundle,bundleStatus}','active');
  else bundle_id:=null;end if;
  for row in select value from jsonb_array_elements(completion->'scheduleWords') loop
   word_id:=(row->>'canonicalWordId')::uuid;
   if exists(select 1 from public.adle_review_schedule_words where child_id=p_child_id and canonical_word_id=word_id and row_status='active') then raise exception 'ed schedule changed; refresh and retry';end if;
   insert into public.adle_review_schedule_words(child_id,canonical_word_id,bundle_id,membership_status,catch_up_stage,next_retest_due_on,failed_review_on,pre_retirement_check_due_on,last_28_day_review_on,reteach_cycle_count,taught_on,row_status)
    values(p_child_id,word_id,bundle_id,row->>'membershipStatus',(row->>'catchUpStage')::integer,nullif(row->>'nextRetestDueOn','')::date,nullif(row->>'failedReviewOn','')::date,nullif(row->>'preRetirementCheckDueOn','')::date,nullif(row->>'last28DayReviewOn','')::date,(row->>'reteachCycleCount')::integer,(row->>'taughtOn')::date,'active') returning id into schedule_id;
   insert into public.adle_review_schedule_word_routes(schedule_word_id,learning_item_id,micro_skill_key,attached_on,attachment_ordinal,row_status)
    select schedule_id,item.id,item.micro_skill_key,(row->>'taughtOn')::date,1,'active' from public.adle_learning_items item join public.assignment_items ai on ai.daily_assignment_id=p_assignment_id and ai.metadata->>'sectionKey'='lesson_production' and ai.metadata->>'adleLearningItemRef'=item.id::text
     where item.child_id=p_child_id and item.canonical_word_id=word_id and item.micro_skill_key=skill and item.row_status='active';
   if not found then raise exception 'ed schedule lost learner lineage';end if;
  end loop;
  insert into public.adle_taught_word_history(child_id,canonical_word_id,event_kind,occurred_on,source_ref,row_status,attempt_text)
   select p_child_id,(value->>'canonicalWordId')::uuid,value->>'eventKind',(value->>'occurredOn')::date,skill_source,'active',value->>'attemptText' from jsonb_array_elements(completion->'taughtEvents') on conflict do nothing;
  for row in select value from jsonb_array_elements(completion->'itemTransitions') loop
   update public.adle_learning_items set item_status=row->>'itemStatus',reteach_priority=(row->>'reteachPriority')::boolean,ejected_on=nullif(row->>'ejectedOn','')::date,row_status=row->>'rowStatus',updated_at=committed_at
    where id=(row->>'learningItemId')::uuid and child_id=p_child_id and canonical_word_id=(row->>'canonicalWordId')::uuid and micro_skill_key=skill;
   if not found then raise exception 'ed learning-item identity changed';end if;
  end loop;
 end loop;
 insert into public.adle_assignment_attempt_events(child_id,parent_user_id,daily_assignment_id,assignment_item_id,canonical_word_id,micro_skill_key,section_key,template_key,target_word,attempt_text,is_correct,attempt_kind,evidence_class,source_ref)
  select (value->>'childId')::uuid,(value->>'parentUserId')::uuid,(value->>'dailyAssignmentId')::uuid,(value->>'assignmentItemId')::uuid,nullif(value->>'canonicalWordId','')::uuid,nullif(value->>'microSkillKey',''),value->>'sectionKey',nullif(value->>'templateKey',''),nullif(value->>'targetWord',''),value->>'attemptText',nullif(value->>'isCorrect','')::boolean,value->>'attemptKind',value->>'evidenceClass',value->>'sourceRef' from jsonb_array_elements(p_attempts) on conflict(assignment_item_id,attempt_kind,source_ref) do nothing;
 insert into public.adle_assignment_attempt_event_routes(attempt_event_id,learning_item_id,micro_skill_key)
  select event.id,(item.metadata->>'adleLearningItemRef')::uuid,item.metadata->>'microSkillKey' from public.adle_assignment_attempt_events event join public.assignment_items item on item.id=event.assignment_item_id
   where event.daily_assignment_id=p_assignment_id and item.daily_assignment_id=p_assignment_id and nullif(item.metadata->>'adleLearningItemRef','') is not null and event.attempt_kind in ('lesson_production','lesson_dictation') on conflict(attempt_event_id,learning_item_id) do nothing;
 insert into public.adle_child_learning_reflections(child_id,parent_user_id,daily_assignment_id,micro_skill_key,content_version,prompt_key,prompt_text,reflection_text,updated_at)
  values(p_child_id,p_parent_user_id,p_assignment_id,lesson->>'microSkillKey','plural_s_word_lab:v1','plural:shared:reflection:v1',lesson->>'reflectionPrompt',btrim(state->>'reflection'),committed_at) on conflict(daily_assignment_id,prompt_key) do nothing;
 update public.assignment_items set status='completed' where daily_assignment_id=p_assignment_id and id=any(p_assignment_item_ids);
 update public.adle_specialist_stage_checkpoints set checkpoint_payload=jsonb_set(jsonb_set(checkpoint_payload,'{state,finished}','true'),'{state,finishCount}','1'),completed_at=committed_at where daily_assignment_id=p_assignment_id;
 update public.daily_assignments set status='completed' where id=p_assignment_id;
 return jsonb_build_object('status','completed','committedAt',committed_at);
end; $$;
revoke all on function public.complete_adle_plural_s_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) from public,anon,authenticated;
grant execute on function public.complete_adle_plural_s_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date) to service_role;


create or replace function public.publish_activate_adle_plural_s_staging_v1(p_package jsonb,p_package_file_sha256 text,p_expected_heads jsonb,p_readiness_report jsonb,p_actor uuid)
returns uuid language plpgsql security invoker set search_path=public,extensions,pg_temp as $$
declare release_id uuid;release_sha text;skill text;head uuid;existing public.adle_route_activation_revisions%rowtype;
begin
 if jsonb_typeof(p_expected_heads) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_expected_heads))<>1 or not p_expected_heads ?& array['D4_INF_PLURALS_S']
  or p_readiness_report#>>'{scope,kind}' is distinct from 'child_allowlist' or jsonb_array_length(p_readiness_report#>'{scope,childIds}')<1
  or p_readiness_report->>'schemaVersion' is distinct from '1' or p_readiness_report->>'emergencyDisableAvailable' is distinct from 'true'
  or exists(select 1 from jsonb_array_elements_text(p_readiness_report#>'{scope,childIds}') c where not exists(select 1 from public.children child where child.id=c::uuid and child.parent_user_id=p_actor and not child.is_archived)) then raise exception 'ed staging scope invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended('staging:plural_s_word_lab:v1:shared',0));
 release_id:=public.publish_adle_plural_s_package_v1(p_package,p_package_file_sha256,p_actor::text);
 select release_manifest_sha256 into strict release_sha from public.adle_curriculum_release_manifests where id=release_id;
 foreach skill in array array['D4_INF_PLURALS_S'] loop
  select current_revision_id into head from public.adle_route_activation_heads where environment_key='staging' and route_id='plural_s_word_lab' and route_version='v1' and micro_skill_key=skill for update;
  if head is not null then select * into strict existing from public.adle_route_activation_revisions where id=head;end if;
  if head is distinct from (p_expected_heads->>skill)::uuid and not(head is not null and existing.release_manifest_id=release_id and existing.activation_status='enabled' and existing.readiness_report=p_readiness_report) then raise exception 'ed shared activation changed; review the current preview';end if;
  perform public.set_adle_route_activation_revision_v2(release_sha,skill,'staging','enabled','allow_existing',p_readiness_report,head,p_actor::text,'Publish reviewed regular plural lesson on staging');
 end loop;
 return release_id;
end; $$;
revoke all on function public.publish_activate_adle_plural_s_staging_v1(jsonb,text,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.publish_activate_adle_plural_s_staging_v1(jsonb,text,jsonb,jsonb,uuid) to service_role;

revoke all on function public.publish_adle_plural_s_package_v1(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.publish_adle_plural_s_package_v1(jsonb,text,text) to service_role;
revoke all on function public.assert_adle_plural_s_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid) from public,anon,authenticated;
grant execute on function public.assert_adle_plural_s_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid) to service_role;
revoke all on function public.append_adle_plural_s_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.append_adle_plural_s_stage_r6(uuid,jsonb,jsonb,jsonb,jsonb) to service_role;
revoke all on function public.persist_adle_plural_s_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.persist_adle_plural_s_daily_plan_v3(uuid,uuid,date,jsonb,jsonb,jsonb,jsonb) to service_role;


revoke all on function public.adle_plural_s_word_valid_v1(jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_s_word_valid_v1(jsonb) to service_role;

revoke all on function public.adle_plural_s_word_current_v1(jsonb,text) from public,anon,authenticated;
grant execute on function public.adle_plural_s_word_current_v1(jsonb,text) to service_role;

revoke all on function public.adle_plural_s_snapshot_valid_v3(jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_s_snapshot_valid_v3(jsonb) to service_role;

revoke all on function public.adle_plural_s_progress_valid_v1(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.adle_plural_s_progress_valid_v1(jsonb,jsonb) to service_role;

revoke all on function public.guard_plural_s_checkpoint_v1() from public,anon,authenticated;
grant execute on function public.guard_plural_s_checkpoint_v1() to service_role;

notify pgrst,'reload schema';
commit;
