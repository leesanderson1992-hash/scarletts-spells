/** Read-only source snapshots -> native review workbook. Proposed facts never grant approval. */
import fs from "node:fs";
import { buildReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import {
  COMPARATIVE_ELIGIBILITY,
  type ComparativeWorkbookFacts,
} from "../lib/teaching-dictionary-manager/comparative-workbook";
import type { SuffixWorkbookFacts } from "../lib/teaching-dictionary-manager/able-ible-workbook";
import type { CanonicalPart } from "../lib/teaching-dictionary-manager/canonical-morphology";
const directory = process.argv[2];
if (!directory)
  throw new Error("Supply the private read-only roster snapshot directory.");
const rows = JSON.parse(
  fs.readFileSync(`${directory}/current-roster-facts.json`, "utf8"),
);
const legacy = JSON.parse(
  fs.readFileSync(`${directory}/legacy-roster-parts.json`, "utf8"),
);
const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR";
const bundles: MultiSenseCsvBundle[] = [],
  notes = new Map<string, string>(),
  families = new Map<string, string[]>(),
  comparison = new Map<string, ComparativeWorkbookFacts>(),
  bands = new Map<string, SuffixWorkbookFacts>(),
  divisions = new Map<string, string>();
const nouns: Record<string, string> = {
  fast: "runner",
  tall: "tree",
  small: "button",
  long: "ribbon",
  old: "toy",
  cold: "drink",
  quick: "rabbit",
  loud: "sound",
  low: "shelf",
  rich: "sauce",
  slow: "train",
  calm: "dog",
  hard: "puzzle",
  smart: "robot",
  strong: "rope",
  clever: "robot",
};
for (const row of rows) {
  const word = row.word as string,
    base = row.base as string,
    baseRow = rows.find((r: typeof row) => r.word === base),
    baseMeaning =
      baseRow.sense_set?.senses?.find(
        (s: { partOfSpeech: string }) => s.partOfSpeech === "adjective",
      )?.definition ??
      baseRow.legacy_definition ??
      "";
  const degree = word === base ? 0 : word.endsWith("est") ? 2 : 1,
    key = row.id || word;
  const old = legacy.find((p: typeof row) => p.word === word);
  const draftMeaning = degree
    ? `The ${degree === 1 ? "comparative" : "superlative"} form of “${base}”${baseMeaning ? ` (${baseMeaning})` : ""}.`
    : "";
  const sentence =
    degree === 0
      ? `The ${base} ${nouns[base]} is here.`
      : degree === 1
        ? `The blue ${nouns[base]} is ${word} than the red one.`
        : `The blue ${nouns[base]} is the ${word} of the three.`;
  const set = row.sense_set ?? {
    senses: [
      {
        id: `review:${word}`,
        definition: row.legacy_definition ?? draftMeaning,
        partOfSpeech: "adjective",
        pronunciationId: `review-pronunciation:${word}`,
        dictationSentence: row.dictation?.sentence ?? sentence,
        dictationTargetTokenIndex:
          row.dictation?.target ?? (degree === 0 ? 1 : degree === 1 ? 4 : 5),
      },
    ],
    pronunciations: [
      {
        id: `review-pronunciation:${word}`,
        ipa: row.metadata?.ipa ?? "",
        spokenSyllableCount: Number(row.metadata?.count) || null,
        stressPattern: row.metadata?.stress ?? "",
      },
    ],
  };
  const analyses = set.senses.map((sense: { id: string }) => {
    const current = row.analyses?.find(
        (a: { senseId: string }) => a.senseId === sense.id,
      ),
      link = row.families?.find(
        (a: { senseId: string }) => a.senseId === sense.id,
      );
    let parts = current?.parts ??
      old?.parts ?? [
        {
          id: "base",
          kind: "base",
          sourceText: base,
          surfaceText: base,
          gloss: baseMeaning,
        },
        ...(degree
          ? [
              {
                id: "suffix",
                kind: "suffix",
                sourceText: degree === 1 ? "er" : "est",
                surfaceText: degree === 1 ? "er" : "est",
                gloss:
                  degree === 1
                    ? "more of the quality"
                    : "the most of the quality",
              },
            ]
          : []),
      ];
    let start = 0;
    parts = parts.map((part: CanonicalPart, i: number) => {
      const legacyPart = part as CanonicalPart & {
        text?: string;
        type?: string;
      };
      const surface = part.surfaceText ?? legacyPart.text ?? "";
      const normalized = {
        ...part,
        kind: part.kind ?? legacyPart.type,
        sourceText: part.sourceText ?? legacyPart.text ?? "",
        surfaceText: surface,
        id: part.id || `part_${i + 1}`,
        gloss: part.gloss ?? "",
        displayRange: part.displayRange ?? {
          start,
          end: start + surface.length,
        },
      };
      start += surface.length;
      return normalized;
    });
    const joins =
      current?.joins ??
      old?.joins ??
      parts
        .slice(1)
        .map((part: CanonicalPart, i: number) => ({
          afterPartId: parts[i].id,
          beforePartId: part.id,
          joinType: "none",
        }));
    return {
      senseId: sense.id,
      parts,
      joins,
      transformations: current?.transformations ?? old?.transformations ?? [],
      wordSum:
        current?.wordSum ??
        old?.word_sum ??
        `${parts.map((p: CanonicalPart) => p.sourceText).join(" + ")} → ${word}`,
      familyKey: link?.familyKey ?? "",
      componentPartId: link?.componentPartId ?? parts[0].id,
      relationshipKind:
        link?.relationshipKind ?? (degree ? "regular_inflection" : "free_base"),
      requestedSkillKeys: [],
    };
  });
  bundles.push({
    wordId: row.id ?? "",
    displayWord: word,
    sourceSenseReviewedAt: row.reviewed_at ?? "",
    senseSet: set,
    analyses,
  });
  notes.set(
    key,
    `${row.id ? "Existing Dictionary entry: approved values retained; review missing modern facts and lesson decisions." : "NEW ENTRY PROPOSAL: spelling approved for this roster; meaning, pronunciation and all facts require review."} ${!row.sense_set ? "Older facts and proposed missing fields are prefilled for review. " : ""}No approval is granted by this workbook. Choose the adjective meaning used consistently in all three forms.`,
  );
  comparison.set(key, {
    comparison_base: base,
    comparison_base_sense:
      baseRow.sense_set?.senses?.length === 1
        ? baseRow.sense_set.senses[0].id
        : "",
    comparison_eligibility: COMPARATIVE_ELIGIBILITY[0],
    comparison_paired_sentence: `The blue ${nouns[base]} is ${base}er than the red one, but the yellow one is the ${base}est of the three.`,
  });
  bands.set(key, {
    age_band: row.age_band ?? "",
    frequency_band: row.frequency_band ?? "",
    complexity_band: row.complexity_band ?? "",
    has_schwa:
      row.metadata?.schwa === true
        ? "Yes"
        : row.metadata?.schwa === false
          ? "No"
          : "",
  });
  if (row.metadata?.divisions) divisions.set(key, row.metadata.divisions);
  for (const f of row.families ?? [])
    families.set(base, [
      ...(families.get(base) ?? []),
      `${baseMeaning} | ${f.familyKey}`,
    ]);
}
(async () => {
  const bytes = await buildReviewWorkbook({
    skill,
    title: "Regular comparisons — 16 families / 48 forms — review proposals",
    bundles,
    notes,
    families,
    comparativeFacts: comparison,
    suffixFacts: bands,
    dictionaryDivisions: divisions,
  });
  const file = `${directory}/regular-comparisons-16-families-review.xlsx`;
  fs.writeFileSync(file, bytes);
  console.log(
    JSON.stringify({
      file,
      words: bundles.length,
      existing: rows.filter((r: { id: string }) => r.id).length,
      newEntries: rows.filter((r: { id: string }) => !r.id).length,
      approvedByGeneration: false,
    }),
  );
})();
