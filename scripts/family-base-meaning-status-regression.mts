import assert from "node:assert/strict";
import { familyBaseMeaningReviewState } from "../lib/teaching-dictionary-manager/family-management-contract.ts";
assert.equal(familyBaseMeaningReviewState({ canonical_base_sense_id: null }, "bee-insect", true), "confirm_existing");
assert.equal(familyBaseMeaningReviewState({ canonical_base_sense_id: "bee-insect" }, "bee-insect", true), "confirmed");
assert.equal(familyBaseMeaningReviewState({ canonical_base_sense_id: "natural-adjective" }, "natural-adjective", false), "confirmed");
assert.equal(familyBaseMeaningReviewState({ canonical_base_sense_id: null }, "bee-insect", false), "choose_meaning");
assert.equal(familyBaseMeaningReviewState({ canonical_base_sense_id: "other" }, "bee-insect", true), "different_meaning");
assert.equal(familyBaseMeaningReviewState(undefined, "bee-insect", true), null);
console.log("Family meaning status distinguishes missing references, existing approvals and different meanings.");
