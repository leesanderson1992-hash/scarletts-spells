import { latinRootMorphologyBlocker, type LatinRootPartRole } from "./latin-root-morphology";
import type { Transformation } from "@/lib/teaching-dictionary-manager/transformations";

export type LatinRootSpellAnimation = "carry_bag" | "carry_book" | "carry_basket" | "build_bridge" | "build_treehouse" | "build_shelter";
export type LatinRootLessonPart = { text: string; meaning: string; role: LatinRootPartRole; id?: string; sourceText?: string };

/** Presentation contract only. Production assignment/evidence authority is not implied. */
export type LatinRootLessonWord = {
  id: string;
  word: string;
  meaning: string;
  parts: LatinRootLessonPart[];
  /** Optional for immutable older lessons. New lessons pin the family component explicitly. */
  familyRootPartId?: string;
  wordSum?: string;
  transformations?: Transformation[];
  sentence: string;
  recordingSrc?: string;
  target?: boolean;
  parentWordId?: string;
};
export type LatinRootLessonFamily = {
  id: string;
  root: string;
  meaning: string;
  /** Presentation can be reused by Greek previews; Latin admission below stays Latin-only. */
  origin: "Latin" | "Latin-derived" | "Greek";
  words: LatinRootLessonWord[];
  /** Reviewed creative prompts; fictional effects are never spelling targets. */
  spellEffects?: string[];
  spellAnimations?: LatinRootSpellAnimation[];
};
export type LatinRootLessonContent = { id: string; families: LatinRootLessonFamily[] };

export const latinRootPartSource = (part: LatinRootLessonPart) => part.sourceText ?? part.text;
export function latinRootFamilyPartIndex(word: LatinRootLessonWord) {
  return word.familyRootPartId ? word.parts.findIndex(part=>part.id===word.familyRootPartId)
    : word.parts.findIndex(part=>part.role==="root");
}
export function latinRootWordSum(word: LatinRootLessonWord) {
  return word.wordSum ?? `${word.parts.map(latinRootPartSource).join(" + ")} → ${word.word}`;
}

export function validateLatinRootLesson(content: LatinRootLessonContent): void {
  const words = content.families.flatMap(family => family.words);
  if (![1, 2].includes(content.families.length) || ![5, 6].includes(words.length)) throw new Error("Latin Roots needs five or six words across one or two families.");
  if (new Set(content.families.map(f => f.id)).size !== content.families.length || new Set(content.families.map(f => f.root.toLowerCase())).size !== content.families.length || new Set(words.map(w => w.id)).size !== words.length || new Set(words.map(w => w.word.toLowerCase())).size !== words.length) throw new Error("Duplicate Latin Roots family or word.");
  if (content.families.length === 2 && content.families.some(family => family.words.length < 2 || family.words.length > words.length - 2)) throw new Error("Two root families each need at least two words, with six words at most in total.");
  for (const family of content.families) {
    if (!family.root.trim() || !family.meaning.trim() || !["Latin", "Latin-derived"].includes(family.origin) || family.words.length < 2 || !family.words.some(w => w.target)) throw new Error("Each Latin root family needs a meaning, origin and target word.");
    const preceding = new Set<string>();
    for (const word of family.words) {
      const anchor=latinRootFamilyPartIndex(word);
      const parts=word.parts.map((part,index)=>({id:part.id??`part-${index}`,kind:part.role,sourceText:latinRootPartSource(part),surfaceText:part.text,gloss:part.meaning}));
      if (!word.word.trim() || !word.meaning.trim() || word.parts.some(part => !part.text.trim() || !part.meaning.trim()) ||
        !word.sentence.split(/[^\p{L}]+/u).some(token => token.toLowerCase() === word.word.toLowerCase()) || anchor<0 ||
        (!word.familyRootPartId && (word.parts.filter(p=>p.role==="root").length!==1 || word.parts.some(p=>p.sourceText!==undefined || p.role==="connector" || p.role==="base"))) ||
        latinRootMorphologyBlocker({spelling:word.word,root:family.root,componentPartId:parts[anchor]?.id,parts,
          joins:parts.slice(1).map(()=>({joinType:"none"})),transformations:word.transformations??[]})) throw new Error("Incomplete Latin root word facts.");
      if (word.parentWordId && (!preceding.has(word.parentWordId) || word.target)) throw new Error("A child branch must follow its parent in the same root family.");
      preceding.add(word.id);
    }
  }
}
