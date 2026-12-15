import fs from "node:fs";
import assert from "node:assert/strict";
import { readReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import { prepareReviewedCsv } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import { canonicalDegreeFamily } from "../lib/adle/inflection/canonical-family";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import {
  emptyMetadata,
  emptyMorphology,
  type WordDraftPayload,
} from "../lib/teaching-dictionary-manager/contracts";
(async () => {
  const dir = process.argv[2];
  if (!dir)
    throw new Error("Supply the private owner-workbook audit directory.");
  const bytes = fs.readFileSync(
    `${dir}/regular-comparisons-16-families-review.xlsx`,
  );
  const result = await readReviewWorkbook(
    bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer,
    "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR",
  );
  const groups = prepareReviewedCsv(result.csv);
  const issues = groups
    .filter((g) => g.error)
    .map((g) => ({ word: g.word, error: g.error }));
  const bundles = groups.flatMap((g) => (g.bundle ? [g.bundle] : []));
  const selected = bundles.flatMap((b) =>
    b.analyses
      .filter((a) =>
        a.requestedSkillKeys.includes("D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR"),
      )
      .map((a) => ({
        word: b.displayWord,
        senseId: a.senseId,
        pos: b.senseSet.senses.find((s) => s.id === a.senseId)?.partOfSpeech,
        parts: a.parts,
        joins: a.joins,
        wordSum: a.wordSum,
      })),
  );
  assert.equal(selected.length, 48);
  assert.equal(new Set(selected.map((s) => s.word)).size, 48);
  assert(selected.every((s) => s.pos === "adjective"));
  assert.equal(issues.length, 0, JSON.stringify(issues));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    bytes as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );
  const sheet = workbook.getWorksheet("Words to review")!;
  const h = sheet.getRow(3).values as string[];
  const missing: { word: string; fields: string[] }[] = [];
  let yes = 0;
  sheet.eachRow((r, i) => {
    if (i < 4 || r.getCell(h.indexOf("Use in lesson")).text !== "Yes") return;
    yes++;
    const word = r.getCell(h.indexOf("Word")).text;
    const fields = ["Frequency band", "Complexity band"].filter(
      (k) => !r.getCell(h.indexOf(k)).text,
    );
    if (fields.length) missing.push({ word, fields });
  });
  assert.equal(yes, 48);
  assert.equal(missing.length, 0, JSON.stringify(missing));
  const prepared = new Map<
    string,
    { id: string; payload: WordDraftPayload; senseId: string; row: number }
  >();
  for (const group of groups) {
    const bundle = group.bundle!;
    const index = bundle.analyses.findIndex((a) => a.requestedSkillKeys.length);
    const analysis = bundle.analyses[index];
    const sense = bundle.senseSet.senses.find(
      (s) => s.id === analysis.senseId,
    )!;
    const row = result.rowNumbers[group.rows[index] - 2];
    const bands = result.suffixFacts.get(row)!;
    prepared.set(bundle.displayWord, {
      id: bundle.wordId || randomUUID(),
      senseId: sense.id,
      row,
      payload: {
        displayWord: bundle.displayWord,
        definition: sense.definition,
        dictationSentence: sense.dictationSentence!,
        dictationTargetTokenIndex: sense.dictationTargetTokenIndex!,
        senseSet: bundle.senseSet,
        writtenSyllableBreakdown: result.dictionaryDivisions.get(row)!,
        ageBand: bands.age_band,
        frequencyBand: bands.frequency_band,
        complexityBand: bands.complexity_band,
        metadata: { ...emptyMetadata(), has_schwa: bands.has_schwa === "Yes" },
        canonicalMorphology: {
          ...emptyMorphology(),
          analysisStatus: "approved",
          parts: analysis.parts,
          joins: analysis.joins,
          transformations: analysis.transformations,
          wordSum: analysis.wordSum,
        },
        provenance: {
          sourceCategory: "internal_authored",
          sourceName: "Owner-approved workbook read-only compiler preflight",
          sourceUrl: "",
          sourceLicence: "",
          sourceUseNote: "Preflight only; no approval/publication RPC",
          confidence: "high",
        },
        skillKeys: [],
        routeContents: [],
      },
    });
  }
  const bases = [
    ...new Set(
      [...result.comparativeFacts.values()].map((c) => c.comparison_base),
    ),
  ];
  const compiled = bases.map((base) => {
    const words = [base, base + "er", base + "est"].map(
      (w) => prepared.get(w)!,
    );
    assert(words.every(Boolean));
    return canonicalDegreeFamily({
      skill: "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR",
      base,
      familyKey: "preflight-only:" + base,
      words,
      choices: result.comparativeFacts.get(words[0].row)!,
      reviewer: "Explicit owner approval receipt; read-only preflight",
      approval: "No database publication",
    });
  });
  assert.equal(compiled.length, 16);
  assert(compiled.every((f) => f.content.pairedSentenceVariants?.length === 2));
  const report = {
    passed: true,
    compiledFamilies: 16,
    compiledContexts: 32,
    newWordIdsAreInMemoryPlaceholders: true,
    selectedWords: 48,
    selectedAdjectiveMeanings: 48,
    totalPreservedMeaningRows: bundles.reduce(
      (n, b) => n + b.senseSet.senses.length,
      0,
    ),
    nativeParserIssues: issues,
    pendingFamilyTasks: result.pendingFamilies.map((t) => ({
      word: t.word,
      base: t.base,
      row: t.row,
    })),
    missingReviewedBands: missing,
    uploadMutatedDatabase: false,
  };
  fs.writeFileSync(
    `${dir}/approved-roster-preflight.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
