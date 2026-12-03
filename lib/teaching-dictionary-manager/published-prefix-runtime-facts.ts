import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadPublishedWritingAssociations } from "@/lib/writing-engine/whole-writing/knowledge-repository";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { routeBlockers } from "./contracts";

/** Use one immutable published Dictionary projection for every activity. New
 * approved facts are prepared separately; they cannot leak into an in-flight
 * published lesson via a mutable legacy sentence or member copy. */
export async function loadPublishedPrefixRuntimeFacts(db: SupabaseClient, skill: string,
  members: readonly { wordId: string; contentVersionId?: string }[]) {
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Prefix facts require a verified Dictionary environment.");
  const payloads = await loadPublishedPrefixPayloads(db, skill, members);
  const ids = [...payloads.keys()];
  const result = new Map<string, {
    payload: NonNullable<ReturnType<typeof payloads.get>>;
    parts: unknown[]; joins: unknown[]; baseWord: string; baseMeaning: string; prefixText: string; meaningBin: string;
    sense: { meaning: string; dictationSentence: string; dictationTargetTokenIndex: number;
      dictationAuthorityId: string; dictationSourceHash: string };
  }>();
  if (!ids.length) return result;
  const [bindings, sentences, associations, vetoes] = await Promise.all([
    db.from("teaching_dictionary_effective_lesson_sense_bindings").select("canonical_word_id,sense_id")
      .eq("environment_key", environment).eq("micro_skill_key", skill).in("canonical_word_id", ids),
    db.from("teaching_dictionary_reviewed_sense_sentences")
      .select("id,canonical_word_id,sense_id,sentence,target_token_index,source_row_hash").in("canonical_word_id", ids),
    loadPublishedWritingAssociations(db, environment, ids),
    loadCurrentPairDeassignments({ client: db, environmentKey: environment,
      pairs: ids.map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) }),
  ]);
  if (bindings.error || sentences.error) throw new Error("Could not verify published prefix meaning authorities.");
  const approved = new Set(associations.filter(a => a.microSkillKey === skill && a.relationshipRole === "demonstrates" &&
    a.rowStatus === "active").map(a => a.canonicalWordId));
  for (const [id, payload] of payloads) {
    if (!approved.has(id) || vetoes.has(canonicalPairKey(id, skill))) continue;
    const choices = bindings.data.filter(b => b.canonical_word_id === id);
    const senseId = payload.skillSenseIds?.[skill];
    if (choices.length !== 1 || choices[0].sense_id !== senseId) continue;
    const sense = payload.senseSet?.senses.find(s => s.id === senseId);
    const route = payload.routeContents.find(r => r.routeId === "dynamic_prefix_word_lab" && r.microSkillKey === skill);
    if (!sense?.dictationSentence || !route || routeBlockers(route, payload).length) continue;
    const sentence = sentences.data.find(s => s.canonical_word_id === id && s.sense_id === senseId &&
      s.sentence === sense.dictationSentence && s.target_token_index === sense.dictationTargetTokenIndex);
    if (!sentence) continue;
    const c = route.content;
    if (!Array.isArray(c.teachingSplitParts) || !Array.isArray(c.teachingSplitJoins) ||
      typeof c.baseWord !== "string" || typeof c.baseMeaning !== "string" ||
      typeof c.prefixVariant !== "string" || typeof c.meaningBinKey !== "string") continue;
    result.set(id, { payload, parts: c.teachingSplitParts, joins: c.teachingSplitJoins,
      baseWord: c.baseWord, baseMeaning: c.baseMeaning, prefixText: c.prefixVariant, meaningBin: c.meaningBinKey,
      sense: { meaning: sense.definition, dictationSentence: sentence.sentence, dictationTargetTokenIndex: sentence.target_token_index,
        dictationAuthorityId: sentence.id, dictationSourceHash: sentence.source_row_hash } });
  }
  return result;
}
