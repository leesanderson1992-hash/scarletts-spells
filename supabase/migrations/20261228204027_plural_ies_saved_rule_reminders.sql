-- Staging-only plural -ies saved reminders. Preserve issued lessons and other routes.
do $guard$ begin if md5(pg_get_functiondef('adle_plural_ies_build_valid_v1(jsonb,jsonb)'::regprocedure))<>'19ba9eee299b6d49453e93bbd741b72a' then raise exception 'PLURAL_IES_REMINDER_SOURCE_CHANGED';end if;end $guard$;
CREATE OR REPLACE FUNCTION public.adle_plural_ies_build_valid_v1(s jsonb, l jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
 declare b jsonb:=s->'build';words jsonb:=public.adle_plural_ies_build_words_v1(l);ids jsonb;w jsonb;k text;board jsonb;spelling text;attempts jsonb;
 begin
 select jsonb_agg((w->>'canonicalWordId')||':'||(w->>'senseId')) into ids from jsonb_array_elements(words) w;
 if jsonb_typeof(b) is distinct from 'object' or coalesce(b->>'index','')!~'^[0-5]$' or (b->>'index')::int>=jsonb_array_length(words) or jsonb_typeof(b->'completed') is distinct from 'array' or jsonb_typeof(b->'boards') is distinct from 'object' or (select count(distinct a) from jsonb_array_elements(b->'completed') a)<>jsonb_array_length(b->'completed') or not ids@>(b->'completed') then return false;end if;
 for k,board in select * from jsonb_each(b->'boards') loop
 select value into w from jsonb_array_elements(words) where (value->>'canonicalWordId')||':'||(value->>'senseId')=k;
 if w is null or not public.adle_plural_ies_board_valid_v1(board,w) then return false;end if;
 if (b->'completed')?k then select lower(string_agg(t->>'letter','' order by ord)) into spelling from jsonb_array_elements(board->'slots') with ordinality slot(id,ord) join lateral jsonb_array_elements(board->'tiles') t on t->>'id'=slot.id#>>'{}';if spelling is distinct from w->>'word' then return false;end if;end if;
 end loop;
 if exists(select 1 from jsonb_array_elements_text(b->'completed') k where not(b->'boards')?k) or exists(select 1 from jsonb_array_elements(words) with ordinality t(w,ord) where ord<=(b->>'index')::int and not(b->'completed')?((w->>'canonicalWordId')||':'||(w->>'senseId'))) then return false;end if;
 if b?'wrongAttempts' and jsonb_typeof(b->'wrongAttempts') is distinct from 'object' then return false;end if;
 for k,attempts in select * from jsonb_each(coalesce(b->'wrongAttempts','{}'::jsonb)) loop
 select value into w from jsonb_array_elements(words) where (value->>'canonicalWordId')||':'||(value->>'senseId')=k;
 if w is null or jsonb_typeof(attempts) is distinct from 'array' or jsonb_array_length(attempts)>2 or exists(select 1 from jsonb_array_elements(attempts) a where jsonb_typeof(a)<>'string' or length(a#>>'{}') not between 1 and 100 or a#>>'{}'=w->>'word') or jsonb_array_length(attempts)=2 and not(b->'completed')?k then return false;end if;
 end loop;
 return s->>'stage' not in ('activity:archery','cover','dictation','reflection') or jsonb_array_length(b->'completed')=jsonb_array_length(words);
 exception when others then return false;end $function$
;
do $guard$ begin if md5(pg_get_functiondef('guard_plural_ies_checkpoint_v1()'::regprocedure))<>'3163861edcf9d763c221c68c061c9e5a' then raise exception 'PLURAL_IES_REMINDER_SOURCE_CHANGED';end if;end $guard$;
CREATE OR REPLACE FUNCTION public.guard_plural_ies_checkpoint_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare snapshot jsonb;l jsonb;s jsonb:=new.checkpoint_payload->'state';old_state jsonb;k text;v jsonb;prior_round jsonb;current_round jsonb;ordinal integer;status text;
begin
 select compiled_lesson_snapshot,daily_assignments.status into snapshot,status from public.daily_assignments where id=new.daily_assignment_id;
 if snapshot#>>'{route,routeId}' is distinct from 'plural_ies_word_lab' then return new;end if;
 l:=snapshot#>'{payload,resolvedLesson}';
 if new.adapter_key is distinct from 'plural_ies_v1' or new.checkpoint_schema_version is distinct from 'plural_ies_progress_v1' or new.lesson_snapshot_fingerprint is distinct from snapshot#>>'{provenance,sourceFingerprint}' or not public.adle_plural_ies_progress_valid_v1(s,l)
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
   or array_position(array['teaching','activity:sort','activity:match','activity:build','activity:archery','cover','dictation','reflection'],s->>'stage')<array_position(array['teaching','activity:sort','activity:match','activity:build','activity:archery','cover','dictation','reflection'],old_state->>'stage') then raise exception 'PLURAL_COMPLETED_GUIDED_ANSWERS_LOCKED';end if;
  for k,v in select * from jsonb_each(coalesce(old_state#>'{build,wrongAttempts}','{}'::jsonb)) loop
   if (select coalesce(jsonb_agg(value order by ord),'[]'::jsonb) from jsonb_array_elements(coalesce(s#>'{build,wrongAttempts}'->k,'[]'::jsonb)) with ordinality a(value,ord) where ord<=jsonb_array_length(v)) is distinct from v then raise exception 'PLURAL_BUILD_FIRST_MISTAKES_LOCKED';end if;
  end loop;
  for k in select jsonb_array_elements_text(old_state#>'{build,completed}') loop if coalesce(s#>'{build,wrongAttempts}'->k,'[]'::jsonb) is distinct from coalesce(old_state#>'{build,wrongAttempts}'->k,'[]'::jsonb) then raise exception 'PLURAL_COMPLETED_BUILD_MISTAKES_LOCKED';end if;end loop;
  if (s#>>'{build,index}')::int<(old_state#>>'{build,index}')::int or not(s#>'{build,completed}')@>(old_state#>'{build,completed}') then raise exception 'PLURAL_BUILD_COMPLETION_LOCKED';end if;
  for k in select jsonb_array_elements_text(old_state#>'{build,completed}') loop if s#>'{build,boards}'->k is distinct from old_state#>'{build,boards}'->k then raise exception 'PLURAL_COMPLETED_BUILD_BOARD_LOCKED';end if;end loop;
  for prior_round,ordinal in select x,ordinality::integer-1 from jsonb_array_elements(old_state->'archery') with ordinality t(x,ordinality) loop
   current_round:=s->'archery'->ordinal;
   if prior_round->>'phase'<>'ready' and current_round->'roundOrder' is distinct from prior_round->'roundOrder' or prior_round->>'phase'='complete' and current_round is distinct from prior_round then raise exception 'PLURAL_ARCHERY_ROUND_LOCKED';end if;
   for k,v in select * from jsonb_each(prior_round->'answers') loop if current_round->'answers'->k is distinct from v then raise exception 'PLURAL_FIRST_ARCHERY_ANSWER_LOCKED';end if;end loop;
  end loop;
 end if;
 return new;
end $function$
;
