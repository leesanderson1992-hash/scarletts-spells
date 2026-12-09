import assert from "node:assert/strict";
import { analyseDictationSentence } from "../lib/adle/morphology/dictation-context";

const sentence = "We played outside on a sunny day.";
const omitted = analyseDictationSentence(sentence, "We played outside on a day.", 5);
assert.equal(omitted.targetCorrect, false);
assert.equal(omitted.targetAttemptedToken, undefined, "The following word is not a spelling attempt for an omitted target");
assert.equal(omitted.targetEdit?.kind, "omission");
assert.equal(omitted.contextSlips.length, 0, "Day still aligns with day");
for (const attempt of ["We played outside on sunny day.", "We played on a sunny day.", "We all played outside on a sunny day.", "we played outside on a sunny day"]) {
  const result = analyseDictationSentence(sentence, attempt, 5);
  assert.equal(result.targetCorrect, true, "Sentence changes must not shift a correctly spelled target");
  assert.equal(result.targetAttemptedToken?.toLowerCase(), "sunny");
}
const misspelled = analyseDictationSentence(sentence, "We played outside on a suny day.", 5);
assert.equal(misspelled.targetCorrect, false);
assert.equal(misspelled.targetAttemptedToken, "suny");
assert.equal(misspelled.targetEdit?.kind, "substitution");
const empty = analyseDictationSentence(sentence, "", 5);
assert.equal(empty.targetEdit?.kind, "omission");
assert.equal(empty.targetAttemptedToken, undefined);
const final = analyseDictationSentence("The road was icy.", "The road was.", 3);
assert.equal(final.targetEdit?.kind, "omission");
console.log("Suffix dictation: omitted targets, shifted context, genuine misspellings and empty answers passed.");
