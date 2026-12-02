import {rootOriginMatches,DEFAULT_ROOT_SKILL,type RootReviewSkill} from "@/lib/teaching-dictionary-manager/root-workflow";
import { latinRootMorphologyBlocker } from "./latin-root-morphology";

export interface CanonicalLatinRootFamily {
  familyKey: string; revision: number; rootWordId: string; rootSenseId: string;
  root: string; meaning: string; origin: string; reviewStatus: string;
}
export interface CanonicalLatinRootWord {
  canonicalWordId: string; spelling: string; familyKey: string; senseId: string;
  definition: string; partOfSpeech: string; ipa: string; sentence: string;
  targetTokenIndex: number; reviewStatus: string; reviewedAt: string;
  morphologyId: string; componentPartId: string; wordSum: string;
  parts: { id: string; kind: string; sourceText: string; surfaceText: string; gloss: string }[];
  joins: unknown[]; transformations: unknown[];
  wordRecordingSrc?: string; sentenceRecordingSrc?: string;
}

/** Sense-bound canonical facts only. A spelling in a root's example list is not a member. */
export function latinRootWordBlocker(word: CanonicalLatinRootWord, family: CanonicalLatinRootFamily,skill:RootReviewSkill=DEFAULT_ROOT_SKILL): string | null {
  if (family.reviewStatus !== "approved" || !rootOriginMatches(family.origin,skill)) return skill===DEFAULT_ROOT_SKILL?"root_family_not_approved_latin":"root_family_not_approved_greek";
  if (word.reviewStatus !== "approved_for_first_exposure" || !word.reviewedAt || !word.senseId || !word.morphologyId) return "word_meaning_or_parts_not_reviewed";
  if (word.partOfSpeech === "root" || word.canonicalWordId === family.rootWordId && word.senseId === family.rootSenseId) return "root_support_is_not_a_spelling_target";
  if (!word.definition.trim() || !word.ipa.trim() || !word.wordSum.trim()) return "word_definition_pronunciation_or_sum_missing";
  const tokens = word.sentence.match(/[\p{L}]+(?:['’ʼ-][\p{L}]+)*/gu) ?? [];
  if (!Number.isInteger(word.targetTokenIndex) || tokens[word.targetTokenIndex]?.toLowerCase() !== word.spelling.toLowerCase() ||
    tokens.filter(token => token.toLowerCase() === word.spelling.toLowerCase()).length !== 1) return "meaning_sentence_target_invalid";
  return latinRootMorphologyBlocker({ ...word, root: family.root });
}
