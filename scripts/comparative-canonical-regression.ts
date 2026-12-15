import { comparativeWorkbookFacts } from "../lib/teaching-dictionary-manager/comparative-workbook";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { selectDegreeFamilies } from "../lib/adle/inflection/selection";
import {
  compileComparativeLesson,
  validateComparativeLesson,
} from "../lib/adle/inflection/lesson";
import { buildReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";
import { canonicalFixtureFamily } from "./helpers/comparative-canonical-fixture";
const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR";
async function main() {
  const clever = canonicalFixtureFamily("clever"),
    loud = canonicalFixtureFamily("loud");
  assert.equal(clever.lexicalVerification.oneSyllable, false);
  assert.equal(
    clever.words[2].facts!.meaning,
    "The reviewed cleverest meaning",
  );
  assert.equal(clever.content.gaps[0].before, "This object is ");
  assert.equal(clever.content.pairedSentence.targets[0].word, "cleverer");
  assert.equal(
    clever.content.pairedSentenceVariants?.[1].targets[0].word,
    "cleverest",
  );
  const items = (ids: string[]) =>
    ids.map(
      (canonicalWordId, i) =>
        ({
          canonicalWordId,
          learningItemId: `test:${i}`,
          childId: "test",
          microSkillKey: skill,
          itemStatus: "pending",
          sourceKind: "verified_misspelling",
          sourceRef: "test",
          sourceAttemptText: null,
          reteachPriority: false,
          ejectedOn: null,
          intakeOn: "2026-12-15",
          rowStatus: "active",
        }) as const,
    );
  for (const targets of [
    [clever.words[1].canonicalWordId],
    [clever.words[1].canonicalWordId, clever.words[2].canonicalWordId],
    [clever.words[2].canonicalWordId, loud.words[1].canonicalWordId],
  ]) {
    const selected = selectDegreeFamilies(
      "test",
      skill,
      [clever, loud],
      items(targets),
    );
    assert(selected.ok);
    const lesson = compileComparativeLesson(selected, "test");
    assert(validateComparativeLesson(lesson));
    assert.equal(lesson.queuedTargets.length, targets.length);
    assert.equal(
      lesson.words.filter((w) => w.learningItemId).length,
      targets.length,
    );
    assert(
      lesson.teaching.meetWords.words.every((w) =>
        w.detail?.includes("reviewed"),
      ),
    );
    assert(lesson.cleaverTasks.every((t) => t.transformation.baseFacts));
    assert(lesson.dictationTasks.every((t) => t.targets.every((w) => w.facts)));
  }
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.words[0].payload.senseSet!.senses[0].definition = "";
      }),
    /meaning/,
  );
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.words[0].payload.writtenSyllableBreakdown = "clever";
      }),
    /division/,
  );
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.words[0].payload.senseSet!.pronunciations[0].stressPattern =
          "primary";
      }),
    /stress/,
  );
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.choices.comparison_eligibility = "Review";
      }),
    /gradable/,
  );
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.choices.comparison_paired_sentence =
          "This has no comparison forms.";
      }),
    /paired context/,
  );
  assert.throws(
    () =>
      canonicalFixtureFamily("clever", (input) => {
        input.choices.comparison_paired_sentence_est_first = "";
      }),
    /-est-first/,
  );
  const selectedForOrders = selectDegreeFamilies(
    "test",
    skill,
    [clever, loud],
    items([clever.words[1].canonicalWordId, clever.words[2].canonicalWordId]),
  );
  assert(selectedForOrders.ok);
  const firstOrder = compileComparativeLesson(selectedForOrders, "order:0");
  const otherOrder = compileComparativeLesson(selectedForOrders, "order:1");
  for (const lesson of [firstOrder, otherOrder]) {
    assert(validateComparativeLesson(lesson));
    assert.notEqual(
      lesson.dictationTasks[0].targets[0].degree,
      lesson.dictationTasks[1].targets[0].degree,
    );
  }
  assert.notEqual(
    firstOrder.dictationTasks[0].targets[0].degree,
    otherOrder.dictationTasks[0].targets[0].degree,
  );
  assert.deepEqual(
    compileComparativeLesson(selectedForOrders, "order:0"),
    firstOrder,
  );
  assert.equal(
    comparativeWorkbookFacts({ comparison_base: "clever" })
      .comparison_paired_sentence_est_first,
    undefined,
  );
  assert.equal(
    comparativeWorkbookFacts({
      comparison_base: "clever",
      comparison_paired_sentence_est_first: "",
    }).comparison_paired_sentence_est_first,
    "",
  );
  const orderCombinations = new Set(
    [0, 1, 2, 3].map((n) => {
      const l = compileComparativeLesson(selectedForOrders, `audio-order:${n}`);
      const task = l.dictationTasks[0];
      return `${task.targets[0].degree}:${task.targets[task.audioOrder[0]].degree}`;
    }),
  );
  assert.equal(
    orderCombinations.size,
    4,
    "Text and word-audio order vary independently",
  );
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(
    (await buildReviewWorkbook({
      skill,
      title: "Test",
      bundles: [],
      families: new Map(),
      notes: new Map(),
    })) as unknown as Parameters<typeof book.xlsx.load>[0],
  );
  const sheet = book.getWorksheet("Words to review")!,
    headers = sheet.getRow(3).values as string[];
  for (const h of [
    "Complete adjective base",
    "Adjective eligibility",
    "Paired comparison dictation sentence",
    "Paired dictation context (-est first)",
    "Age band",
    "Frequency band",
    "Complexity band",
  ])
    assert(headers.includes(h), h);
  assert(
    sheet
      .getRow(4)
      .getCell(headers.indexOf("Adjective eligibility"))
      .dataValidation.formulae?.[0].includes("Reviewed"),
  );
  assert(book.getWorksheet("Supporting bases"));
  const freshBook = new ExcelJS.Workbook();
  const freshFacts = clever.words[1].facts!;
  await freshBook.xlsx.load(
    (await buildReviewWorkbook({
      skill,
      title: "New word spoken divisions",
      bundles: [
        {
          wordId: "",
          displayWord: "cleverer",
          sourceSenseReviewedAt: "",
          senseSet: {
            senses: [
              {
                id: freshFacts.senseId,
                definition: freshFacts.meaning,
                partOfSpeech: "adjective",
                pronunciationId: freshFacts.pronunciation.id,
                dictationSentence: freshFacts.dictationSentence,
                dictationTargetTokenIndex: freshFacts.dictationTargetTokenIndex,
              },
            ],
            pronunciations: [freshFacts.pronunciation],
          },
          analyses: [],
        },
      ],
      notes: new Map([
        ["cleverer", "Owner approval retained for this new word"],
      ]),
      families: new Map(),
      requestedSenses: new Map([["cleverer", freshFacts.senseId]]),
      dictionaryDivisions: new Map([["cleverer", "clev·er·er"]]),
    })) as unknown as Parameters<typeof freshBook.xlsx.load>[0],
  );
  const freshSheet = freshBook.getWorksheet("Words to review")!;
  const freshHeaders = freshSheet.getRow(3).values as string[];
  assert.equal(
    freshSheet
      .getRow(4)
      .getCell(freshHeaders.indexOf("Dictionary spoken syllable divisions"))
      .text,
    "clev·er·er",
    "New words must retain prefilled spoken divisions before they have a Dictionary ID",
  );

  assert(
    freshSheet
      .getRow(4)
      .getCell(freshHeaders.indexOf("Needs review"))
      .text.includes("Owner approval retained for this new word"),
    "New words retain word-keyed approval notes before IDs exist",
  );
  assert.equal(
    freshSheet.getRow(4).getCell(freshHeaders.indexOf("Use in lesson")).text,
    "Yes",
    "Approved new words retain their selected meaning before IDs exist",
  );
  console.log(
    JSON.stringify({
      passed: true,
      multisyllableFamily: true,
      twoPendingSameFamily: true,
      onePendingBackup: true,
      canonicalTargetAndPracticeFacts: true,
      blankWorkbookFields: true,
    }),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
