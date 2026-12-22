begin;

-- Same hash inputs as the scalar freshness guard, evaluated in one scoped query
-- instead of re-entering a security-definer function once per requested word.
create or replace function public.teaching_dictionary_route_dictionary_fingerprints(p_words uuid[])
returns table(word_id uuid,fingerprint text)
language sql stable security definer set search_path=public,extensions,pg_temp as $$
with requested as (select distinct id from unnest(p_words) r(id) where id is not null)
select r.id word_id,case when w.id is null then null else public.adle_generic_snapshot_json_sha256_v1(jsonb_build_object('word',to_jsonb(w)-'updated_at',
 'metadata',to_jsonb(m)-'updated_at','morphology',to_jsonb(x)-'updated_at','dictation',to_jsonb(d)-'updated_at','dictationSet',h.set_id,
 'definition',(select nullif(definition,'') from public.teaching_dictionary_definition_versions where canonical_word_id=w.id and route_id is null order by published_at desc limit 1))) end fingerprint
from requested r
left join public.canonical_teaching_dictionary_words w on w.id=r.id and w.row_status='active'
left join lateral(select * from public.canonical_teaching_dictionary_word_metadata where canonical_word_id=w.id and row_status='active' order by created_at desc,id desc limit 1)m on true
left join lateral(select * from public.canonical_teaching_dictionary_word_morphology where canonical_word_id=w.id and row_status='active' order by created_at desc,id desc limit 1)x on true
left join lateral(select * from public.canonical_teaching_dictionary_dictation_sentences where canonical_word_id=w.id and row_status='active' order by created_at desc,id desc limit 1)d on true
left join public.teaching_dictionary_dictation_heads h on h.canonical_word_id=w.id;
$$;
revoke all on function public.teaching_dictionary_route_dictionary_fingerprints(uuid[]) from public,anon,authenticated;
grant execute on function public.teaching_dictionary_route_dictionary_fingerprints(uuid[]) to service_role;
notify pgrst,'reload schema';
commit;
