begin;

-- A retired family disappears from current choices without deleting the
-- immutable approval records used by historical lessons.
create table public.teaching_dictionary_lexical_family_retirements (
  family_key text primary key,
  revision integer not null,
  request_id uuid not null unique,
  retired_by uuid not null references auth.users(id),
  retired_at timestamptz not null default now(),
  reason text not null check (btrim(reason)<>''),
  source_family jsonb not null,
  foreign key(family_key,revision) references public.canonical_teaching_dictionary_lexical_base_families(family_key,revision)
);
alter table public.teaching_dictionary_lexical_family_retirements enable row level security;
revoke all on public.teaching_dictionary_lexical_family_retirements from public,anon,authenticated;
grant select on public.teaching_dictionary_lexical_family_retirements to service_role;
create trigger lexical_family_retirements_immutable before update or delete
on public.teaching_dictionary_lexical_family_retirements for each row execute function public.reject_writing_fact_update();

create function public.retire_empty_teaching_dictionary_family(p_request uuid,p_family text,p_actor uuid,p_reason text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare f public.canonical_teaching_dictionary_lexical_base_families%rowtype;
begin
  if p_request is null or p_actor is null or not exists(select 1 from auth.users where id=p_actor)
    or nullif(btrim(p_reason),'') is null then raise exception 'FAMILY_RETIRE_REVIEW_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||p_family,0));
  if exists(select 1 from teaching_dictionary_lexical_family_retirements where family_key=p_family) then return; end if;
  select * into f from canonical_teaching_dictionary_lexical_base_families
    where family_key=p_family order by revision desc limit 1 for update;
  if f.family_key is null then raise exception 'FAMILY_RETIRE_FAMILY_REQUIRED'; end if;
  if exists(select 1 from teaching_dictionary_current_sense_family_memberships where family_key=p_family)
    or exists(select 1 from canonical_teaching_dictionary_lexical_base_family_members where family_key=p_family)
    then raise exception 'FAMILY_RETIRE_MOVE_MEMBERS_FIRST'; end if;
  insert into teaching_dictionary_lexical_family_retirements(family_key,revision,request_id,retired_by,reason,source_family)
    values(p_family,f.revision,p_request,p_actor,p_reason,to_jsonb(f));
end $$;
revoke all on function public.retire_empty_teaching_dictionary_family(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.retire_empty_teaching_dictionary_family(uuid,text,uuid,text) to service_role;

do $$
declare body text;
begin
  select pg_get_viewdef('public.teaching_dictionary_families_with_current_meaning'::regclass,true) into body;
  execute 'create or replace view public.teaching_dictionary_families_with_current_meaning as
    select f.family_key,f.revision,f.base_lemma,f.base_part_of_speech,f.base_kind,
      f.canonical_base_word_id,f.canonical_base_sense_id,
      case when r.family_key is null then f.review_status else ''retired''::text end as review_status,
      f.base_meaning,f.canonical_family_key,(f.is_current_family and r.family_key is null) as is_current_family
    from ('||rtrim(body,E';\n ')||') f
    left join public.teaching_dictionary_lexical_family_retirements r on r.family_key=f.family_key';
end $$;

-- Old workbook retries cannot resurrect a deliberately removed family.
do $$
declare body text; marker text:='begin';
begin
  select pg_get_functiondef('public.review_teaching_dictionary_sense_family_membership(uuid,uuid,text,uuid,text,text,text,text,uuid,text)'::regprocedure) into body;
  if position(marker in lower(body))=0 then raise exception 'FAMILY_RETIRE_PREDECESSOR_CHANGED'; end if;
  body:=overlay(body placing $patch$begin
    if p_action='approve' then
      perform pg_advisory_xact_lock(hashtextextended('lexical-family:'||coalesce(
        (select canonical_family_key from public.teaching_dictionary_lexical_family_successions where old_family_key=p_family_key),p_family_key),0));
      if exists(select 1 from public.teaching_dictionary_lexical_family_retirements
        where family_key=p_family_key or family_key=(select canonical_family_key from public.teaching_dictionary_lexical_family_successions where old_family_key=p_family_key))
        then raise exception 'FAMILY_RETIRED_CHOOSE_CURRENT'; end if;
    end if;$patch$
    from position(marker in lower(body)) for length(marker));
  execute body;
end $$;

notify pgrst,'reload schema';
commit;
