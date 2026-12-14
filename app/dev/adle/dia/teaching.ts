import type { MorphologyIntroductionScreenV1, MorphologyWordSnapshot } from "@/lib/adle/morphology/payload";

/** Design copy uses the selected word facts; it is not a published lesson. */
export function diaTeachingScreens(words: readonly MorphologyWordSnapshot[]): MorphologyIntroductionScreenV1[] {
  return [
    { id: "prefix", title: "What is a prefix?", paragraphs: [
      "A prefix is a word part that goes before a base or root and adds meaning.",
      "Some roots cannot stand alone as everyday English words. Let's look at their clues together!",
    ], ctaLabel: "Meet dia-" },
    { id: "dia-meanings", title: "The Greek prefix dia-", paragraphs: [
      "Dia- comes from Ancient Greek. We meet it in maths, science, medicine and words about speaking.",
      "Three meanings we'll explore:",
    ], sections: [
      { heading: "Through or across", paragraphs: ["Passing through something or going from one side to another."] },
      { heading: "Apart", paragraphs: ["Separating things or telling them apart."] },
      { heading: "Between", paragraphs: ["Exchanging words and ideas between people."] },
    ], ctaLabel: "Explore the parts" },
    { id: "dia-parts", title: "How do the parts help?", paragraphs: [
      "Look at the prefix, the root and any suffixes. Each part can give us a clue.",
      "A word's history can explain why it contains dia-. We still learn its complete meaning today.",
    ], sections: words.map(word => ({ heading: word.parts.map(part => part.text).join(" + "),
      paragraphs: [word.parts.map(part => `${part.text}: ${part.gloss ?? "review its meaning"}`).join("; "), word.derivedMeaning] })),
    ctaLabel: "Find spelling clues" },
    { id: "dia-spelling", title: "Spelling clues", paragraphs: [
      "In today's words, dia- is spelt d-i-a.",
      "Sound, subject and meaning can help you remember a known spelling. Check the whole word.",
      "Look for through, across, apart or between clues. Letters alone do not prove that dia- is a prefix: diary, diamond and dial have different histories.",
    ], meaningCallout: "The Greek parts explain word history. They do not always show a prefix being added to a modern English base word.",
    ctaLabel: "Meet today's words" },
    { id: "words", title: "Meet today's words", paragraphs: ["Read each word and its complete meaning. Keep every part in view."],
      wordCards: words.map(word => ({ base: word.parts.map(part => part.text).join(" + "), derived: word.displayWord, meaning: word.derivedMeaning })),
      ctaLabel: "Start practising" },
  ];
}
