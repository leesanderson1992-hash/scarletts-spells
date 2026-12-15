import { randomUUID } from "node:crypto";
import { canonicalDegreeFamily } from "../../lib/adle/inflection/canonical-family";
import {
  emptyMetadata,
  emptyMorphology,
  type WordDraftPayload,
} from "../../lib/teaching-dictionary-manager/contracts";
import {
  COMPARATIVE_ELIGIBILITY,
  comparativeForms,
} from "../../lib/teaching-dictionary-manager/comparative-workbook";
const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR";
export function canonicalFixtureFamily(
  base: string,
  mutate?: (input: Parameters<typeof canonicalDegreeFamily>[0]) => void,
) {
  const forms = comparativeForms(base, skill);
  const words = forms.map((word, i) => {
    const id = randomUUID(),
      meaning =
        i === 0
          ? `The reviewed ${base} adjective meaning`
          : `The reviewed ${word} meaning`,
      senseId = `test:${word}`,
      sentence = `This object is ${word}.`;
    const parts = [
      {
        id: "base",
        kind: "base",
        sourceText: base,
        surfaceText: base,
        gloss: `The reviewed ${base} adjective meaning`,
        displayRange: { start: 0, end: base.length },
      },
      ...(i
        ? [
            {
              id: "suffix",
              kind: "suffix",
              sourceText: i === 1 ? "er" : "est",
              surfaceText: i === 1 ? "er" : "est",
              gloss:
                i === 1 ? "more of the quality" : "the most of the quality",
              displayRange: { start: base.length, end: word.length },
            },
          ]
        : []),
    ];
    const payload: WordDraftPayload = {
      displayWord: word,
      definition: meaning,
      dictationSentence: sentence,
      dictationTargetTokenIndex: 3,
      writtenSyllableBreakdown:
        (base === "clever" ? "clev·er" : base) +
        (i ? `·${i === 1 ? "er" : "est"}` : ""),
      ageBand: "middle_primary",
      frequencyBand: "high",
      complexityBand: "low",
      metadata: { ...emptyMetadata(), has_schwa: false },
      canonicalMorphology: {
        ...emptyMorphology(),
        analysisStatus: "approved",
        parts,
        joins: i
          ? [{ afterPartId: "base", beforePartId: "suffix", joinType: "none" }]
          : [],
        wordSum: `${base}${i ? ` + ${i === 1 ? "er" : "est"}` : ""} → ${word}`,
      },
      senseSet: {
        senses: [
          {
            id: senseId,
            definition: meaning,
            partOfSpeech: "adjective",
            pronunciationId: "p",
            dictationSentence: sentence,
            dictationTargetTokenIndex: 3,
          },
        ],
        pronunciations: [
          {
            id: "p",
            ipa: "/test/",
            spokenSyllableCount: base === "clever" ? (i ? 3 : 2) : i ? 2 : 1,
            stressPattern:
              base === "clever"
                ? i
                  ? "primary-unstressed-unstressed"
                  : "primary-unstressed"
                : i
                  ? "primary-unstressed"
                  : "primary",
          },
        ],
      },
      provenance: {
        sourceCategory: "internal_authored",
        sourceName: "Disposable synthetic regression",
        sourceUrl: "",
        sourceLicence: "",
        sourceUseNote: "Test only",
        confidence: "high",
      },
      skillKeys: [skill],
      routeContents: [],
    };
    return { id, payload, senseId };
  });
  const input: Parameters<typeof canonicalDegreeFamily>[0] = {
    skill,
    base,
    familyKey: `test:${base}`,
    words,
    choices: {
      comparison_base: base,
      comparison_base_sense: "",
      comparison_eligibility: COMPARATIVE_ELIGIBILITY[1],
      comparison_paired_sentence: `This is ${forms[1]} than that, and this is the ${forms[2]} of the group.`,
      comparison_paired_sentence_est_first: `This is the ${forms[2]} of the group, and that is ${forms[1]} than the other one.`,
    },
    reviewer: "synthetic-test",
    approval: "synthetic-test",
  };
  mutate?.(input);
  return canonicalDegreeFamily(input);
}
