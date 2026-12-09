export type SuffixChoiceCard = {
  ending: "er" | "or" | "ar";
  label: string;
  title: string;
  explanation: string;
  examples: ReadonlyArray<{ base: string; word: string }>;
};

/** Reflow the frozen comparison; never invent examples or infer word facts. */
export function agentSuffixChoiceCards(rows: readonly (readonly string[])[]): SuffixChoiceCard[] | undefined {
  if (rows.length !== 6 || rows.some(row => row.length !== 2 || !row[0] || !row[1])) return;
  const choices = [
    { ending: "er", label: "Most popular", title: "-er", explanation: "The most frequent ending." },
    { ending: "or", label: "Ends in -ate?", title: "-ate → -ator", explanation: "Usually drop the e and add -or." },
    { ending: "ar", label: "Rare ending", title: "-ar", explanation: "Sneaky spellings to remember." },
  ] as const;
  const cards = choices.map(choice => ({ ...choice,
    examples: rows.filter(([, word]) => word.endsWith(choice.ending)).map(([base, word]) => ({ base, word })),
  }));
  if (cards.some(card => card.examples.length !== 2)
    || cards[1].examples.some(({ base, word }) => !base.endsWith("ate") || word !== `${base.slice(0, -1)}or`)) return;
  return cards;
}
