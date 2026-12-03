import assert from "node:assert/strict";
import { revalidateLessonFacts, lessonFacts, type LessonRevalidationBundle } from "../lib/teaching-dictionary-manager/lesson-fact-revalidation";
import { emptyMetadata, emptyMorphology, type WordDraftPayload } from "../lib/teaching-dictionary-manager/contracts";
import type { MultiSenseCsvBundle } from "../lib/teaching-dictionary-manager/multi-sense-csv";
import { canonicalPrefixRevalidationEnabled } from "../lib/teaching-dictionary-manager/lesson-revalidation-scope";

const skill = "D4_MOR_PREFIXES_IN_IM_IL_IR";
const bundle: MultiSenseCsvBundle = { wordId: "incomplete", displayWord: "incomplete", sourceSenseReviewedAt: "reviewed-1",
  senseSet: { senses: [{ id: "meaning", definition: "Not finished.", partOfSpeech: "adjective", pronunciationId: "spoken",
    dictationSentence: "The work is incomplete.", dictationTargetTokenIndex: 3 }],
    pronunciations: [{ id: "spoken", ipa: "/ˌɪnkəmˈpliːt/", spokenSyllableCount: 3, stressPattern: "secondary-unstressed-primary" }] },
  analyses: [{ senseId: "meaning", parts: [
    { id: "prefix", kind: "prefix", sourceText: "in", surfaceText: "in", gloss: "not", displayRange: { start: 0, end: 2 } },
    { id: "base", kind: "base", sourceText: "complete", surfaceText: "complete", gloss: "Finished.", displayRange: { start: 2, end: 10 } }],
    joins: [{ afterPartId: "prefix", beforePartId: "base", joinType: "none" }], transformations: [],
    wordSum: "in + complete → incomplete", familyKey: "complete", componentPartId: "base", relationshipKind: "derived", requestedSkillKeys: [] }] };
const a = bundle.analyses[0];
const published = { displayWord: bundle.displayWord, senseSet: structuredClone(bundle.senseSet),
  definition: "Not finished.", metadata: emptyMetadata(), skillSenseIds: { [skill]: "meaning" },
  canonicalMorphology: { ...emptyMorphology(), analysisStatus: "approved", parts: a.parts, joins: a.joins,
    transformations: a.transformations, wordSum: a.wordSum },
} as WordDraftPayload;
const check = (current: MultiSenseCsvBundle, snapshot: WordDraftPayload | undefined = published, selectedSenseId = "meaning") =>
  revalidateLessonFacts({ bundle: current, skill, published: snapshot, selectedSenseId });
assert.equal(check(bundle).status, "current");
assert.equal(check({ ...bundle, sourceSenseReviewedAt: "reviewed-again" }).status, "current", "Review timestamps are not lesson content");
const another = structuredClone(bundle);
another.senseSet.senses.push({ ...another.senseSet.senses[0], id: "another", definition: "Another sense." });
assert.equal(check(another).status, "current", "Another meaning does not invalidate the selected meaning");
const edited = structuredClone(bundle); edited.senseSet.senses[0].definition = "Not yet finished.";
assert.equal(check(edited).status, "ready_to_publish", "Approved wording requires publication, not reapproval");
const missing = structuredClone(bundle); missing.senseSet.pronunciations[0].ipa = "";
assert.equal(check(missing).status, "needs_facts", "A real missing fact cannot inherit approval");
assert.equal(check(bundle, undefined, "removed-sense").status, "needs_facts", "Never substitute another meaning for a removed selection");
const unreviewed = { ...bundle, sourceSenseReviewedAt: "" };
assert.equal(check(unreviewed).status, "needs_facts", "A populated legacy record is not a reviewed record");
const renamed = structuredClone(bundle); renamed.analyses[0].parts[0].id = "new-prefix";
renamed.analyses[0].joins[0].afterPartId = "new-prefix";
assert.deepEqual(lessonFacts(renamed, "meaning"), lessonFacts(bundle, "meaning"), "Storage ID churn does not change a lesson");
const wrong = structuredClone(bundle); wrong.analyses[0].parts[0].sourceText = "im";
assert.equal(check(wrong).status, "needs_facts", "An incorrect prefix shape remains blocked");
const legacy = revalidateLessonFacts({ bundle, skill, selectedSenseId: "meaning" });
assert.equal(legacy.status, "ready_to_publish", "Existing approved facts can replace an unbound legacy lesson copy");
const complete: LessonRevalidationBundle = { ...bundle, sharedLessonFacts: { ageBand: "upper_primary",
  frequencyBand: "medium", complexityBand: "medium", spokenDivisions: "in·com·plete", hasSchwa: true } };
const classified = { ...published, ageBand: "upper_primary", frequencyBand: "medium", complexityBand: "medium",
  writtenSyllableBreakdown: "in·com·plete", metadata: { ...published.metadata, has_schwa: true } } as WordDraftPayload;
assert.equal(revalidateLessonFacts({ bundle: complete, skill, published: classified }).status, "current");
assert.equal(revalidateLessonFacts({ bundle: { ...complete, sharedLessonFacts: { ...complete.sharedLessonFacts!, ageBand: "middle_primary" } },
  skill, published: classified }).status, "ready_to_publish", "An approved levelling change must not be hidden behind an unchanged definition");
assert.equal(revalidateLessonFacts({ bundle: { ...complete, sharedLessonFacts: { ...complete.sharedLessonFacts!, spokenDivisions: "in·com·ple·te" } },
  skill, published: classified }).status, "ready_to_publish", "Spoken-division edits are part of canonical reconciliation");
const envKeys = ["ADLE_CANONICAL_LESSON_REVALIDATION", "ADLE_ROUTE_ACTIVATION_ENVIRONMENT", "NEXT_PUBLIC_SUPABASE_URL"];
const saved = envKeys.map(key => process.env[key]);
try {
  process.env.ADLE_CANONICAL_LESSON_REVALIDATION = "enabled";
  process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT = "staging";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qkpjbajicacbrphthibk.supabase.co";
  assert(canonicalPrefixRevalidationEnabled(skill));
  assert(canonicalPrefixRevalidationEnabled("D4_MOR_PREFIXES_SUB_INTER_SUPER"));
  assert(!canonicalPrefixRevalidationEnabled("D4_MOR_PREFIXES_UN"), "Untested prefix pools cannot silently change readers");
  process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT = "production";
  assert(!canonicalPrefixRevalidationEnabled(skill), "Mismatched database and release environment must fail closed");
} finally {
  envKeys.forEach((key, i) => { if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i]; });
}
console.log("PASS: canonical revalidation retains selected approvals, queues changed publications, and flags genuine gaps without guessing senses.");
