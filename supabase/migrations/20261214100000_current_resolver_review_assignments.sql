begin;

-- Confirmed rows derive teaching authority from their exact live mapping.
-- Draft choices and historical source evidence remain separate records.
create view public.spelling_resolution_current_items with (security_invoker=true) as
with assignments as (
select i.id,i.misspelling,i.correction,i.dialect_code,
  case when i.review_status='confirmed' and m.mapping_status in ('active','disabled')
    and m.misspelling_normalized=i.misspelling and m.correct_spelling_normalized=i.correction
    then m.micro_skill_key else i.micro_skill_key end as micro_skill_key,
  i.mapping_id,i.review_status,
  (i.review_status='confirmed' and m.mapping_status='active'
    and m.resolver_visibility_status='visible'
    and m.misspelling_normalized=i.misspelling and m.correct_spelling_normalized=i.correction) is true as resolver_enabled,
  case when i.review_status='confirmed' and m.mapping_status in ('active','disabled')
    and m.misspelling_normalized=i.misspelling and m.correct_spelling_normalized=i.correction
    then greatest(i.updated_at,m.updated_at) else i.updated_at end as updated_at
from public.spelling_resolution_items i
left join public.spelling_canonical_mappings m on m.id=i.mapping_id
)
select a.*,c.skill_family_key,c.skill_cluster_key from assignments a
left join public.micro_skill_catalog c on c.micro_skill_key=a.micro_skill_key;
revoke all on public.spelling_resolution_current_items from public,anon,authenticated;
grant select on public.spelling_resolution_current_items to service_role;

-- Reopening starts with the current approved assignment, even when an old
-- review row predates a curriculum migration. Saving a pending choice does
-- not invoke this trigger and cannot be overwritten by the live mapping.
create function public.spelling_resolution_current_assignment_on_reopen()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if old.review_status='confirmed' and new.review_status='pending'
    and new.micro_skill_key is not distinct from old.micro_skill_key then
    select m.micro_skill_key into new.micro_skill_key
    from public.spelling_canonical_mappings m where m.id=old.mapping_id
      and m.misspelling_normalized=old.misspelling and m.correct_spelling_normalized=old.correction;
    if not found then new.micro_skill_key:=old.micro_skill_key; end if;
  end if;
  return new;
end $$;
create trigger spelling_resolution_current_assignment_on_reopen
before update of review_status on public.spelling_resolution_items
for each row execute function public.spelling_resolution_current_assignment_on_reopen();
revoke all on function public.spelling_resolution_current_assignment_on_reopen() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
