import type {
  AdjectiveFamilyV1,
  ComparativeMicroSkill,
  DegreeWord,
} from "./contracts";
import { hasDoublingSpelling, hasReviewedShortVowel } from './doubling';
import { degreeRuleForSkill, adjectiveFamilyBlockers } from "./contracts";
import { createDraftDegreeFamilies, DEGREE_RULE_COPY } from "./content";
import type { WordDraftPayload } from "@/lib/teaching-dictionary-manager/contracts";
import type { CanonicalPart } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import {
  canonicalStructureBlockers,
  targetOccurrences,
  parseSyllableBreakdown,
} from "@/lib/teaching-dictionary-manager/authoring";
import { stressPatternErrors } from "@/lib/teaching-dictionary-manager/stress-pattern";
import {
  COMPARATIVE_ELIGIBILITY,
  comparativeForms,
  type ComparativeWorkbookFacts,
} from "@/lib/teaching-dictionary-manager/comparative-workbook";

/** Compile only frozen approved word facts plus explicit reviewed lesson decisions. */
export function canonicalDegreeFamily(input: {
  skill: ComparativeMicroSkill;
  base: string;
  familyKey: string;
  dictionaryFamilyKey?: string;
  words: { id: string; payload: WordDraftPayload; senseId: string }[];
  choices: ComparativeWorkbookFacts;
  reviewer: string;
  approval: string;
}): AdjectiveFamilyV1 {
  if (input.choices.comparison_eligibility !== COMPARATIVE_ELIGIBILITY[1])
    throw new Error(
      "Confirm that this meaning is a suitable gradable adjective accepting -er/-est.",
    );
  const forms = comparativeForms(input.base, input.skill);
  const words = forms.map((form, index): DegreeWord => {
    const item = input.words.find(
      (item) => item.payload.displayWord.toLowerCase() === form,
    );
    if (!item) throw new Error(`Add the missing Dictionary form “${form}”.`);
    const p = item.payload,
      sense = p.senseSet?.senses.find((s) => s.id === item.senseId),
      pronunciation = p.senseSet?.pronunciations.find(
        (s) => s.id === sense?.pronunciationId,
      );
    if (
      !sense ||
      !sense.definition.trim() ||
      sense.partOfSpeech !== "adjective" ||
      !pronunciation ||
      !sense.dictationSentence ||
      !Number.isInteger(sense.dictationTargetTokenIndex)
    )
      throw new Error(
        `${form}: review the adjective meaning, pronunciation and dictation target.`,
      );
    if (
      !pronunciation.ipa ||
      !pronunciation.spokenSyllableCount ||
      !pronunciation.stressPattern ||
      !p.writtenSyllableBreakdown
    )
      throw new Error(
        `${form}: review pronunciation, stress and spoken divisions.`,
      );
    if (
      parseSyllableBreakdown(form, p.writtenSyllableBreakdown)?.length !==
        pronunciation.spokenSyllableCount ||
      stressPatternErrors(
        pronunciation.stressPattern,
        pronunciation.spokenSyllableCount,
      ).length
    )
      throw new Error(
        `${form}: use one spelling-preserving division and stress value per spoken syllable.`,
      );
    if (canonicalStructureBlockers(p.canonicalMorphology, p.displayWord).length)
      throw new Error(`${form}: review canonical parts and joins.`);
    if (
      targetOccurrences(sense.dictationSentence, form).every(
        (i) => i !== sense.dictationTargetTokenIndex,
      )
    )
      throw new Error(`${form}: the dictation target position does not match.`);
    const parts = p.canonicalMorphology.parts as CanonicalPart[];
    const predecessor = input.words.find(item => item.payload.displayWord.toLowerCase() === input.base);
    if (index && predecessor && JSON.stringify(parts.slice(0, -1).map(part => [part.kind, part.sourceText]))
      !== JSON.stringify((predecessor.payload.canonicalMorphology.parts as CanonicalPart[])
        .map(part => [part.kind, part.sourceText])))
      throw new Error(`${form}: preserve the complete predecessor's canonical parts before adding the ending.`);
    if (
      index &&
      (parts.at(-1)?.kind !== "suffix" ||
        parts.at(-1)?.sourceText !== ["", "er", "est"][index] ||
        parts.at(-1)?.surfaceText !== ["", "er", "est"][index])
    )
      throw new Error(`${form}: review the selected inflectional ending.`);
    const stem =
      degreeRuleForSkill(input.skill) === "regular"
        ? input.base
        : forms[1].slice(0, -2);
    if (
      index &&
      parts
        .slice(0, -1)
        .map((p) => p.surfaceText)
        .join("") !== stem
    )
      throw new Error(
        `${form}: the complete predecessor spelling does not match this rule.`,
      );
    return {
      canonicalWordId: item.id,
      word: form,
      degree: (["base", "comparative", "superlative"] as const)[index],
      facts: {
        senseId: sense.id,
        meaning: sense.definition,
        pronunciation,
        spokenDivisions: p.writtenSyllableBreakdown,
        parts,
        joins: p.canonicalMorphology.joins,
        transformations: p.canonicalMorphology.transformations ?? [],
        wordSum: p.canonicalMorphology.wordSum,
        dictationSentence: sense.dictationSentence,
        dictationTargetTokenIndex: sense.dictationTargetTokenIndex!,
      },
    };
  }) as unknown as AdjectiveFamilyV1["words"];
  const pairedContext = (sentence: string, estFirst: boolean) => {
    const ordered = estFirst ? [words[2], words[1]] : [words[1], words[2]];
    const positions = ordered.map((word) =>
      targetOccurrences(sentence, word.word),
    );
    if (
      positions.some((p) => p.length !== 1) ||
      positions[0][0] >= positions[1][0]
    )
      throw new Error(
        `The ${estFirst ? "-est-first" : "-er-first"} paired context must contain each comparison form exactly once, in the indicated order.`,
      );
    const pattern = new RegExp(
      `\\b(${words[1].word}|${words[2].word})\\b`,
      "giu",
    );
    const segments = sentence.split(pattern).filter((_, i) => i % 2 === 0) as [
      string,
      string,
      string,
    ];
    if (segments.length !== 3)
      throw new Error("Review the paired dictation context.");
    return {
      id: `${input.familyKey}:canonical-paired${estFirst ? ":est-first" : ""}`,
      segments,
      targets: ordered.map((word) => ({
        ...word,
        audioText: word.word,
      })) as unknown as AdjectiveFamilyV1["content"]["pairedSentence"]["targets"],
    };
  };
  const primaryPair = pairedContext(
    input.choices.comparison_paired_sentence,
    false,
  );
  if (!input.choices.comparison_paired_sentence_est_first?.trim())
    throw new Error(
      "Add a reviewed -est-first paired context for this family.",
    );
  const reversedPair = pairedContext(
    input.choices.comparison_paired_sentence_est_first,
    true,
  );
  const rule = degreeRuleForSkill(input.skill),
    template = createDraftDegreeFamilies().find((f) => f.rule === rule)!;
  const gaps = words.slice(1).flatMap((w) => {
    const text = w.facts!.dictationSentence,
      match = new RegExp(`\\b${w.word}\\b`, "iu").exec(text);
    if (!match || targetOccurrences(text, w.word).length !== 1)
      throw new Error(
        `${w.word}: use exactly one occurrence in the build sentence.`,
      );
    return [0, 1].map((i) => ({
      id: `${input.familyKey}:${w.degree}:${i}`,
      degree: w.degree as "comparative" | "superlative",
      before: text.slice(0, match.index),
      after: text.slice(match.index + w.word.length),
    }));
  });
  const family: AdjectiveFamilyV1 = {
    schemaVersion: 1,
    familyKey: input.familyKey,
    ...(input.dictionaryFamilyKey && input.dictionaryFamilyKey !== input.familyKey
      ? { dictionaryFamilyKey: input.dictionaryFamilyKey } : {}),
    microSkillKey: input.skill,
    dialect: "en-GB",
    meaning: words[0].facts!.meaning,
    rule,
    words,
    transformations: ([1, 2] as const).map((i) => ({
      rule,
      baseFacts: words[0].facts,
      targetFacts: words[i].facts,
      base: input.base,
      stem: words[i].word.slice(0, i === 1 ? -2 : -3),
      ending: i === 1 ? "er" : "est",
      result: words[i].word,
      explanation: DEGREE_RULE_COPY[rule].explanation,
    })) as unknown as AdjectiveFamilyV1["transformations"],
    lexicalVerification: {
      adjective: true,
      gradable: true,
      acceptsErEst: true,
      childSuitable: true,
      oneSyllable: words[0].facts!.pronunciation.spokenSyllableCount === 1,
      shortVowelBeforeFinalConsonant:
        rule === "double_final_consonant"
          ? hasDoublingSpelling(input.base) && hasReviewedShortVowel(words[0].facts!.pronunciation.ipa)
          : null,
    },
    content: {
      gaps,
      pairedSentence: primaryPair,
      pairedSentenceVariants: [primaryPair, reversedPair],
      pairedContextOrderVersion: 1,
      questions: template.content.questions.map((q) => ({
        ...q,
        id: `${input.familyKey}:${q.kind}`,
      })) as unknown as AdjectiveFamilyV1["content"]["questions"],
    },
    rowStatus: "active",
    reviewStatus: "approved_for_first_exposure",
    provenance: {
      reviewerRef: input.reviewer,
      approvalRef: input.approval,
      contentVersion: "canonical_comparison_v2",
      sourceRefs: [
        "Reviewed Teaching Dictionary selected senses and workbook lesson decisions",
      ],
    },
  };
  const blockers = adjectiveFamilyBlockers(family);
  if (blockers.length) throw new Error(blockers.join("; "));
  return family;
}
