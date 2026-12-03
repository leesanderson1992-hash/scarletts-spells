begin;
-- Route ownership is native Greek. Use its existing exact release verifier at
-- the atomic intake boundary as well as at the application readiness boundary.
do $migration$
declare definition text; signature text; old_list text := '''weak_vowel_word_lab'',''homophone_word_lab'',''ing_endings_word_lab'',''comparative_superlative_word_lab'',''latin_root_word_lab'''; new_list text; branch text;
begin
 new_list:=old_list||',''greek_root_word_lab''';
 signature:='public.adle_release_specialist_intake_ready_v1(uuid,uuid,text,text,text,text,uuid,uuid,text,text)';
 select pg_get_functiondef(to_regprocedure(signature)) into strict definition;
 if position('if p_route_id not in ('||old_list||')' in definition)=0 or position('required_types:=case p_route_id' in definition)=0 then raise exception 'GREEK_INTAKE_GUARD_PREDECESSOR_CHANGED';end if;
 definition:=replace(definition,'if p_route_id not in ('||old_list||')','if p_route_id not in ('||new_list||')');
 branch:=$branch$if p_route_id='greek_root_word_lab' then
    if p_skill<>'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' or exists(select 1 from public.teaching_dictionary_bulk_review_exclusions e where e.environment_key=r.environment_key and e.micro_skill_key=p_skill and e.canonical_word_id=p_word_id) then return false;end if;
    return exists(select 1 from jsonb_array_elements(public.adle_greek_release_context_v1(p_release_id,true)#>'{closure,words}') word
      where word->>'canonicalWordId'=p_word_id::text and word->>'spelling'=w.display_word and word->>'partOfSpeech'<>'root');
  end if;
  required_types:=case p_route_id$branch$;
 definition:=replace(definition,'required_types:=case p_route_id',branch);
 execute definition;
 signature:='public.adle_persist_canonical_intake_r8b_delegate(uuid,uuid,text,uuid,uuid,text,text,text,date,text,text,uuid,uuid,text,text)';
 select pg_get_functiondef(to_regprocedure(signature)) into strict definition;
 if position('v_is_release_specialist boolean := p_route_id in ('||old_list||');' in definition)=0 then raise exception 'GREEK_INTAKE_DELEGATE_PREDECESSOR_CHANGED';end if;
 execute replace(definition,'v_is_release_specialist boolean := p_route_id in ('||old_list||');','v_is_release_specialist boolean := p_route_id in ('||new_list||');');
 select pg_get_constraintdef(oid) into strict definition from pg_constraint where conrelid='public.adle_canonical_intake_candidates'::regclass and conname='adle_canonical_intake_candidates_release_authority_check';
 if position('''latin_root_word_lab''::text' in definition)=0 then raise exception 'GREEK_INTAKE_CONSTRAINT_PREDECESSOR_CHANGED';end if;
 definition:=replace(definition,'''latin_root_word_lab''::text','''latin_root_word_lab''::text, ''greek_root_word_lab''::text');
 alter table public.adle_canonical_intake_candidates drop constraint adle_canonical_intake_candidates_release_authority_check;
 execute 'alter table public.adle_canonical_intake_candidates add constraint adle_canonical_intake_candidates_release_authority_check '||definition;
end $migration$;
notify pgrst,'reload schema';
commit;
