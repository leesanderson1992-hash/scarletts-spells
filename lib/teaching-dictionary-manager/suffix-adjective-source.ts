import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CanonicalPart } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";

import type { SuffixAdjectiveSource } from "./suffix-adjective-source-facts";

/** The source adjective is shared Dictionary content, frozen alongside the
 * derived word. Do not invent its meaning from the root's gloss. */
export async function loadSuffixAdjectiveSource(db: SupabaseClient, parts: readonly CanonicalPart[], familyKey: string, derivedWord: string, mode: "ably" | "ity" | "ly" = "ably"): Promise<SuffixAdjectiveSource | undefined> {
  const beforeSuffix = parts.slice(0, -1);
  const anchor = beforeSuffix.find(part => part.kind === "base" || part.kind === "root");
  if ((mode === "ity" || mode === "ly") && parts.length === 2) return undefined; // The reviewed free adjective supplies the meaning.
  if (mode === "ably" && parts.length === 2 && anchor && /(?:able|ible)$/.test(anchor.sourceText)) return undefined; // Reviewed free adjective anchor already supplies the meaning.
  if (mode === "ably" && !/(?:ably|ibly)$/.test(derivedWord)) throw new Error("Review the related -able or -ible adjective for this adverb.");
  if (mode === "ity" && (parts.at(-1)?.sourceText !== "ity" || beforeSuffix.map(part => part.surfaceText).join("") + "ity" !== derivedWord))
    throw new Error("Review the word parts before adding -ity.");
  if (mode === "ly" && (!["ly", "ally"].includes(parts.at(-1)?.sourceText ?? "") || beforeSuffix.map(part => part.surfaceText).join("") + parts.at(-1)?.surfaceText !== derivedWord))
    throw new Error("Review the word parts before adding -ly.");
  const beforeAl = beforeSuffix.slice(0, -1).map(part => part.surfaceText).join("");
  const spelling = mode === "ly" ? beforeSuffix.at(-1)?.sourceText === "al" && beforeAl.endsWith("ic") ? beforeAl : beforeSuffix.map(part => part.surfaceText).join("")
    : mode === "ity" ? beforeSuffix.slice(0, -1).map(part => part.surfaceText).join("") + beforeSuffix.at(-1)?.sourceText
    : derivedWord.slice(0, -1) + "e";
  const word = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
    .eq("normalised_word", spelling.toLowerCase()).eq("dialect_code", "en-GB").eq("row_status", "active").maybeSingle();
  if (word.error || !word.data) throw new Error("Add or review the related adjective in the Dictionary before publishing this suffix lesson.");
  const [review, families] = await Promise.all([
    db.from("teaching_dictionary_reviewed_sense_sets").select("sense_set,reviewed_at").eq("canonical_word_id", word.data.id).maybeSingle(),
    db.from("teaching_dictionary_current_sense_family_memberships").select("sense_id,family_key")
      .eq("canonical_word_id", word.data.id).eq("family_key", familyKey),
  ]);
  const set = review.data?.sense_set as DictionarySenseSet | undefined;
  const senses = set?.senses.filter(sense => sense.partOfSpeech === "adjective" &&
    families.data?.some(row => row.sense_id === sense.id)) ?? [];
  if (review.error || families.error || !set || !review.data?.reviewed_at || senses.length !== 1)
    throw new Error("Resolve the related adjective's approved meaning and family in the Dictionary before publishing this suffix lesson.");
  return { wordId: word.data.id, displayWord: word.data.display_word, senseId: senses[0].id,
    senseSet: { senses, pronunciations: set.pronunciations.filter(pronunciation => pronunciation.id === senses[0].pronunciationId) },
    familyKey, reviewedAt: review.data.reviewed_at };
}

