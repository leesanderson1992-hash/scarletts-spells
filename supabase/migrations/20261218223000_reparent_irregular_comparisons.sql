begin;

-- Keep the microskill identity: assignments, score calculations, resolver
-- mappings, level allocations and immutable history continue to reference it.
do $$
declare
  skill public.micro_skill_catalog%rowtype;
  target public.micro_skill_clusters%rowtype;
begin
  select * into strict skill from public.micro_skill_catalog
    where micro_skill_key='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_COMPARISONS'
    for update;
  select * into strict target from public.micro_skill_clusters
    where skill_cluster_key='D4_INF_COMPARATIVE_SUPERLATIVE';
  if skill.skill_family_key <> 'D4_INF' or target.skill_family_key <> 'D4_INF'
    or not target.is_active
    or skill.skill_cluster_key not in
      ('D4_INF_IRREGULAR_INFLECTIONS','D4_INF_COMPARATIVE_SUPERLATIVE') then
    raise exception 'Unexpected irregular-comparison catalogue ancestry';
  end if;

  update public.micro_skill_catalog
    set skill_cluster_key=target.skill_cluster_key,
      metadata=jsonb_set(coalesce(metadata,'{}'::jsonb),'{cluster_name}',to_jsonb(target.display_name)),
      updated_at=clock_timestamp()
    where id=skill.id and (skill_cluster_key is distinct from target.skill_cluster_key
      or metadata->>'cluster_name' is distinct from target.display_name);

  -- This older mutable queue stores the current parent explicitly. Historical
  -- attempts and snapshots are left intact. Current resolver views join the
  -- catalogue by the unchanged key and pick up the parent automatically.
  update public.learning_items
    set skill_cluster_key=target.skill_cluster_key
    where micro_skill_key=skill.micro_skill_key
      and skill_cluster_key='D4_INF_IRREGULAR_INFLECTIONS';
end $$;

commit;
