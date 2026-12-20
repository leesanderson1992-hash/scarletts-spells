import assert from "node:assert/strict";
import { groupIngReviewWords } from "../lib/teaching-dictionary-manager/ing-review-scope";
import { ingReviewExportRows } from "../lib/teaching-dictionary-manager/ing-review-export";

const row = (word: string, assigned = false, requested = false) => ({
  wordId: word, displayWord: word, reviewRequested: requested,
  status: { relationshipApproved: assigned, blockerDetails: [] },
});
const outside = ["according", "interesting", "subheading", "travelling"].map(word => row(word));
const grouped = groupIngReviewWords({
  rows: [row("carrying", true), row("carry"), row("barking"), ...outside],
  targets: [{ canonicalWordId: "carrying", base: "carry" }],
  examples: [{ canonicalWordId: "barking" }],
});
assert.deepEqual(grouped.targets.map(r => r.wordId), ["carrying"]);
assert.deepEqual(grouped.supporting.map(r => r.wordId), ["carry", "barking"]);
assert.deepEqual(grouped.outsideRoster.map(r => r.wordId), outside.map(r => r.wordId));
const exported = ingReviewExportRows({ current: [], reviewWords: [...grouped.targets, ...grouped.outsideRoster], outsideRosterWords: grouped.outsideRoster });
assert.deepEqual(exported.map(r => r.wordId), ["according", "carrying", "interesting", "subheading", "travelling"]);
assert.match(exported[0].note, /^Outside the current lesson roster\./);
assert(!exported.find(row => row.wordId === "carrying")!.note.includes("Outside"));

// A word's use as an example must never hide an explicit new request, an
// existing assignment, or a blocked active target using the same identity.
for (const candidate of [row("barking", false, true), row("barking", true)]) {
  const result = groupIngReviewWords({ rows: [candidate], targets: [], examples: [{ canonicalWordId: "barking" }] });
  assert.equal(result.supporting.length, 0);
  assert.deepEqual(result.outsideRoster, [candidate]);
}
const activeExample = groupIngReviewWords({ rows: [row("barking")],
  targets: [{ canonicalWordId: "barking", base: "bark" }], examples: [{ canonicalWordId: "barking" }] });
assert.equal(activeExample.targets.length, 1);
assert.equal(activeExample.supporting.length, 0);
const rejected = groupIngReviewWords({ rows: [row("travelling", false, true)], targets: [], examples: [], excludedIds: new Set(["travelling"]) });
assert.equal(rejected.outsideRoster.length, 0, "A saved exclusion must win over an older review request");
const reconsidered = groupIngReviewWords({ rows: [row("travelling", false, true)], targets: [], examples: [], excludedIds: new Set() });
assert.equal(reconsidered.outsideRoster.length, 1, "Clearing Doesn't Apply must allow review again");
assert.equal(groupIngReviewWords({ rows: [row("carrying")], targets: [{canonicalWordId:"carrying",base:"carry"}], examples: [], excludedIds:new Set(["carrying"]) }).targets.length, 1);
assert.deepEqual(groupIngReviewWords({ rows: [], targets: [], examples: [] }), { targets: [], supporting: [], outsideRoster: [] });
console.log("PASS: supporting facts are separate; outside candidates, explicit requests and blocked targets remain reviewable");
