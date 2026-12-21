-- New lessons contain six words; immutable four-word assignments remain valid.
do $$
declare definition text; witness text;
begin
 select pg_get_functiondef('public.adle_ed_sounds_snapshot_valid_v3(jsonb)'::regprocedure) into definition;
 witness:='n not between 1 and 4';
 if position(witness in definition)=0 then raise exception 'ed snapshot target-count witness changed';end if;
 definition:=replace(definition,witness,'n not between 1 and jsonb_array_length(l->''words'')');
 definition:=replace(definition,'jsonb_array_length(l->''words'')<>4','jsonb_array_length(l->''words'') not in (4,6)');
 definition:=replace(definition,'jsonb_array_elements(l->''words''))<>4','jsonb_array_elements(l->''words''))<>jsonb_array_length(l->''words'')');
 execute definition;
 select pg_get_functiondef('public.complete_adle_ed_sounds_finish_day_v1(uuid,uuid,uuid,date,text,uuid[],jsonb,jsonb,jsonb,date)'::regprocedure) into definition;
 witness:='jsonb_each(state->''coverAttempts''))<>4';
 if position(witness in definition)=0 then raise exception 'ed Finish count witness changed';end if;
 definition:=replace(definition,witness,'jsonb_each(state->''coverAttempts''))<>jsonb_array_length(lesson->''words'')');
 definition:=replace(definition,'jsonb_array_length(state->''dictationChecked'')<>4','jsonb_array_length(state->''dictationChecked'')<>jsonb_array_length(lesson->''words'')');
 definition:=replace(definition,'jsonb_each(state->''dictationValues''))<>4','jsonb_each(state->''dictationValues''))<>jsonb_array_length(lesson->''words'')');
 execute definition;
end; $$;
