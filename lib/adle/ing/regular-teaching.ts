import type { TeachingPageConfig } from "@/components/adle/first-impression/teaching-pages";
import type { DegreeWord } from "../inflection/contracts";

export const REGULAR_ING_EXAMPLE_BASES = ["bark", "jump", "help", "read", "look", "play", "carry", "park", "wash", "rain", "grow", "fix", "happen", "visit"] as const;
export interface RegularIngTeachingV2 {
  version: 2;
  examples: { canonicalWordId: string; word: string; facts: NonNullable<DegreeWord["facts"]> }[];
}

/** Sentence roles are authored grammar, while spelling and lexical facts are Dictionary-owned. */
export function regularIngTeachingPages(review: RegularIngTeachingV2): TeachingPageConfig[] {
  if (review.version !== 2) throw Error("regular_ing_teaching_version_invalid");
  const entries = new Map(review.examples.map(e => [e.word, e]));
  if (entries.size !== review.examples.length || entries.size !== REGULAR_ING_EXAMPLE_BASES.length * 2)
    throw Error("regular_ing_examples_not_distinct");
  const forms = (base: string): [string, string, string] => {
    const b = entries.get(base), w = entries.get(base + "ing");
    const part = w?.facts.parts.find(p => p.kind === "base" && p.sourceText === base);
    const suffix = w?.facts.parts.find(p => p.kind === "suffix" && p.sourceText === "ing" && p.surfaceText === "ing");
    if (!b?.canonicalWordId || !w?.canonicalWordId || !b.facts.senseId || !w.facts.senseId
      || !b.facts.meaning || !w.facts.meaning || part?.gloss !== b.facts.meaning || !suffix
      || w.facts.parts.map(p => p.surfaceText).join("") !== w.word)
      throw Error(`regular_ing_example_facts_incomplete:${base}`);
    return [b.word, `${b.word} + ${suffix.sourceText}`, w.word];
  };
  for (const base of REGULAR_ING_EXAMPLE_BASES) forms(base);
  const arrows = (bases: string[]) => bases.map(base => { const [b, , w] = forms(base); return `${b} → ${w}`; }).join(" · ");
  const common = { type: "teaching" as const, ingTeaching: true, suffixExplanationEmphasis: ["-ing", "final y", "an i"] };
  return [
    { ...common, id: "why-ing", title: "Why do we add -ing?", paragraphs: [
      "We add the suffix -ing to verbs to show an action in progress, name an activity or describe someone or something.",
      "The basic meaning of the word stays the same, but its job in the sentence can change.",
    ], baseWordFeature: { kind: "maths_table", label: "How an -ing word works in a sentence", columns: ["Word type", "What it does", "Example"], emphasis: ["barking"], rows: [
      ["Verb", "Shows an action in progress.", "The dog is barking."],
      ["Noun (gerund)", "Names an action or activity.", "Barking is noisy."],
      ["Adjective", "Describes someone or something.", "The barking dog woke me up."],
    ] } },
    { ...common, id: "ing-rule", title: "Keeping the base word the same", paragraphs: [
      "For many verbs, we simply add -ing to the end of the base word without changing its spelling.",
    ], baseWordFeature: { kind: "maths_table", label: "Add -ing without changing the base", columns: ["Base word", "Add -ing", "New word"], rows: ["jump", "help", "read", "look", "play", "carry"].map(forms) },
    sections: [{ paragraphs: ["The same spelling rules apply whether the new word is used as a verb, noun or adjective."] }] },
    { ...common, id: "ing-unchanged-clues", title: "When do we keep the base word the same?", paragraphs: [
      "We can usually add -ing without changing the spelling of the base word when:",
    ], sections: [
      { tone: "gold", heading: "1. The word ends in two consonant letters.", paragraphs: [arrows(["jump", "park", "wash"])] },
      { tone: "gold", heading: "2. The word has a vowel digraph before its final consonant.", paragraphs: [arrows(["rain", "read", "look"])] },
      { tone: "gold", heading: "3. The word ends in w, x or y.", paragraphs: [arrows(["grow", "fix", "carry"])], afterParagraphs: ["Remember: When adding -ing, we do not change a final y to an i."] },
      { heading: "Longer base words", paragraphs: ["Some longer verbs also keep their spelling when the last syllable is unstressed.", arrows(["happen", "visit"])] },
    ] },
  ];
}
