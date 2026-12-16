import assert from "node:assert/strict";
import { canonicalFixtureFamily } from "./helpers/comparative-canonical-fixture";
import { comparativeFamilyLinks } from "../lib/teaching-dictionary-manager/comparative-family-links";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import { prepareReviewedCsv } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import { buildReviewWorkbook, readReviewWorkbook } from "../lib/teaching-dictionary-manager/review-workbook";

type Analysis = MultiSenseCsvBundle["analyses"][number];
const analysis = (prefix = ""): Analysis => ({
  senseId: "adjective", parts: [
    ...(prefix ? [{ id: "prefix", kind: "prefix" as const, sourceText: prefix, surfaceText: prefix, gloss: "not", displayRange: { start: 0, end: prefix.length } }] : []),
    { id: "root", kind: "base", sourceText: "ease", surfaceText: "eas", gloss: "freedom from difficulty", displayRange: { start: prefix.length, end: prefix.length + 3 } },
    { id: "y", kind: "suffix", sourceText: "y", surfaceText: "y", gloss: "having the quality of", displayRange: { start: prefix.length + 3, end: prefix.length + 4 } },
  ], joins: [], transformations: [], wordSum: "", familyKey: "ease-noun", componentPartId: "root",
  relationshipKind: "derived", requestedSkillKeys: [],
});
const selected = (base: string, prefix = "") => [base, base.slice(0, -1) + "ier", base.slice(0, -1) + "iest"]
  .map(word => ({ word, senseId: "adjective", analysis: analysis(prefix) }));
const easy = comparativeFamilyLinks("easy", selected("easy"));
assert.deepEqual(easy.blockers, []);
assert.equal(easy.dictionaryFamilyKey, "ease-noun");
const uneasy = comparativeFamilyLinks("uneasy", selected("uneasy", "un"));
assert.deepEqual(uneasy.blockers, []);
assert.notEqual(easy.familyKey, uneasy.familyKey, "distinct adjectives must not collapse into their shared root family");
const badRelationship = selected("easy");
badRelationship[1].analysis.relationshipKind = "regular_inflection";
assert(comparativeFamilyLinks("easy", badRelationship).blockers.some(b => b.includes("derived")));
const badComponent = selected("easy");
badComponent[1].analysis.componentPartId = "y";
assert(comparativeFamilyLinks("easy", badComponent).blockers.length);
const mismatched = selected("easy");
mismatched[2].analysis.familyKey = "different-meaning";
assert(comparativeFamilyLinks("easy", mismatched).blockers.some(b => b.includes("shared approved")));
const multiple = selected("easy");
for (const item of multiple) item.analysis.familyLinks = [
  { familyKey: "ease-noun", componentPartId: "root", relationshipKind: "derived" },
  { familyKey: "irrelevant", componentPartId: "y", relationshipKind: "derived" },
];
assert.deepEqual(comparativeFamilyLinks("easy", multiple).blockers, []);

