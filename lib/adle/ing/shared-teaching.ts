import type { TeachingPageConfig } from "@/components/adle/first-impression/teaching-pages";

/** Approved grammar copy shared by newly issued -ing lessons. */
export function sharedIngIntroduction(): TeachingPageConfig {
  return { type: "teaching", ingTeaching: true, id: "why-ing", title: "Why do we add -ing?",
    suffixExplanationEmphasis: ["-ing"], paragraphs: [
      "We add the suffix -ing to verbs to show an action in progress, name an activity or describe someone or something.",
      "The basic meaning of the word stays the same, but its job in the sentence can change.",
    ], baseWordFeature: { kind: "maths_table", label: "How an -ing word works in a sentence", columns: ["Word type", "What it does", "Example"], emphasis: ["barking"], rows: [
      ["Verb", "Shows an action in progress.", "The dog is barking."],
      ["Noun (gerund)", "Names an action or activity.", "Barking is noisy."],
      ["Adjective", "Describes someone or something.", "The barking dog woke me up."],
    ] } };
}

export function dropEIngTeachingPages(): TeachingPageConfig[] {
  const common = { type: "teaching" as const, ingTeaching: true, suffixExplanationEmphasis: ["-ing", "silent e", "-ee", "-oe", "-ye"] };
  return [sharedIngIntroduction(),
    { ...common, id: "ing-rule", title: "Dropping the final e", paragraphs: [
      "When a base word ends in a silent e, we usually remove the e before adding the suffix -ing.",
      "This is because -ing begins with a vowel.",
    ], ingDropEFormula: true },
    { ...common, id: "ing-drop-e-steps", title: "Applying the spelling rule", paragraphs: [],
      ingDropESteps: true, baseWordFeature: { kind: "maths_table", label: "Drop final e and add -ing", columns: ["Base word", "Drop the e", "Add -ing"],
        rows: ["make", "hope", "ride", "smile", "dance", "write", "bake", "move"].map(base => [base, base.slice(0, -1), base.slice(0, -1) + "ing"]) } },
    { ...common, id: "ing-keep-e", title: "When do we keep the final e?", paragraphs: [
      "We do not remove the final e when it is part of the vowel endings -ee, -oe or -ye in words such as these:",
    ], baseWordFeature: { kind: "maths_table", label: "Words that keep the final e", columns: ["Base word", "New word"], rows: ["see", "agree", "flee", "hoe", "dye"].map(base => [base, base + "ing"]) },
    sections: [{ heading: "singe → singeing", paragraphs: ["There are also some exceptions, such as singe → singeing, where keeping the e helps preserve the pronunciation and meaning of the word."] },
      { tone: "gold", paragraphs: ["Remember: We usually drop the silent e before adding -ing, but not every word ending in e follows this rule."] }] },
  ];
}

export function ieToYIngTeachingPages(): TeachingPageConfig[] {
  const common = { type: "teaching" as const, ingTeaching: true, suffixExplanationEmphasis: ["-ie", "-y", "-ing"] };
  return [sharedIngIntroduction(),
    { ...common, id: "ing-rule", title: "Changing -ie to -y", paragraphs: [
      "When a verb ends in -ie, we change the -ie to a -y before adding the suffix -ing.",
      "This prevents two letter i’s from appearing next to each other and preserves the vowel sound of the base word.",
    ], ingIeToYFormula: true },
    { ...common, id: "ing-ie-to-y-steps", title: "Applying the spelling rule", paragraphs: [], ingIeToYSteps: true,
      baseWordFeature: { kind: "maths_table", label: "Replace -ie with -y and add -ing", columns: ["Base word", "Replace -ie with -y", "Add -ing"],
        rows: ["tie", "lie", "die", "untie", "retie"].map(base => [base, base.slice(0, -2) + "y", base.slice(0, -2) + "ying"]) },
 },
  ];
}
