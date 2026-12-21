begin;
do $migration$
declare body text; witness text := 'or not members @> p_snapshot#>''{payload,resolvedLesson,balloonPool}'' or not members <@ p_snapshot#>''{payload,resolvedLesson,balloonPool}''';
begin
 select pg_get_functiondef('public.assert_adle_ed_sounds_assignment_v1(jsonb,jsonb,jsonb,uuid,uuid)'::regprocedure) into body;
 if position(witness in body)=0 then raise exception 'ed assignment containment witness changed';end if;
 execute replace(body,witness,'or not (members @> (p_snapshot#>''{payload,resolvedLesson,balloonPool}'')) or not (members <@ (p_snapshot#>''{payload,resolvedLesson,balloonPool}''))');
end;
$migration$;
commit;
