import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { fingerprintSnapshotValue } from "../composable-lesson/canonical-fingerprint";
import { loadCurrentPairDeassignments } from "../word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "../word-skill-relationships/pair-key";
import { learningItemFromRow, type LearningItemRow } from "../loaders/rows";
import type { DynamicAffixProfile, DynamicAffixWord } from "./affix-word-lab";
import { recordAdleReadPage } from "../observability/read-metrics";

export type LegacySuffixProfileSnapshot = Omit<DynamicAffixProfile, "wordsByCanonicalId"> & {
  wordsByCanonicalId: [string, DynamicAffixWord][];
};
export function encodeLegacySuffixProfile(profile: DynamicAffixProfile): LegacySuffixProfileSnapshot {
  return { ...profile, wordsByCanonicalId: [...profile.wordsByCanonicalId] };
}

export async function loadLegacySuffixRuntimePins(client: SupabaseClient, childId: string, skills: readonly string[]) {
  const environment = ingReviewEnvironment();
  if (!environment || !skills.length) return { profiles: [], learningItems: [], dictionaryReadyWordIds: new Set<string>(), diagnostics: [] };
  const started = performance.now();
  const [{data: rows,error}, items] = await Promise.all([
    client.from("adle_suffix_legacy_runtime_pins").select("micro_skill_key,profile_snapshot,dictionary_ready_word_ids,snapshot_hash")
      .eq("environment_key",environment).in("micro_skill_key",[...skills]),
    client.from("adle_learning_items").select("id,child_id,canonical_word_id,micro_skill_key,item_status,source_kind,source_ref,source_attempt_text,reteach_priority,ejected_on,intake_on,row_status")
      .eq("child_id",childId).in("micro_skill_key",[...skills]).eq("row_status","active"),
  ]);
  recordAdleReadPage("adle_suffix_legacy_runtime_pins",rows??[],performance.now()-started);
  if(error||items.error)throw new Error("Could not read the current released suffix lesson pools.");
  if(skills.some(skill=>!(rows??[]).some(row=>row.micro_skill_key===skill)))
    throw new Error("Current suffix lesson preservation has not been prepared.");
  const profiles: DynamicAffixProfile[]=[];
  const ready = new Set<string>();
  for(const row of rows??[]){
    const snapshot=row.profile_snapshot as LegacySuffixProfileSnapshot|null;
    if(fingerprintSnapshotValue(snapshot)!==row.snapshot_hash)throw new Error("Current suffix lesson snapshot failed its preservation check.");
    if(!snapshot)continue;
    if(snapshot.microSkillKey!==row.micro_skill_key||!Array.isArray(snapshot.wordsByCanonicalId))throw new Error("Current suffix lesson snapshot has an invalid identity.");
    profiles.push({...snapshot,preservedLegacyRuntime:true,wordsByCanonicalId:new Map(snapshot.wordsByCanonicalId)});
    for(const id of (row.dictionary_ready_word_ids as string[]))ready.add(id);
  }
  const vetoes=await loadCurrentPairDeassignments({client,environmentKey:environment,
    pairs:profiles.flatMap(profile=>[...profile.wordsByCanonicalId.keys()].map(canonicalWordId=>({canonicalWordId,microSkillKey:profile.microSkillKey})))});
  const selectable=profiles.flatMap(profile=>{
    const words=new Map([...profile.wordsByCanonicalId].filter(([id])=>!vetoes.has(canonicalPairKey(id,profile.microSkillKey))));
    if(words.size<4)return [];
    const names=new Set([...words.values()].map(word=>word.displayWord));
    return [{...profile,wordsByCanonicalId:words,introduction:{...profile.introduction,examples:profile.introduction.examples.filter(example=>names.has(example.word))}}];
  });
  return {profiles:selectable,learningItems:(items.data??[]).map(row=>learningItemFromRow(row as LearningItemRow))
    .filter(item=>!vetoes.has(canonicalPairKey(item.canonicalWordId,item.microSkillKey))),dictionaryReadyWordIds:ready,diagnostics:[]};
}

/** Released positive membership is pinned with the profile, so preparing its
 * replacement cannot withdraw an unchanged current lesson from eligibility. */
export async function loadLegacySuffixPinnedAuthority(client: SupabaseClient, environment: string, skills: readonly string[], wordIds?: readonly string[]) {
  if (!skills.length) return [];
  const started = performance.now();
  const {data,error} = await client.from("adle_suffix_legacy_runtime_pins")
    .select("micro_skill_key,source_deployment_sha,profile_snapshot,positive_word_ids,snapshot_hash")
    .eq("environment_key",environment).in("micro_skill_key",[...skills]);
  recordAdleReadPage("adle_suffix_legacy_runtime_pins",data??[],performance.now()-started);
  if(error || skills.some(skill=>!(data??[]).some(row=>row.micro_skill_key===skill))) throw new Error("Current suffix membership preservation is unavailable.");
  const scope=wordIds?new Set(wordIds):undefined;
  return (data??[]).flatMap(row=>{
    const snapshot=row.profile_snapshot as LegacySuffixProfileSnapshot|null;
    if(fingerprintSnapshotValue(snapshot)!==row.snapshot_hash)throw new Error("Current suffix membership snapshot failed preservation.");
    const ids=new Set(snapshot?.wordsByCanonicalId.map(([id])=>id)??[]);
    const positive=row.positive_word_ids as string[];
    if(!Array.isArray(positive)||positive.some(id=>!ids.has(id)))throw new Error("Invalid current suffix membership snapshot.");
    return positive.filter(id=>!scope||scope.has(id)).map(canonicalWordId=>({
      sourceAuthority:"released_specialist_membership" as const,provenanceId:`suffix-runtime-pin:${row.micro_skill_key}:${canonicalWordId}`,
      sourceAuthorityVersion:`${row.source_deployment_sha}:${row.snapshot_hash}`,canonicalWordId,microSkillKey:row.micro_skill_key as string,
      relationshipRole:"demonstrates" as const,sourceState:"active" as const,exactPairApproval:"approved" as const,
      reviewState:"approved" as const,releaseState:"released" as const,provenanceMetadata:{preservedRuntimePool:true,sourceDeploymentSha:row.source_deployment_sha as string},
    }));
  });
}
