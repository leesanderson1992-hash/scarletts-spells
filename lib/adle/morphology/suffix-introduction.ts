/** Canonical examples plus explicitly authored lesson teaching decisions. */
export type SuffixIntroductionExample = {
  affix: string; base: string; word: string; meaning: string; wordSum?: string;
  teachingNote?: string;
  /** Approved related adjective in a base → adjective → adverb chain. */
  adjective?: string;
};
export type SuffixRuleGroup = {
  heading: string; paragraphs: string[]; examples: SuffixIntroductionExample[];
  afterParagraphs?: string[];
};
