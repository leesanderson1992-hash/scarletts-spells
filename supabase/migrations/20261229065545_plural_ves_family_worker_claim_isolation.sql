-- Protect the owner-approved -ves native family context from older workers.
begin;
do $guard$ begin if md5(pg_get_functiondef('public.claim_dictionary_family_dependencies'::regproc)) not in ('360a2fdc382e1aa2c55e12cc99809575','a7cd35bed57596478126a4f1e1e71cb8') then raise exception 'VES_FAMILY_CLAIM_PREIMAGE_CHANGED: claim_dictionary_family_dependencies';end if;end $guard$;
CREATE OR REPLACE FUNCTION public.claim_dictionary_family_dependencies(p_environment text, p_limit integer DEFAULT 10, p_base text DEFAULT NULL::text)
 RETURNS SETOF teaching_dictionary_family_dependencies
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  update public.teaching_dictionary_family_dependencies d set lease_until=now()+interval '3 minutes',checked_at=now()
  where id in(select waiting.id from public.teaching_dictionary_family_dependencies waiting
    where waiting.micro_skill_key<>'D4_INF_PLURALS_VES' and environment_key=p_environment and (lease_until is null or lease_until<now())
      and (p_base is null or base_form=p_base)
      and (checked_at is null
        or exists(select 1 from public.teaching_dictionary_reviewed_sense_sets s
          where s.canonical_word_id=waiting.canonical_word_id and s.reviewed_at>waiting.checked_at)
        or exists(select 1 from public.teaching_dictionary_sense_morphology_events m
          where m.canonical_word_id=waiting.canonical_word_id and m.sense_id=waiting.sense_id and m.reviewed_at>waiting.checked_at)
        or exists(select 1 from public.teaching_dictionary_sense_family_membership_events m
          where m.canonical_word_id=waiting.canonical_word_id and m.sense_id=waiting.sense_id and m.reviewed_at>waiting.checked_at)
        or (status<>'ready' and (p_base is not null or status='error'
          or (waiting.lease_until is not null and waiting.lease_until<now())
          or exists(select 1 from public.canonical_teaching_dictionary_lexical_base_families f
            left join public.teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=f.canonical_base_word_id
            where f.base_lemma=waiting.base_form and f.base_kind=waiting.base_kind and f.review_status='approved'
              and greatest(f.created_at,coalesce(f.reviewed_at,f.created_at),coalesce(s.reviewed_at,f.created_at))>waiting.checked_at))))
    order by checked_at nulls first,id limit least(greatest(p_limit,1),20) for update skip locked)
  returning d.*;
$function$
;
CREATE OR REPLACE FUNCTION public.claim_plural_ves_family_dependencies(p_environment text, p_limit integer DEFAULT 10, p_base text DEFAULT NULL::text)
 RETURNS SETOF teaching_dictionary_family_dependencies
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  update public.teaching_dictionary_family_dependencies d set lease_until=now()+interval '3 minutes',checked_at=now()
  where id in(select waiting.id from public.teaching_dictionary_family_dependencies waiting
    where waiting.micro_skill_key='D4_INF_PLURALS_VES' and environment_key=p_environment and (lease_until is null or lease_until<now())
      and (p_base is null or base_form=p_base)
      and (checked_at is null
        or exists(select 1 from public.teaching_dictionary_reviewed_sense_sets s
          where s.canonical_word_id=waiting.canonical_word_id and s.reviewed_at>waiting.checked_at)
        or exists(select 1 from public.teaching_dictionary_sense_morphology_events m
          where m.canonical_word_id=waiting.canonical_word_id and m.sense_id=waiting.sense_id and m.reviewed_at>waiting.checked_at)
        or exists(select 1 from public.teaching_dictionary_sense_family_membership_events m
          where m.canonical_word_id=waiting.canonical_word_id and m.sense_id=waiting.sense_id and m.reviewed_at>waiting.checked_at)
        or (status<>'ready' and (p_base is not null or status='error'
          or (waiting.lease_until is not null and waiting.lease_until<now())
          or exists(select 1 from public.canonical_teaching_dictionary_lexical_base_families f
            left join public.teaching_dictionary_reviewed_sense_sets s on s.canonical_word_id=f.canonical_base_word_id
            where f.base_lemma=waiting.base_form and f.base_kind=waiting.base_kind and f.review_status='approved'
              and greatest(f.created_at,coalesce(f.reviewed_at,f.created_at),coalesce(s.reviewed_at,f.created_at))>waiting.checked_at))))
    order by checked_at nulls first,id limit least(greatest(p_limit,1),20) for update skip locked)
  returning d.*;
$function$
;
revoke all on function public.claim_plural_ves_family_dependencies(text,integer,text) from public,anon,authenticated;
grant execute on function public.claim_plural_ves_family_dependencies(text,integer,text) to service_role;
do $guard$ begin if md5(pg_get_functiondef('public.claim_dictionary_family_dependencies_for_word'::regproc)) not in ('c71f50cf507f6a1c4811067196f02a05','8ab186cbf9157346aaf6214c7c4e539f') then raise exception 'VES_FAMILY_CLAIM_PREIMAGE_CHANGED: claim_dictionary_family_dependencies_for_word';end if;end $guard$;
CREATE OR REPLACE FUNCTION public.claim_dictionary_family_dependencies_for_word(p_environment text, p_word uuid, p_limit integer DEFAULT 20)
 RETURNS SETOF teaching_dictionary_family_dependencies
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  update public.teaching_dictionary_family_dependencies d set lease_until=now()+interval '3 minutes',checked_at=now()
  where id in(select waiting.id from public.teaching_dictionary_family_dependencies waiting
    where waiting.micro_skill_key<>'D4_INF_PLURALS_VES' and environment_key=p_environment and canonical_word_id=p_word and (lease_until is null or lease_until<now())
    order by checked_at nulls first,id limit least(greatest(p_limit,1),20) for update skip locked)
  returning d.*;
$function$
;
CREATE OR REPLACE FUNCTION public.claim_plural_ves_family_dependencies_for_word(p_environment text, p_word uuid, p_limit integer DEFAULT 20)
 RETURNS SETOF teaching_dictionary_family_dependencies
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  update public.teaching_dictionary_family_dependencies d set lease_until=now()+interval '3 minutes',checked_at=now()
  where id in(select waiting.id from public.teaching_dictionary_family_dependencies waiting
    where waiting.micro_skill_key='D4_INF_PLURALS_VES' and environment_key=p_environment and canonical_word_id=p_word and (lease_until is null or lease_until<now())
    order by checked_at nulls first,id limit least(greatest(p_limit,1),20) for update skip locked)
  returning d.*;
$function$
;
revoke all on function public.claim_plural_ves_family_dependencies_for_word(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.claim_plural_ves_family_dependencies_for_word(text,uuid,integer) to service_role;
notify pgrst,'reload schema';
commit;
