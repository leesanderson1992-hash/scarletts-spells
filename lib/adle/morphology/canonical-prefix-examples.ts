type Example = { prefix: string; base: string; word: string; meaning: string; prefixMeaning?: string };
type Introduction = { examples?: Example[]; teachingCards?: { text: string; example?: Example }[] };
type PublishedWord = { displayWord: string; prefixText?: string; prefixMeaning?: string;
  baseWord: string; derivedMeaning: string };

/** Curriculum instructions stay authored; word examples come from the same
 * published Dictionary projection as the target and practice activities. */
export function canonicalPrefixExamples<T extends Introduction>(intro: T, words: readonly PublishedWord[]): T {
  const example = (prefix: string, preferred?: string): Example | undefined => {
    const eligible = words.filter(word => word.prefixText === prefix);
    const word = eligible.find(word => word.displayWord === preferred)
      ?? [...eligible].sort((a, b) => a.displayWord.localeCompare(b.displayWord, "en-GB"))[0];
    return word ? { prefix, base: word.baseWord, word: word.displayWord, meaning: word.derivedMeaning,
      ...(word.prefixMeaning ? { prefixMeaning: word.prefixMeaning } : {}) } : undefined;
  };
  return { ...intro,
    ...(intro.examples ? { examples: intro.examples.flatMap(old => {
      const current = example(old.prefix, old.word);
      return current ? [current] : [];
    }) } : {}),
    ...(intro.teachingCards ? { teachingCards: intro.teachingCards.map(card => ({ ...card,
      example: example(card.text, card.example?.word),
    })) } : {}),
  };
}
