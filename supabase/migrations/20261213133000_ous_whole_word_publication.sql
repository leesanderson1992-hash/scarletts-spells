begin;
-- Whole-word OUS entries are reviewed spelling targets, never literal morphology.
do $migration$
declare definition text; replacement text;
begin
 select pg_get_functiondef('public.publish_teaching_dictionary_suffix_reviewed_content(uuid,uuid)'::regprocedure) into definition;
 if position($old$jsonb_array_length(v_member->'trueMorphologyParts')<2$old$ in definition)=0 then raise exception 'OUS publisher guard changed; inspect before migration'; end if;
 replacement := replace(definition, $old$jsonb_array_length(v_member->'trueMorphologyParts')<2$old$, $new$(jsonb_array_length(v_member->'trueMorphologyParts')<2 and not coalesce((c.micro_skill_key='D4_MOR_SUFFIXES_OUS_IOUS_EOUS' and v_member->>'endingOnly'='true' and v_member->>'meaningActivity'='meaning_match' and jsonb_array_length(v_member->'trueMorphologyParts')=1 and v_member->'trueMorphologyParts'->0->>'kind'='base' and v_member->'trueMorphologyParts'->0->>'sourceText'=w.display_word and v_member->'trueMorphologyParts'->0->>'surfaceText'=w.display_word and w.display_word ~ '(ous|ious|eous)$' and v_member->'trueMorphologyJoins'='[]'::jsonb),false))$new$);
 replacement := replace(replacement, $old$jsonb_build_object('contentVersionId',c.id)$old$, $new$jsonb_build_object('contentVersionId',c.id,'endingOnly',coalesce((v_member->>'endingOnly')::boolean,false),'meaningActivity',v_member->>'meaningActivity')$new$);
 if replacement=definition then raise exception 'OUS guard patch was not applied'; end if;
 execute replacement;
 select pg_get_constraintdef(oid) into definition from pg_constraint where conrelid='public.canonical_teaching_dictionary_suffix_members'::regclass and conname='ctd_suffix_members_values';
 if position('jsonb_array_length(true_morphology_parts) >= 2' in definition)=0 then raise exception 'OUS member constraint changed; inspect before migration'; end if;
 replacement:=replace(definition,'jsonb_array_length(true_morphology_parts) >= 2',$constraint$jsonb_array_length(true_morphology_parts) >= 2 OR coalesce((source_metadata->>'endingOnly'='true' AND source_metadata->>'meaningActivity'='meaning_match' AND jsonb_array_length(true_morphology_parts)=1 AND true_morphology_parts->0->>'kind'='base' AND true_morphology_parts->0->>'sourceText'=semantic_base_text AND true_morphology_parts->0->>'surfaceText'=semantic_base_text AND semantic_base_text ~ '(ous|ious|eous)$' AND true_morphology_joins='[]'::jsonb),false)$constraint$);
 alter table public.canonical_teaching_dictionary_suffix_members drop constraint ctd_suffix_members_values;
 execute 'alter table public.canonical_teaching_dictionary_suffix_members add constraint ctd_suffix_members_values '||replacement;
end $migration$;
notify pgrst,'reload schema';
commit;
