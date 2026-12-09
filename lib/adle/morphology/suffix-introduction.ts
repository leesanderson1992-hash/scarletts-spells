/** Canonical examples plus explicitly authored lesson teaching decisions. */
export type SuffixIntroductionExample = {
  affix: string; base: string; word: string; meaning: string; wordSum?: string;
  teachingNote?: string;
  /** Teaching-only content does not imply exercise-pool eligibility. */
  source?: "approved_lesson_example" | "published_dictionary";
  /** Approved related adjective in a base → adjective → adverb chain. */
  adjective?: string;
};
export type SuffixRuleGroup = {
  heading: string; paragraphs: string[]; examples: SuffixIntroductionExample[];
  afterParagraphs?: string[];
};
