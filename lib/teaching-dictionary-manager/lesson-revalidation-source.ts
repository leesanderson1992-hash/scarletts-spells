import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import { inheritFamilyPartMeanings } from "./family-part-meanings";
import type { WordDraftPayload } from "./contracts";
import type { LessonRevalidationBundle } from "./lesson-fact-revalidation";
import { normaliseWrittenSyllableBreakdown } from "./authoring";

/** Batch current approved facts, including inherited family meanings. */
export async function loadLessonRevalidationBundles(db: SupabaseClient, ids: string[]) {
  if (!ids.length) return [];
  const [bundles, links, words, metadata] = await Promise.all([
    loadReviewedMeaningBundles(db, ids),
    reviewedSpellingFamilyMemberships(db, { wordIds: ids })
      .select("canonical_word_id,sense_id,family_key,component_part_id,base_meaning").in("canonical_word_id", ids),
    db.from("canonical_teaching_dictionary_words").select("id,age_band,frequency_band,complexity_band").in("id", ids),
    db.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,written_syllable_breakdown,has_schwa")
      .in("canonical_word_id", ids).eq("row_status", "active").eq("review_status", "approved_for_first_exposure")
      .order("created_at", { ascending: false }),
  ]);
  if (links.error || words.error || metadata.error) throw new Error("Could not recheck approved Dictionary facts.");
  return bundles.map((bundle): LessonRevalidationBundle => {
    const word = words.data.find(row => row.id === bundle.wordId);
    const details = metadata.data.find(row => row.canonical_word_id === bundle.wordId);
    return { ...bundle, sharedLessonFacts: { ageBand: word?.age_band ?? "", frequencyBand: word?.frequency_band ?? "",
      complexityBand: word?.complexity_band ?? "", spokenDivisions: normaliseWrittenSyllableBreakdown(details?.written_syllable_breakdown ?? "", bundle.displayWord), hasSchwa: details?.has_schwa ?? null },
      analyses: bundle.analyses.map(analysis => ({ ...analysis,
    parts: inheritFamilyPartMeanings(analysis.parts, links.data.filter(link => link.canonical_word_id === bundle.wordId &&
      link.sense_id === analysis.senseId && (analysis.familyLinks?.some(f => f.familyKey === link.family_key &&
        f.componentPartId === link.component_part_id) || analysis.familyKey === link.family_key))),
  })) };
  });
}

/** Read immutable reviewed publication payloads; a legacy runtime row alone is
 * not proof that its copied facts came from the canonical Dictionary. */
export async function loadPublishedPrefixPayloads(db: SupabaseClient, skill: string,
  members: readonly { wordId: string; contentVersionId?: string }[], route = "dynamic_prefix_word_lab") {
  const versions = [...new Set(members.flatMap(m => m.contentVersionId ? [m.contentVersionId] : []))];
  const result = new Map<string, WordDraftPayload>();
  if (!versions.length) return result;
  const [content, publications, rollbacks] = await Promise.all([
    db.from("teaching_dictionary_route_content_versions")
      .select("id,canonical_word_id,teaching_dictionary_manager_drafts(payload)")
      .in("id", versions).eq("route_id", route).eq("micro_skill_key", skill),
    db.from("teaching_dictionary_route_content_publications").select("content_version_id").in("content_version_id", versions),
    db.from("teaching_dictionary_route_content_rollbacks").select("content_version_id").in("content_version_id", versions),
  ]);
  if (content.error || publications.error || rollbacks.error) throw new Error("Could not recheck published prefix facts.");
  const published = new Set(publications.data.map(row => row.content_version_id));
  for (const row of rollbacks.data) published.delete(row.content_version_id);
  for (const row of content.data) {
    if (!published.has(row.id) || !members.some(m => m.wordId === row.canonical_word_id && m.contentVersionId === row.id)) continue;
    const draft = row.teaching_dictionary_manager_drafts as unknown as { payload: WordDraftPayload } | null;
    if (draft?.payload) result.set(row.canonical_word_id, draft.payload);
  }
  return result;
}
