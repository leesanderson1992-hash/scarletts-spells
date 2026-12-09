begin;

-- Only the service-owned canonical suffix wrapper may prepare an approved,
-- disabled first profile. Ordinary launches and every prefix retain their gate.
do $migration$
declare body text;
old_gate text := $old$    select id,source_row_hash into v_profile,v_hash from public.canonical_teaching_dictionary_suffix_profiles
      where micro_skill_key=p_micro_skill_key and row_status='active' and production_enabled=true for update;$old$;
new_gate text := $new$    select id,source_row_hash into v_profile,v_hash from public.canonical_teaching_dictionary_suffix_profiles
      where micro_skill_key=p_micro_skill_key and row_status='active'
        and (production_enabled=true or (id=p_expected_profile
          and review_status='approved_for_first_exposure'
          and current_setting('app.teaching_dictionary_canonical_suffix_scope',true)=p_micro_skill_key||':'||p_expected_profile::text)) for update;$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_lesson_v2(text,text,uuid[],uuid,text,text,uuid,jsonb)'::regprocedure) into body;
  if position(new_gate in body)=0 then
    if (length(body)-length(replace(body,old_gate,'')))/length(old_gate)<>1 then
      raise exception 'TEACHING_SUFFIX_FIRST_PUBLICATION_GATE_CHANGED';
    end if;
    execute replace(body,old_gate,new_gate);
  end if;
end $migration$;

-- Enable only the successfully published replacement. The independent
-- per-skill deployment flag still holds learner activation. Previous profile
-- flags and per-version rollback metadata retain their actual original values.
do $migration$
declare body text;
old_tail text := $old$  perform set_config('app.teaching_dictionary_canonical_suffix_scope',coalesce(previous_scope,''),true);
  return result;$old$;
new_tail text := $new$  update public.canonical_teaching_dictionary_suffix_profiles set production_enabled=true,updated_at=now()
    where id=(select published_profile_id from public.teaching_dictionary_lesson_launches
      where id=result and micro_skill_key=p_micro_skill_key and route_id='dynamic_affix_word_lab')
      and row_status='active' and review_status='approved_for_first_exposure';
  if not found then raise exception 'TEACHING_SUFFIX_FIRST_PUBLICATION_HEAD_CHANGED'; end if;
  perform set_config('app.teaching_dictionary_canonical_suffix_scope',coalesce(previous_scope,''),true);
  return result;$new$;
begin
  select pg_get_functiondef('public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)'::regprocedure) into body;
  if position(new_tail in body)=0 then
    if (length(body)-length(replace(body,old_tail,'')))/length(old_tail)<>1 then
      raise exception 'TEACHING_SUFFIX_FIRST_PUBLICATION_WRAPPER_CHANGED';
    end if;
    execute replace(body,old_tail,new_tail);
  end if;
end $migration$;
notify pgrst,'reload schema';
commit;
