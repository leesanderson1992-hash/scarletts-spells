import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isQualifyingIndependentUse,
  loadFinalizationAuthenticEvidence,
  type FinalizationAuthenticUseFact,
} from "../lib/adle/review-policy/finalization-authentic-evidence";

const fact: FinalizationAuthenticUseFact = {
  id: "evidence", child_id: "child", canonical_word_id: "reviewed-word",
  occurred_on: "2026-12-20", use_kind: "authentic_correct_use", parent_verified: true,
  provenance_kind: "independent_or_parent_verified_application", row_status: "active",
};
const history = Array.from({ length: 1001 }, (_, i) => ({ ...fact, id: String(i).padStart(5, "0") }));
history.push(
  { ...fact, id: "foreign-child", child_id: "other-child" },
  { ...fact, id: "unrelated-word", canonical_word_id: "other-word" },
  { ...fact, id: "unverified", parent_verified: false },
  { ...fact, id: "inactive", row_status: "superseded" },
);
const pages: number[] = [];
let failSecondPage = false;
let calls = 0;
const client = { from(table: string) {
  calls++;
  assert.equal(table, "adle_authentic_use_events");
  let rows = history;
  const query = {
    select() { return query; },
    eq(key: keyof FinalizationAuthenticUseFact, value: unknown) { rows = rows.filter(row => row[key] === value); return query; },
    in(key: keyof FinalizationAuthenticUseFact, values: unknown[]) { assert.equal(values.length, 1); rows = rows.filter(row => values.includes(row[key])); return query; },
    order(key: string) { assert.equal(key, "id"); rows = [...rows].sort((a, b) => a.id.localeCompare(b.id)); return query; },
    async range(from: number, to: number) {
      pages.push(from);
      if (from > 0 && failSecondPage) return { data: null, error: { message: "page unavailable" } };
      return { data: rows.slice(from, to + 1), error: null };
    },
  };
  return query;
} } as unknown as SupabaseClient;
const input = { client, childId: "child", canonicalWordIds: ["reviewed-word", "reviewed-word"] };
const loaded = await loadFinalizationAuthenticEvidence(input);
assert.equal(loaded.error, null);
assert.equal(loaded.data.length, 1001);
assert.equal(loaded.data.at(-1)?.id, "01000");
assert.deepEqual(pages, [0, 1000]);
failSecondPage = true;
const failed = await loadFinalizationAuthenticEvidence(input);
assert.deepEqual(failed.data, []);
assert.equal(failed.error?.message, "page unavailable");
const before = calls;
assert.deepEqual(await loadFinalizationAuthenticEvidence({ ...input, canonicalWordIds: [] }), { data: [], error: null });
assert.equal(calls, before);

const qualifies = (overrides: Partial<FinalizationAuthenticUseFact> = {}) =>
  isQualifyingIndependentUse({ ...fact, ...overrides }, "2026-12-01", "2026-12-22");
assert.equal(qualifies(), true);
for (const overrides of [
  { provenance_kind: "parent_verified_supplied_spelling_application" },
  { provenance_kind: "prompted_review_writing_application" },
  { use_kind: "self_correction_in_writing" },
  { occurred_on: "2026-11-30" }, { occurred_on: "2026-12-23" },
  { parent_verified: false }, { row_status: "superseded" },
] as Partial<FinalizationAuthenticUseFact>[]) assert.equal(qualifies(overrides), false);
assert.equal(isQualifyingIndependentUse(fact, null, "2026-12-22"), false);
console.log("Review Finish evidence: scoped pagination, failure atomicity and independent-use boundaries passed.");
