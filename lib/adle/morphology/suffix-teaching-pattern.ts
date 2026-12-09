import { isAlLessonSpelling } from "./al-lesson-scope";
import type { CanonicalPart, CanonicalJoin } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import { suffixCurriculumDefinition } from "./suffix-curriculum";

const AGENT_GLOSSES = new Set(["a person who", "a person or thing that performs the action", "person who", "one who", "a person or thing that performs an action", "person or thing that performs an action", "a person or thing that does something", "one who or that"]);

/** A learner's letter cut is a spelling-pattern view of approved parts, never
 * a replacement canonical analysis. Matching final letters alone is unsafe. */
export function suffixTeachingPattern(input: {
  skill: string; word: string; partOfSpeech: string; parts: readonly CanonicalPart[];
  adjectiveBase?: { text: string; meaning: string };
  teachingFamilyPartId?: string;
}): { form: string; parts: CanonicalPart[]; joins: CanonicalJoin[] } | null {
  const definition = suffixCurriculumDefinition(input.skill);
  const last = input.parts.at(-1);
  const anchor = input.parts.find(part => (part.kind === "base" || part.kind === "root")
    && (!input.teachingFamilyPartId || part.id === input.teachingFamilyPartId));
  if (!definition || !last || last.kind !== "suffix" || !anchor) return null;
  const source = last.sourceText.toLowerCase();
  const adjective = input.adjectiveBase?.text ?? (input.parts.length === 2 ? anchor.sourceText : undefined);
  const directLy = input.skill === "D4_MOR_SUFFIXES_LY_ALLY" && source === "ly" && adjective && input.word === `${adjective}ly` ? "ly" : undefined;
  const canonicalOus = input.skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && source === "ous" && input.parts.length === 2
    && input.word === `${anchor.surfaceText}${last.surfaceText}` && last.surfaceText === "ous" ? "ous" : undefined;
  const form = canonicalOus ?? directLy ?? [...definition.forms].sort((a, b) => b.length - a.length)
    .find(ending => input.word.endsWith(ending));
  if (!form || input.word.length <= form.length) return null;
  const pos = input.partOfSpeech;
  const key = input.skill;
  const compatible = key === "D4_MOR_SUFFIXES_AL" ? source === "al" && pos === "adjective" && isAlLessonSpelling(input.word, input.parts)
    : key === "D4_MOR_SUFFIXES_MENT" ? source === "ment" && pos === "noun"
    : key === "D4_MOR_SUFFIXES_ION_NOUNS" ? source === "ion" && pos === "noun" && !input.word.endsWith("ation")
    : key === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? ["ian", "ician"].includes(source) && pos === "noun"
    : key === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ["ous", "ious", "eous"].includes(source) && pos === "adjective"
    : key === "D4_MOR_SUFFIXES_LY_ALLY" ? ["ly", "ally"].includes(source) && pos === "adverb"
    : key === "D4_MOR_SUFFIXES_ABLY_IBLY" ? ["ly", "ably", "ibly"].includes(source) && pos === "adverb"
      && (source !== "ly" || input.parts.slice(0, -1).some(part => /(?:able|ible)$/.test(part.sourceText)))
    : key === "D4_MOR_SUFFIXES_AGENT_ER_OR_AR" ? ["er", "or", "ar"].includes(source) && pos === "noun"
      && AGENT_GLOSSES.has(last.gloss.trim().toLowerCase().replace(/[.!]$/, ""))
    : key === "D4_MOR_SUFFIXES_ANT_ENT" ? ["ant", "ent"].includes(source) && ["noun", "adjective"].includes(pos)
    : key === "D4_MOR_SUFFIXES_ADJECTIVE_Y" ? source === "y" && pos === "adjective"
    : key === "D4_MOR_SUFFIXES_ATION" ? pos === "noun" && source === "ation"
    : (definition.forms as readonly string[]).includes(source);
  if (!compatible) return null;
  const cut = input.word.length - form.length;
  // No transformation is added to the Dictionary. These two pieces are only
  // the learner's visible cut; true parts and transformations travel alongside.
  const parts: CanonicalPart[] = [
    { ...anchor, ...(["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY"].includes(key) && input.adjectiveBase ? { sourceText: input.adjectiveBase.text, gloss: input.adjectiveBase.meaning } : {}), id: "teaching-base", surfaceText: input.word.slice(0, cut), displayRange: { start: 0, end: cut } },
    { ...last, id: "teaching-ending", surfaceText: form, displayRange: { start: cut, end: input.word.length } },
  ];
  return { form, parts, joins: [{ afterPartId: parts[0].id, beforePartId: parts[1].id, joinType: "none" }] };
}
