import { isOusWholeWordAnalysis } from "./ous-whole-word";
import { ionFormationEligible } from "./ion-formation";
import { isAlLessonSpelling } from "./al-lesson-scope";
import type { CanonicalPart, CanonicalJoin } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import { suffixCurriculumDefinition } from "./suffix-curriculum";

const AGENT_GLOSSES = new Set(["a person who", "a person or thing that performs the action", "person who", "one who", "a person or thing that performs an action", "person or thing that performs an action", "a person or thing that does something", "one who or that", "a person or thing that does", "a person who does something", "a person or thing that", "a person who writes", "a person who runs"]);

/** A learner's letter cut is a spelling-pattern view of approved parts, never
 * a replacement canonical analysis. Matching final letters alone is unsafe. */
function terminalSuffixTeachingPattern(input: {
  skill: string; word: string; partOfSpeech: string; parts: readonly CanonicalPart[];
  adjectiveBase?: { text: string; meaning: string };
  teachingFamilyPartId?: string;
}): { form: string; parts: CanonicalPart[]; joins: CanonicalJoin[]; endingOnly?: true } | null {
  const definition = suffixCurriculumDefinition(input.skill);
  if (input.skill === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && input.partOfSpeech === "adjective" && isOusWholeWordAnalysis(input.word, input.parts)) {
    const form = ["eous", "ious", "ous"].find(ending => input.word.endsWith(ending))!;
    const cut = input.word.length - form.length;
    if (cut <= 0) return null;
    const parts: CanonicalPart[] = [
      { id: "teaching-base", kind: "base", sourceText: input.word.slice(0, cut), surfaceText: input.word.slice(0, cut), gloss: "Letters before the ending", displayRange: { start: 0, end: cut } },
      { id: "teaching-ending", kind: "suffix", sourceText: form, surfaceText: form, gloss: "Spelling ending", displayRange: { start: cut, end: input.word.length } },
    ];
    return { form, parts, joins: [{ afterPartId: parts[0].id, beforePartId: parts[1].id, joinType: "none" }], endingOnly: true };
  }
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
    : key === "D4_MOR_SUFFIXES_ION_NOUNS" ? pos === "noun" && ionFormationEligible(input.word, input.parts)
    : key === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? ["ian", "ician"].includes(source) && pos === "noun"
    : key === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" ? ["ous", "ious", "eous"].includes(source) && pos === "adjective"
    : key === "D4_MOR_SUFFIXES_WISE" ? source === "wise" && (pos === "adverb" || input.word === "otherwise" && pos === "conjunction")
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
  const hyphenatedWise = key === "D4_MOR_SUFFIXES_WISE" && input.word[cut - 1] === "-";
  const baseEnd = hyphenatedWise ? cut - 1 : cut;
  // No transformation is added to the Dictionary. These two pieces are only
  // the learner's visible cut; true parts and transformations travel alongside.
  const parts: CanonicalPart[] = [
    { ...anchor, ...(["D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY"].includes(key) && input.adjectiveBase ? { kind: "base" as const, sourceText: input.adjectiveBase.text, gloss: input.adjectiveBase.meaning } : {}), id: "teaching-base", surfaceText: input.word.slice(0, baseEnd), displayRange: { start: 0, end: baseEnd } },
    { ...last, id: "teaching-ending", surfaceText: form, displayRange: { start: cut, end: input.word.length } },
  ];
  return { form, parts, joins: [{ afterPartId: parts[0].id, beforePartId: parts[1].id, joinType: hyphenatedWise ? "hyphen" : "none" }] };
}

export type SuffixTarget = { start: number; end: number; partId: string };
type PatternInput = Parameters<typeof terminalSuffixTeachingPattern>[0];
type TeachingPattern = NonNullable<ReturnType<typeof terminalSuffixTeachingPattern>> & { targetSuffix?: SuffixTarget };

/** A later suffix is retained, never hidden inside the teaching base. Only
 * approved suffix components can open this resolver-only teaching view. */
