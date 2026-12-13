begin;
-- Editable lesson decisions are separate from shared facts and frozen publications.
create table public.teaching_dictionary_ous_meaning_choices (
  canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
  sense_id text not null check (length(sense_id) between 1 and 200),
  activity text not null check (activity in ('meaning_change', 'meaning_match')),
  revision uuid not null default gen_random_uuid(),
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now(),
  primary key (canonical_word_id, sense_id)
);
alter table public.teaching_dictionary_ous_meaning_choices enable row level security;
revoke all on public.teaching_dictionary_ous_meaning_choices from public, anon, authenticated;
grant select, insert, update on public.teaching_dictionary_ous_meaning_choices to service_role;
create function public.save_teaching_dictionary_ous_meaning_choice(
  p_word_id uuid, p_sense_id text, p_activity text, p_expected_revision uuid, p_actor uuid
) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.teaching_dictionary_ous_meaning_choices%rowtype;
begin
  if p_actor is null or p_activity not in ('meaning_change', 'meaning_match') or p_activity is null
    or p_sense_id is null or length(p_sense_id) not between 1 and 200 then
    raise exception 'TEACHING_MEANING_ACTIVITY_INVALID';
  end if;
  -- Serialise first insert as well as updates. Replaying the same workbook is a no-op.
  perform pg_advisory_xact_lock(hashtextextended('ous-meaning:' || p_word_id::text || ':' || p_sense_id, 0));
  select * into v_row from public.teaching_dictionary_ous_meaning_choices
    where canonical_word_id = p_word_id and sense_id = p_sense_id for update;
  if found then
    if v_row.activity = p_activity then return v_row.revision; end if;
    if p_expected_revision is distinct from v_row.revision then
      raise exception 'TEACHING_MEANING_ACTIVITY_CHANGED';
    end if;
    update public.teaching_dictionary_ous_meaning_choices
      set activity = p_activity, revision = gen_random_uuid(), reviewed_by = p_actor, reviewed_at = now()
      where canonical_word_id = p_word_id and sense_id = p_sense_id returning revision into v_row.revision;
  else
    if p_expected_revision is not null then raise exception 'TEACHING_MEANING_ACTIVITY_CHANGED'; end if;
    insert into public.teaching_dictionary_ous_meaning_choices(canonical_word_id, sense_id, activity, reviewed_by)
      values (p_word_id, p_sense_id, p_activity, p_actor) returning revision into v_row.revision;
  end if;
  return v_row.revision;
end;
$$;
revoke all on function public.save_teaching_dictionary_ous_meaning_choice(uuid,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.save_teaching_dictionary_ous_meaning_choice(uuid,text,text,uuid,uuid) to service_role;
notify pgrst, 'reload schema';
commit;
