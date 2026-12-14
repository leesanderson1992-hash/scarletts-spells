import type { MorphologyLessonPayloadV1, MorphologyIntroductionScreenV1 } from "./payload";

export type ResolvedMorphologyTeachingPages = {
  pageCountPolicy?: "four_reading_pages_v1";
  pages: Array<{
    id: string;
    type: "teaching";
    eyebrow: "Learn";
    title: string;
    paragraphs: string[];
    callout?: string;
    model?: { first: string; second: string; result: string };
    examples: Array<{ text: string; explanation: string }>;
    sections?: MorphologyIntroductionScreenV1["sections"];
    prefixShapeShifters?: boolean;
    morphologyLayout?: MorphologyIntroductionScreenV1["morphologyLayout"];
  }>;
  meetWords: {
    words: Array<{ id: string; word: string; wordParts: string[]; detail: string }>;
  };
};

/** Pure authority shared by the morphology runtime UI and snapshot compilers. */
export function resolveMorphologyTeachingPages(
  payload: MorphologyLessonPayloadV1,
): ResolvedMorphologyTeachingPages {
  const screens = (payload.activities.find((activity) => activity.type === "introduction")?.introScreens ?? [])
    .filter((screen) => !["words", "review-words", "ready"].includes(screen.id));
  return {
    ...(payload.microSkillId === "D4_MOR_PREFIXES_DIA" ? { pageCountPolicy: "four_reading_pages_v1" as const } : {}),
    pages: screens.map((screen) => ({
      id: screen.id,
      type: "teaching" as const,
      eyebrow: "Learn" as const,
      title: screen.title,
      ...(payload.microSkillId === "D4_MOR_PREFIXES_IN_IM_IL_IR" && ["teaching-cards", "profile"].includes(screen.id)
        ? { prefixShapeShifters: true, title: "The prefix shape-shifters" } : {}),
      paragraphs: screen.paragraphs,
      ...(screen.morphologyLayout ? { morphologyLayout: screen.morphologyLayout } : {}),
      ...(screen.sections ? { sections: screen.sections } : {}),
      ...(screen.meaningCallout ? { callout: screen.meaningCallout } : {}),
      ...(screen.model ? { model: { first: screen.model.prefix, second: screen.model.base, result: screen.model.result } } : {}),
      examples: [
        ...(screen.wordCards ?? []).map((card) => ({ text: `${card.base} → ${card.derived}`, explanation: card.meaning })),
        ...(screen.examples ?? []).map((example) => ({ text: `${example.prefix} + ${example.base} → ${example.word}`, explanation: example.meaning })),
        ...(screen.teachingCards ?? []).map((card) => ({ text: `${card.text}: ${card.label}`, explanation: `${card.meaning}. ${card.rules.join(" ")}` })),
      ],
    })),
    meetWords: {
      words: payload.words.lesson.map((word) => ({
        id: word.canonicalWordId,
        word: word.displayWord,
        wordParts: word.parts.map((part) => part.text),
        detail: word.derivedMeaning,
      })),
    },
  };
}
