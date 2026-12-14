import type { MorphologyIntroductionScreenV1, MorphologyWordSnapshot } from "@/lib/adle/morphology/payload";

/** Design copy uses the selected word facts; it is not a published lesson. */
export function diaTeachingScreens(words: readonly MorphologyWordSnapshot[]): MorphologyIntroductionScreenV1[] {
  return [
    { id: "prefix", morphologyLayout: "intro", model: { prefix: "dia", base: "meter", result: "diameter" }, title: "What is a prefix?", paragraphs: [
      "A prefix is a word part that goes before a base or root and adds meaning.",
      "Some roots cannot stand alone as everyday English words. Let's look at their clues together!",
    ], ctaLabel: "Meet dia-" },
    { id: "dia-meanings", morphologyLayout: "row", title: "The Greek prefix dia-", paragraphs: [
      "Dia- comes from Greek. We meet it in maths, science, medicine and words about speaking.",
      "Three meanings we'll explore:",
    ], sections: [
      { heading: "Through or across", paragraphs: ["Through something, or from one side to another.", "Diameter: measure across."] },
      { heading: "Apart", paragraphs: ["Separating things or telling them apart.", "Dialysis: separate waste from blood."] },
      { heading: "Between", paragraphs: ["Words and ideas passing between people.", "Dialogue: a conversation."] },
    ], ctaLabel: "Explore the parts" },
    { id: "dia-parts", morphologyLayout: "table", title: "How do the parts help?", paragraphs: [], sections: [{ paragraphs: [], comparison: {
      columns: ["Word and its parts", "What each part means", "The word today"],
      rows: words.map(word => [`${word.displayWord}\n${word.parts.map(part => part.text).join(" + ")}`,
        word.parts.map(part => `${part.text}: ${part.gloss ?? "review its meaning"}`).join("\n"),
        word.derivedMeaning]),
    } }], meaningCallout: "Word history gives us clues. A word's meaning today can be more specific than its parts.",
    ctaLabel: "Find spelling clues" },
    { id: "dia-spelling", morphologyLayout: "rules", title: "Spelling rules and clues", paragraphs: [
      "Use the spelling pattern, subject and meaning together.",
    ], sections: [
      { heading: "1 · d-i-a", paragraphs: ["In today's words, spell the prefix d-i-a.", "diameter · diagonal · dialogue"] },
      { heading: "2 · Subject clue", paragraphs: ["Maths, science and medicine often use Greek parts.", "Hear the start of diagram? Try dia-, then check."] },
      { heading: "3 · Meaning clue", paragraphs: ["Through, across, apart or between may suggest dia-.", "Check: diary, diamond and dial have different histories."] },
    ], meaningCallout: "These are spelling clues, not guarantees. Greek dia- also has a di- variant. The parts explain historical formation, rather than a prefix added to a modern English base.",
    ctaLabel: "Meet today's words" },
    { id: "words", title: "Meet today's words", paragraphs: ["Read each word and its complete meaning. Keep every part in view."],
      wordCards: words.map(word => ({ base: word.parts.map(part => part.text).join(" + "), derived: word.displayWord, meaning: word.derivedMeaning })),
      ctaLabel: "Start practising" },
  ];
}

/** Proposed connection copy for local owner review; not published Dictionary facts. */
export const diaMeaningConnections: Readonly<Record<string, string>> = {
  diameter: "Dia- gives the across clue; meter means measure. Together they help us remember a measurement across a circle through its centre.",
  diagonal: "Dia- means across and gon points to an angle or corner. The suffix -al means relating to. Together they help us remember a line across a shape between non-adjacent corners.",
  diagonally: "Dia- gives across, gon gives angle or corner, and -al means relating to. Adding -ly gives in a particular way: in a slanting way across something.",
  diagram: "The Greek history is about drawing or marking out lines. Dia- and gram give that historical clue; today a diagram is a drawing that explains something using lines, shapes or symbols.",
  dialogue: "Dia- gives between, and logue points to speech. These clues connect to words and ideas exchanged in a conversation. There can be more than two people.",
  dialysis: "Dia- gives apart and lysis gives loosening or separation. These historical clues connect to separating substances; medical dialysis specifically separates waste substances from the blood.",
};
