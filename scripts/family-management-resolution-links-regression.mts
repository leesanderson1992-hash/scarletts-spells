import assert from "node:assert/strict";
import { familyResolutionLinks, familyReviewWordHref, type ManagedFamily } from "../lib/teaching-dictionary-manager/family-management-contract.ts";

const family: ManagedFamily = { family_key: "access_noun_base_family", canonical_family_key: "access_noun_base_family",
  revision: 1, base_lemma: "access", base_meaning: "A way to enter, reach or use something.", base_kind: "free_base",
  base_part_of_speech: "noun", canonical_base_word_id: "4bd8fc3b-7ec2-503b-b11a-1af0b51f2d3b",
  canonical_base_sense_id: null, review_status: "approved", is_current_family: true, reviewReasons: ["Confirm the base meaning"] };
const missing = familyResolutionLinks(family);
assert.equal(missing[0].label, "Review family meaning");
const destination = new URL(missing[0].href, "https://example.invalid");
assert.equal(destination.pathname, `/admin/teaching-dictionary/${family.canonical_base_word_id}`);
assert.equal(destination.searchParams.get("family_review"), family.family_key);
assert.equal(destination.searchParams.has("sense"), false, "Never invent the unresolved base meaning");
assert.equal(destination.hash, "#td-family-review");
const anchored = { ...family, canonical_base_sense_id: "legacy-sense:word & meaning", reviewReasons: ["Compare records sharing this meaning"] };
const compare = new URL(familyResolutionLinks(anchored)[0].href, destination.origin);
assert.equal(compare.searchParams.get("compare"), family.family_key);
const meaning = new URL(familyReviewWordHref(anchored, "meaning"), destination.origin);
assert.equal(meaning.searchParams.get("sense"), anchored.canonical_base_sense_id);
assert.equal(meaning.hash, "#td-meaning-view");
assert.equal(new URL(familyReviewWordHref({ ...family, family_key: "other_base_family" }), destination.origin).searchParams.get("family_review"), "other_base_family");
assert.equal(familyResolutionLinks({ ...family, reviewReasons: [] }).length, 0);
assert(familyReviewWordHref({ ...family, canonical_base_word_id: null, base_kind: "bound_root" }).startsWith("/admin/teaching-dictionary/root-review"));
console.log("Family resolution links preserve exact word, meaning and family context.");
