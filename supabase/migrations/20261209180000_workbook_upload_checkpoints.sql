begin;

-- A word's canonical facts and upload checkpoint commit together. Completed
-- checkpoints are actor/file/lesson scoped; retries never replay old facts.
create table if not exists public.teaching_dictionary_workbook_checkpoints (
  request_id uuid primary key,
  reviewed_by uuid not null references auth.users(id),
  file_hash text not null check(file_hash ~ '^[a-f0-9]{64}$'),
  micro_skill_key text not null,
  word_key text not null,
  canonical_word_id uuid not null references public.canonical_teaching_dictionary_words(id),
  completed_result jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(reviewed_by,file_hash,micro_skill_key,word_key)
);
alter table public.teaching_dictionary_workbook_checkpoints enable row level security;
revoke all on public.teaching_dictionary_workbook_checkpoints from public,anon,authenticated;
grant select,update on public.teaching_dictionary_workbook_checkpoints to service_role;

create or replace function public.save_teaching_dictionary_workbook_checkpoint(
  p_request_id uuid,p_file_hash text,p_word_key text,
  p_word_id uuid,p_display_word text,p_expected_reviewed_at text,
  p_sense_set jsonb,p_analyses jsonb,p_actor uuid,p_source_reference text,
  p_environment text,p_skill text,p_dependencies jsonb,p_divisions text
) returns uuid language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare saved public.teaching_dictionary_workbook_checkpoints%rowtype; word_id uuid;
begin
  if p_actor is null or p_request_id is null or p_file_hash !~ '^[a-f0-9]{64}$'
    or p_file_hash is null or nullif(p_word_key,'') is null then
    raise exception 'WORKBOOK_CHECKPOINT_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('workbook-checkpoint:'||p_request_id::text,0));
  select * into saved from public.teaching_dictionary_workbook_checkpoints where request_id=p_request_id;
  if found then
    if saved.reviewed_by<>p_actor or saved.file_hash<>p_file_hash or saved.micro_skill_key<>p_skill or saved.word_key<>p_word_key
      then raise exception 'WORKBOOK_CHECKPOINT_CONFLICT'; end if;
    return saved.canonical_word_id;
  end if;
  word_id:=public.import_teaching_dictionary_partial_review(p_request_id,p_word_id,p_display_word,p_expected_reviewed_at,
    p_sense_set,p_analyses,p_actor,p_source_reference,p_environment,p_skill,p_dependencies);
  if nullif(btrim(p_divisions),'') is not null then
    perform public.review_dictionary_written_divisions(word_id,p_divisions,p_actor);
  end if;
  insert into public.teaching_dictionary_workbook_checkpoints
    (request_id,reviewed_by,file_hash,micro_skill_key,word_key,canonical_word_id)
    values(p_request_id,p_actor,p_file_hash,p_skill,p_word_key,word_id);
  return word_id;
end $$;
revoke all on function public.save_teaching_dictionary_workbook_checkpoint(uuid,text,text,uuid,text,text,jsonb,jsonb,uuid,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.save_teaching_dictionary_workbook_checkpoint(uuid,text,text,uuid,text,text,jsonb,jsonb,uuid,text,text,text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
