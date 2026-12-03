import type { CanonicalLatinRootWord } from "./latin-root-word-facts";

/** Re-reviewing identical approved facts can create a new morphology event.
 * These two audit fields do not change any lesson activity. All lexical,
 * family, pronunciation, part, join and transformation facts remain exact. */
export function rootWordContent(word: CanonicalLatinRootWord) {
  const { reviewedAt: _reviewedAt, morphologyId: _morphologyId, ...content } = word;
  void _reviewedAt; void _morphologyId;
  return content;
}

export function rootDictionaryContent(dictionary: { families: readonly unknown[]; words: readonly CanonicalLatinRootWord[] }) {
  return { families: dictionary.families, words: dictionary.words.map(rootWordContent) };
}