export function suffixTeachingPattern(input: PatternInput): TeachingPattern | null {
  const direct = terminalSuffixTeachingPattern(input);
  if (direct) return direct;
  const definition = suffixCurriculumDefinition(input.skill);
  if (!definition || !input.parts.every(p=>p.displayRange && Number.isInteger(p.displayRange.start) && Number.isInteger(p.displayRange.end))) return null;
  const matches: TeachingPattern[] = [];
  for (let at = 1; at < input.parts.length - 1; at++) {
    const target = input.parts[at], later = input.parts.slice(at + 1);
    if (target.kind !== 'suffix' || !target.surfaceText || later.some(p => p.kind !== 'suffix' || !p.surfaceText)) continue;
    const prefix = input.parts.slice(0, at + 1);
    const end = target.displayRange.end;
    if (end >= input.word.length || input.word.slice(end) !== later.map(p => p.surfaceText).join('')) continue;
    // The following suffix may change the whole word's grammatical role.
    // The reviewed target component, rather than the outer word's POS, owns
    // this intermediate teaching step.
    const partOfSpeech = ['D4_MOR_SUFFIXES_LY_ALLY','D4_MOR_SUFFIXES_ABLY_IBLY','D4_MOR_SUFFIXES_WISE'].includes(input.skill) ? 'adverb'
      : ['D4_MOR_SUFFIXES_MENT','D4_MOR_SUFFIXES_NESS','D4_MOR_SUFFIXES_ITY','D4_MOR_SUFFIXES_ATION','D4_MOR_SUFFIXES_ION_NOUNS','D4_MOR_SUFFIXES_CIAN_PEOPLE','D4_MOR_SUFFIXES_AGENT_ER_OR_AR'].includes(input.skill) ? 'noun' : 'adjective';
    let inner = terminalSuffixTeachingPattern({ ...input, word: input.word.slice(0, end), parts: prefix, partOfSpeech });
    // A reviewed spelling transformation can shorten the target itself, for
    // example -able appearing as -ab- before -ly. Do not guess from letters.
    if (!inner && (definition.forms as readonly string[]).includes(target.sourceText.toLowerCase())
      && target.surfaceText !== target.sourceText && input.skill !== 'D4_MOR_SUFFIXES_AL') {
      const anchor = prefix.find(p => (p.kind === 'base' || p.kind === 'root') && (!input.teachingFamilyPartId || p.id === input.teachingFamilyPartId));
      const restored = {...target,surfaceText:target.sourceText,displayRange:{start:target.displayRange.start,end:target.displayRange.start+target.sourceText.length}};
      const restoredPattern = terminalSuffixTeachingPattern({...input,word:input.word.slice(0,target.displayRange.start)+target.sourceText,parts:[...prefix.slice(0,-1),restored],partOfSpeech});
      if (restoredPattern && anchor && target.displayRange.start > 0) inner = { form: target.sourceText.toLowerCase(), parts: [
        { ...anchor, id: 'teaching-base', surfaceText: input.word.slice(0, target.displayRange.start), displayRange: { start: 0, end: target.displayRange.start } },
        { ...target, id: 'teaching-ending' },
      ], joins: [{ afterPartId: 'teaching-base', beforePartId: 'teaching-ending', joinType: 'none' }] };
    }
    if (!inner) continue;
    const parts = [...inner.parts, ...later.map(p => ({ ...p, id: 'following-'+p.id }))];
    matches.push({ form: inner.form, parts, joins: parts.slice(1).map((p,i) => ({ afterPartId: parts[i].id, beforePartId: p.id, joinType: 'none' as const })),
      targetSuffix: { start: inner.parts[1].displayRange.start, end, partId: target.id } });
  }
  // Repeated candidate suffixes need an explicit teaching choice; do not
  // silently select one occurrence of an ambiguous canonical analysis.
  return matches.length === 1 ? matches[0] : null;
}
