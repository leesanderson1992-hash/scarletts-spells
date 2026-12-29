begin;
-- Preserve published Dictionary family choices through reviewed duplicate merges.
-- Resolve only recorded successors; exact sense, current members and tamper
-- checks remain mandatory. Saved snapshots and publications are not rewritten.

create or replace function public.teaching_dictionary_schwa_family_current(p_family jsonb,p_word uuid,p_sense text,p_key text)
returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare f record; ids jsonb; expected_sha text;
begin
 p_key:=coalesce((select canonical_family_key from public.teaching_dictionary_families_with_current_meaning
   where family_key=p_key order by revision desc limit 1),p_key);
 if p_family is null or p_family='null'::jsonb or jsonb_typeof(p_family->'members')<>'array' then return false; end if;
 select * into f from public.teaching_dictionary_families_with_current_meaning where family_key=p_key order by revision desc limit 1;
 if f.family_key is null or f.review_status<>'approved' or f.canonical_base_word_id is null
   or not exists(select 1 from public.teaching_dictionary_current_sense_family_memberships where canonical_word_id=p_word and sense_id=p_sense and family_key=p_key) then return false; end if;
 select jsonb_agg(w.id::text order by w.id::text) into ids from public.canonical_teaching_dictionary_words w
 where w.row_status='active' and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB'
   and (w.id=f.canonical_base_word_id or exists(select 1 from public.teaching_dictionary_current_sense_family_memberships m where m.family_key=p_key and m.canonical_word_id=w.id));
 if jsonb_array_length(coalesce(ids,'[]'))<2 then return false; end if;
 expected_sha:=public.adle_weak_vowel_json_sha256_v1(jsonb_build_object('familyKey',p_key,'base',f.canonical_base_word_id::text,'members',ids));
 return p_family->>'authorityId'='dictionary:'||p_key and p_family->>'sourceFingerprint'=expected_sha
   and p_family->>'name'=f.base_lemma
   and (select jsonb_agg(value->>'canonicalWordId' order by value->>'canonicalWordId') from jsonb_array_elements(p_family->'members'))=ids
   and not exists(select 1 from jsonb_array_elements(p_family->'members') member
       join public.canonical_teaching_dictionary_words w on w.id::text=member.value->>'canonicalWordId'
       where member.value->>'spelling' is distinct from w.display_word);
end $$;

create or replace function public.teaching_dictionary_schwa_optional_family_current(p_family jsonb,p_word uuid,p_sense text,p_key text)
returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare f record; ids uuid[]; ready boolean;
begin
 p_key:=coalesce((select canonical_family_key from public.teaching_dictionary_families_with_current_meaning
   where family_key=p_key order by revision desc limit 1),p_key);
 select * into f from public.teaching_dictionary_families_with_current_meaning
   where family_key=p_key order by revision desc limit 1;
 select array_agg(w.id) into ids from public.canonical_teaching_dictionary_words w
 where w.row_status='active' and w.review_status='approved_for_first_exposure' and w.dialect_code='en-GB'
   and (w.id=f.canonical_base_word_id or exists(select 1 from public.teaching_dictionary_current_sense_family_memberships m where m.family_key=p_key and m.canonical_word_id=w.id));
 ready := coalesce(f.review_status='approved' and f.canonical_base_word_id is not null
   and f.canonical_base_word_id=any(ids) and p_word=any(ids) and cardinality(ids)>=2
   and exists(select 1 from public.teaching_dictionary_current_sense_family_memberships
     where canonical_word_id=p_word and sense_id=p_sense and family_key=p_key),false);
 if p_family is null or p_family='null'::jsonb then return not ready; end if;
 return ready and coalesce(public.teaching_dictionary_schwa_family_current(p_family,p_word,p_sense,p_key),false);
end $$;

notify pgrst,'reload schema';
commit;
