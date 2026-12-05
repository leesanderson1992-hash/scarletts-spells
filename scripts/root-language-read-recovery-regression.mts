import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadWordRootLanguageAssignments } from "../lib/teaching-dictionary-manager/root-language-loader";

type Reply = { data: unknown[] | null; error: { code: string; message: string } | null; status: number };
const row = { canonical_word_id: "word", sense_id: "sense", assignment_role: "family_member", family_key: "family", revision: 1, root_text: "root", origin_language: "Latin", micro_skill_key: "skill", display_name: "Root" };
function database(replies: Reply[]) {
  const filters: string[] = [];
  return { filters, db: { from(table: string) { assert.equal(table, "teaching_dictionary_root_language_assignments"); return { select(columns: string) { assert(columns.includes("sense_id")); return { async eq(key: string, id: string) { assert.equal(key, "canonical_word_id"); filters.push(id); const reply = replies.shift(); assert(reply, "Read retries must be bounded"); return reply; } }; } }; } } as unknown as SupabaseClient };
}
const success = { data: [row], error: null, status: 200 };
for (const failure of [
  { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" }, status: 500 },
  { data: null, error: { code: "PGRST003", message: "pool acquisition timeout" }, status: 504 },
  { data: null, error: { code: "", message: "TypeError: fetch failed" }, status: 0 },
]) {
  const recovery = database([failure, success]);
  assert.deepEqual(await loadWordRootLanguageAssignments(recovery.db, "word"), [row]);
  assert.deepEqual(recovery.filters, ["word", "word"]);
  const exhausted = database([failure, failure]);
  await assert.rejects(loadWordRootLanguageAssignments(exhausted.db, "word"), /ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED/);
  assert.equal(exhausted.filters.length, 2);
}
for (const reply of [
  { data: null, error: { code: "42501", message: "permission denied" }, status: 403 },
  { data: Array(1000).fill(row), error: null, status: 200 },
]) {
  const rejected = database([reply]);
  await assert.rejects(loadWordRootLanguageAssignments(rejected.db, "word"), /ROOT_LANGUAGE_ASSIGNMENTS_READ_FAILED/);
  assert.equal(rejected.filters.length, 1);
}
const empty = database([{ data: [], error: null, status: 200 }]);
assert.deepEqual(await loadWordRootLanguageAssignments(empty.db, "word"), []);
console.log("PASS: transient root reads recover once, retain exact word/sense facts, and fail closed on persistent errors, permissions or truncated data.");