const compiled = canonicalFixtureFamily("easy", input => {
  input.skill = "D4_INF_COMPARATIVE_SUPERLATIVE_Y_TO_I";
  input.familyKey = easy.familyKey!;
  input.dictionaryFamilyKey = easy.dictionaryFamilyKey;
  const forms = ["easy", "easier", "easiest"];
  for (const [i, item] of input.words.entries()) {
    const p = item.payload, word = forms[i];
    p.displayWord = word;
    p.dictationSentence = `This is ${word}.`;
    p.dictationTargetTokenIndex = 2;
    p.writtenSyllableBreakdown = ["ea·sy", "ea·si·er", "ea·si·est"][i];
    p.senseSet!.senses[0].dictationSentence = p.dictationSentence;
    p.senseSet!.senses[0].dictationTargetTokenIndex = 2;
    p.senseSet!.pronunciations[0].spokenSyllableCount = i ? 3 : 2;
    p.senseSet!.pronunciations[0].stressPattern = i ? "primary-unstressed-unstressed" : "primary-unstressed";
    const parts = analysis().parts.map(part => ({ ...part }));
    parts[1].surfaceText = i ? "i" : "y";
    if (i) parts.push({ id: "ending", kind: "suffix", sourceText: i === 1 ? "er" : "est",
      surfaceText: i === 1 ? "er" : "est", gloss: i === 1 ? "more" : "most", displayRange: { start: 4, end: word.length } });
    p.canonicalMorphology.parts = parts;
    p.canonicalMorphology.joins = parts.slice(1).map((part, n) => ({ afterPartId: parts[n].id, beforePartId: part.id, joinType: "none" }));
    p.canonicalMorphology.transformations = [
      { type: "drop_final_e", sourcePartId: "root", sourceText: "ease", surfaceText: "eas", explanation: "Drop e before -y." },
      ...(i ? [{ type: "change_final_y_to_i", sourcePartId: "y", sourceText: "y", surfaceText: "i", explanation: "Change y before the comparison ending." }] : []),
    ];
  }
  input.choices.comparison_base = "easy";
  input.choices.comparison_paired_sentence = "This is easier than that, and the third is the easiest of the three.";
  input.choices.comparison_paired_sentence_est_first = "This is the easiest of the three, and that is easier than the other one.";
});
assert.equal(compiled.dictionaryFamilyKey, "ease-noun");
assert.deepEqual(compiled.words[1].facts!.parts.map(p => p.sourceText), ["ease", "y", "er"]);
assert.equal(compiled.transformations[0].base, "easy");
assert.deepEqual(compiled.transformations[0].baseFacts!.parts.map(p => p.sourceText), ["ease", "y"]);
console.log("PASS: derived adjective ancestry remains canonical; comparison groups use complete selected adjectives; wrong root links remain blocked.");

async function nativeWorkbookDefaults() {
  const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_Y_TO_I";
  const bundles: MultiSenseCsvBundle[] = compiled.words.map(word => ({
    wordId: word.canonicalWordId, displayWord: word.word, sourceSenseReviewedAt: "",
    senseSet: { senses: [{ id: word.facts!.senseId, definition: word.facts!.meaning,
      partOfSpeech: "adjective", pronunciationId: word.facts!.pronunciation.id,
      dictationSentence: word.facts!.dictationSentence,
      dictationTargetTokenIndex: word.facts!.dictationTargetTokenIndex }], pronunciations: [word.facts!.pronunciation] },
    analyses: [{ ...analysis(), senseId: word.facts!.senseId, parts: word.facts!.parts,
      joins: word.facts!.joins as Analysis["joins"], transformations: word.facts!.transformations as Analysis["transformations"], wordSum: word.facts!.wordSum,
      relationshipKind: "", familyKey: "", requestedSkillKeys: [skill] }],
  }));
  const bytes = await buildReviewWorkbook({ skill, title: "Derived base upload regression", bundles,
    notes: new Map(), families: new Map(), requestedSenses: new Map(bundles.map(b => [b.wordId, b.analyses[0].senseId])),
    comparativeFacts: new Map(bundles.map(b => [b.wordId, { comparison_base: "easy", comparison_base_sense: bundles[0].analyses[0].senseId,
      comparison_eligibility: "Reviewed gradable adjective accepting -er/-est", comparison_paired_sentence: "This is easier than that, and the third is the easiest of the three." }])) });
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const parsed = await readReviewWorkbook(buffer, skill, { decisions: [], resolve: async () => null });
  const resolved = await readReviewWorkbook(buffer, skill, {
    decisions: parsed.pendingFamilies.map(task => ({ row: task.row, familyKey: "ease-noun" })),
    resolve: async () => ({ key: "ease-noun", base: "ease", meaning: "Freedom from difficulty.", partOfSpeech: "noun", kind: "free_base" }),
  });
  const groups = prepareReviewedCsv(resolved.csv);
  assert.equal(groups.length, 3);
  assert(groups.every(group => !group.error && group.bundle!.analyses[0].relationshipKind === "derived"),
    JSON.stringify(groups));
  console.log("PASS: native workbook resolves missing family links without treating noun ancestry as adjective inflection.");
}
nativeWorkbookDefaults().catch(error => { console.error(error); process.exitCode = 1; });
