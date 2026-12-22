import type { IngDoublingPattern } from "./contracts";

/** -ed may add zero or one syllable. Read stress from the complete base. */
export function reviewedEdDoublingPattern(base: string, pronunciation: {
  spokenSyllableCount: number | null; stressPattern: string;
} | undefined): IngDoublingPattern | undefined {
  if (!pronunciation || !/^[a-z]+$/.test(base) || !/[aeiou][b-df-hj-np-tv-z]$/.test(base) || /[wxy]$/.test(base)) return undefined;
  const stress=pronunciation.stressPattern.split("-");
  if (!stress.length || stress.length!==pronunciation.spokenSyllableCount) return undefined;
  const singleVowel=!/[aeiou]{2}[b-df-hj-np-tv-z]$/.test(base)||/qu[aeiou][b-df-hj-np-tv-z]$/.test(base);
  if(!singleVowel)return undefined;
  if(base.endsWith("l")&&stress.length>1&&stress.at(-1)==="unstressed")return "british_final_l";
  if(stress.at(-1)!=="primary")return undefined;
  return stress.length===1?"short_cvc":"stressed_final_syllable";
}

/** The reviewed -ing pronunciation preserves base stress and adds one syllable. */
export function reviewedIngDoublingPattern(base: string, pronunciation: {
  spokenSyllableCount: number | null; stressPattern: string;
} | undefined): IngDoublingPattern | undefined {
  if (!pronunciation || !/^[a-z]+$/.test(base) || !/[aeiou][b-df-hj-np-tv-z]$/.test(base)
    || /[wxy]$/.test(base)) return undefined;
  const stress = pronunciation.stressPattern.split("-");
  if (stress.length !== pronunciation.spokenSyllableCount || stress.at(-1) !== "unstressed") return undefined;
  if (stress.length >= 3 && base.endsWith("l") && stress.at(-2) === "unstressed") return "british_final_l";
  // A vowel digraph does not take the short-base doubling rule; qu is one consonant spelling.
  const singleVowel = !/[aeiou]{2}[b-df-hj-np-tv-z]$/.test(base) || /qu[aeiou][b-df-hj-np-tv-z]$/.test(base);
  if (stress.at(-2) !== "primary" || !singleVowel) return undefined;
  return stress.length === 2 ? "short_cvc" : stress.length >= 3 ? "stressed_final_syllable" : undefined;
}

export function ingDoublingExplanation(base: string, pattern: IngDoublingPattern | undefined) {
  const letter = base.at(-1);
  return pattern === "british_final_l"
    ? "In British spelling, double the final l before adding -ing, even when the last base syllable is unstressed."
    : pattern === "stressed_final_syllable"
      ? `The last base syllable is stressed, so double the final ${letter} before adding -ing.`
      : `After the short vowel in this one-syllable base, double the final ${letter} before adding -ing.`;
}
