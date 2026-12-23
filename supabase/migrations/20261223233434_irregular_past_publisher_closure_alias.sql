begin;
-- Qualify the closure member; PL/pgSQL also has a loop variable named w.
do $$
declare old text;updated text;
begin
 select pg_get_functiondef('public.publish_adle_irregular_past_package_v1(jsonb,text,text)'::regprocedure) into old;
 updated:=replace(old,
 $before$jsonb_build_object('canonicalWordId',w->'canonicalWordId','senseId',w->'senseId','facts',w->'facts','baseCanonicalWordId',w->'baseCanonicalWordId','baseFacts',w->'baseFacts') order by ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality t(w,ordinality)$before$,
 $after$jsonb_build_object('canonicalWordId',closure.member->'canonicalWordId','senseId',closure.member->'senseId','facts',closure.member->'facts','baseCanonicalWordId',closure.member->'baseCanonicalWordId','baseFacts',closure.member->'baseFacts') order by closure.ordinality) from jsonb_array_elements(d#>'{semanticProjection,words}') with ordinality closure(member,ordinality)$after$);
 if updated=old then raise exception 'PAST_PUBLISHER_CLOSURE_WITNESS_CHANGED';end if;
 execute updated;
end $$;
commit;
