import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WordDraftPayload } from "./contracts";
import { loadDynamicSuffixProfiles } from "@/lib/adle/morphology/dynamic-suffix-profile-loader";
import { selectDynamicAffixWordLab, compileDynamicAffixWordLabPayload } from "@/lib/adle/morphology/affix-word-lab";
import { compilerCoverage } from "./compiler-coverage";

/** The server computes the complete prospective native pool. Historical
 * compiler witnesses cannot admit a word to this canonical release check. */
export async function prepareCanonicalSuffixPublication(db: SupabaseClient, skill: string, versionIds: string[]) {
  const versions = await db.from("teaching_dictionary_route_content_versions")
    .select("id,canonical_word_id,teaching_dictionary_manager_drafts(payload)")
    .in("id", versionIds).eq("route_id", "dynamic_affix_word_lab").eq("micro_skill_key", skill);
  if (versions.error || versions.data.length !== versionIds.length) throw new Error("The suffix review changed. Refresh Preview.");
  const candidates = versions.data.map(version => {
    const draft = version.teaching_dictionary_manager_drafts as unknown as { payload?: WordDraftPayload } | null;
    const payload = draft?.payload;
    const route = payload?.routeContents.find(r => r.routeId === "dynamic_affix_word_lab" && r.microSkillKey === skill);
    if (!payload || !route) throw new Error("A reviewed suffix snapshot is missing. Refresh Preview.");
    return { microSkillKey: skill, canonicalWordId: version.canonical_word_id,
      content: route.content, wordMeaning: payload.definition, dictionary: payload };
  });
  const loaded = await loadDynamicSuffixProfiles(db, "00000000-0000-4000-8000-000000000001", {
    microSkillKeys: [skill], candidateMembers: candidates, curriculumPreview: true, allowStagingProfiles: true,
  });
  const profile = loaded.profiles.find(p => p.microSkillKey === skill && p.productionEnabled);
  if (!profile || candidates.some(c => !profile.wordsByCanonicalId.has(c.canonicalWordId)))
    throw new Error("The reviewed words do not form a valid canonical suffix pool. Check Preview.");
  const ids = [...profile.wordsByCanonicalId.keys()];
  const coverage = compilerCoverage(ids, 4, set => {
    const selection = selectDynamicAffixWordLab({ profiles: [profile], learningItems: set.map(id => ({
      learningItemId: id, childId: "publication-check", canonicalWordId: id, microSkillKey: skill,
      itemStatus: "pending", sourceKind: "verified_misspelling", sourceRef: "canonical-suffix-publication",
      sourceAttemptText: null, reteachPriority: false, ejectedOn: null, intakeOn: "2026-01-01", rowStatus: "active",
    })) });
    const payload = selection && compileDynamicAffixWordLabPayload(selection);
    return payload && set.every(id => payload.words.lesson.some(word => word.canonicalWordId === id)) ? payload : null;
  });
  if (!coverage.complete) throw new Error("The complete canonical suffix pool could not compile. Check Preview.");
  return { ids, witnesses: coverage.witnesses };
}

/** A lost browser response must not repeat a committed launch or publish a
 * newer unrelated draft. Bind the acknowledgement to actor, preview and head. */
export { suffixPublicationAlreadyCommitted } from "./suffix-publication-retry";
