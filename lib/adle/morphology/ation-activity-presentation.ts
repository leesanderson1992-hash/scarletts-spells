import type { MorphologyWordSnapshot } from "./payload";

export const ATION_MEANING_CHOICES = ["The action of", "The process of", "The result of"] as const;

/** Regular grammatical framing from the approved full verb spelling. An
 * ambiguous doubling choice uses the approved base pronunciation stress, or an
 * explicit reviewed -ing form. Definitions are not rewritten for inflection. */
export function ationVerbIngForm(base: string, definition = "", baseStressPattern?: string): string | null {
  if (!/^[a-z]+$/u.test(base)) return null;
  const supplied = definition.match(/^the (?:act|action|process|result) of ([a-z]+ing)[.!]?$/iu)?.[1].toLowerCase();
  const candidates = new Set([`${base}ing`]);
  if (/(?:^|[^aeiou])[aeiou][bcdfghjklmnpqrstz]$/u.test(base)) candidates.add(`${base}${base.at(-1)}ing`);
  if (base.endsWith("e")) candidates.add(`${base.slice(0, -1)}ing`);
  if (base.endsWith("ie")) candidates.add(`${base.slice(0, -2)}ying`);
  if (base.endsWith("c")) candidates.add(`${base}king`);
  if (supplied) return candidates.has(supplied) ? supplied : null;
  if (base.endsWith("ie")) return `${base.slice(0, -2)}ying`;
  if (base.endsWith("e") && !/(?:ee|oe|ye)$/u.test(base)) return `${base.slice(0, -1)}ing`;
  if (/(?:^|[^aeiou])[aeiou][bcdfghjklmnpqrstz]$/u.test(base)) {
    const stress = baseStressPattern?.split("-");
    if (!stress?.length || !stress.every(value => ["primary", "secondary", "unstressed"].includes(value))
      || stress.filter(value => value === "primary").length !== 1) return null;
    // British English retains l-doubling even in an unstressed final syllable.
    return stress.at(-1) !== "unstressed" || base.endsWith("l") ? base + base.at(-1) + "ing" : base + "ing";
  }
  if (base.endsWith("c")) return null;
  return `${base}ing`;
}

export function canonicalAtionActivityMeaning(word: { parts: readonly { role: string; sourceText?: string; gloss?: string }[]; semanticBaseText?: string; baseStressPattern?: string; derivedMeaning: string } | undefined): string | null {
  if (!word?.semanticBaseText) return null;
  const suffix = word.parts.at(-1);
  if (suffix?.role !== "suffix" || !["ation", "ion"].includes(suffix.sourceText ?? "")) return null;
  const gloss = suffix.gloss?.trim().replace(/[.!]$/u, "");
  const frame = ATION_MEANING_CHOICES.find(choice => choice.toLowerCase() === gloss?.toLowerCase())
    ?? (gloss?.toLowerCase() === "the act of" ? "The action of" : undefined);
  const ing = ationVerbIngForm(word.semanticBaseText.toLowerCase(), word.derivedMeaning, word.baseStressPattern);
  return frame && ing ? `${frame} ${ing}.` : null;
}

/** The learner studies the -ation spelling ending; true -ion parts remain
 * available separately for verbs ending in -ate. */
export function ationBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText, stem = word.teachingBaseText;
  if (!base || !stem || word.affixText !== "ation" || word.displayWord !== `${stem}ation` || base === stem) return null;
  const explanation = base.endsWith("ate") && stem === base.slice(0, -3)
    ? "Replace -ate with -ation. In the word parts, drop the final e and add -ion."
    : base.endsWith("e") && stem === base.slice(0, -1) ? "Drop the final silent e before adding -ation."
      : word.canonicalWordSum ? "Use the reviewed spelling change shown in this word's parts." : null;
  return explanation ? { base, stem, ending: "ation", result: word.displayWord, explanation } : null;
}
