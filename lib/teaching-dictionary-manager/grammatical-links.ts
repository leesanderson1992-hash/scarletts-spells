import "server-only";
import {loadNativeFamilyDispositionLinks,loadNativePresentFormLinks} from "./native-family-dispositions";
import type { SupabaseClient } from "@supabase/supabase-js";
export type GrammaticalLink = { family_key: string; canonical_word_id: string; display_word: string;
  canonical_base_word_id: string | null; base_lemma: string; base_part_of_speech: string; relation_kind: string; sense_id?:string; review_family_key?:string; current?:boolean };
/** One scoped read; spelling-family consumers never use these links as clues. */
export async function loadWordGrammaticalLinks(db: SupabaseClient, wordId: string): Promise<GrammaticalLink[]> {
  const result = await db.from("teaching_dictionary_grammatical_relationships")
    .select("family_key,canonical_word_id,display_word,canonical_base_word_id,base_lemma,base_part_of_speech,relation_kind")
    .or(`canonical_word_id.eq.${wordId},canonical_base_word_id.eq.${wordId}`);
  if (result.error) throw new Error("Could not load grammatical relationships.");
  const [retired,present]=await Promise.all([loadNativeFamilyDispositionLinks(db,{wordId}),loadNativePresentFormLinks(db,{wordId})]);
  const native=[...new Map([...present,...retired].map(link=>[JSON.stringify([link.wordId,link.senseId,link.targetFamilyKey,link.grammaticalForm]),link])).values()];
  return [...(result.data??[]),...native.map(link=>({family_key:link.targetFamilyKey,canonical_word_id:link.wordId,display_word:link.word,canonical_base_word_id:link.baseWordId,base_lemma:link.base,base_part_of_speech:"verb",relation_kind:link.grammaticalForm.startsWith("present_")?"reviewed_present_form":"reviewed_past_form",sense_id:link.senseId,review_family_key:link.historyAvailable?link.familyKey:undefined,current:link.current}))];
}
