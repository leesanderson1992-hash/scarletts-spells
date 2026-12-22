import assert from "node:assert/strict";
import fs from "node:fs";
import { parseEnv } from "node:util";
import pg from "pg";
import { canonicalSnapshotJson, fingerprintSnapshotValue } from "../lib/adle/composable-lesson/canonical-fingerprint";
import { canonicalUtcTimestampMilliseconds } from "../lib/adle/review-policy/canonical-timestamp";

// Explicit staging-only, read-only interoperability proof against real locale
// ordering. In-memory PostgreSQL emulators need not use the hosted DB locale.
const env = parseEnv(fs.readFileSync(".env.staging.local", "utf8"));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, "https://qkpjbajicacbrphthibk.supabase.co");
assert(env.SUPABASE_STAGING_DB_URL.includes("qkpjbajicacbrphthibk"));
const db = new pg.Client({ connectionString: env.SUPABASE_STAGING_DB_URL });
await db.connect();
try {
  await db.query("begin read only");
  const collision = { scheduleWordId: "fixture", schedulerReducerInputState: null };
  const old = await db.query("select public.adle_canonical_json_text_v1($1::jsonb) value", [JSON.stringify(collision)]);
  assert.notEqual(old.rows[0].value, canonicalSnapshotJson(collision), "Must reproduce the hosted locale mismatch");
  const cases = [collision, { plans: [collision, { fromState: { wordNextDueOn: null }, toState: { membershipStatus: "retired" } }] },
    { decision: "AWAIT_PRE_RETIREMENT_CHECK", scheduleWordId: "fixture", schedulerReducerInputState: null,
      expectedStateRevision: 0, appliedStateRevision: 1, occurredAt: "2026-12-22T09:00:00+00:00" }];
  for (const value of cases) {
    const r = await db.query("select public.adle_review_finish_json_text_v1($1::jsonb) text,public.adle_review_finish_json_sha256_v1($1::jsonb) hash", [JSON.stringify(value)]);
    assert.equal(r.rows[0].text, canonicalSnapshotJson(value));
    assert.equal(r.rows[0].hash, fingerprintSnapshotValue(value));
    assert.notEqual(r.rows[0].hash, fingerprintSnapshotValue({ ...value, tampered: true }));
  }
  const access = await db.query(`select
    has_function_privilege('anon','public.adle_review_finish_json_sha256_v1(jsonb)','execute') anon,
    has_function_privilege('authenticated','public.adle_review_finish_json_sha256_v1(jsonb)','execute') authenticated,
    has_function_privilege('service_role','public.adle_review_finish_json_sha256_v1(jsonb)','execute') service`);
  assert.deepEqual(access.rows[0], { anon: false, authenticated: false, service: true });
  const writers = await db.query(`select role,
    has_function_privilege(role,'public.finalize_adle_review_c2b6(uuid,text,text,timestamptz,date,jsonb,text)','execute') finish,
    has_function_privilege(role,'public.persist_adle_final_rung_retirement_decision_fr2(uuid,uuid,uuid,uuid,uuid,text,bigint,jsonb,jsonb,text,text,jsonb,timestamptz,text,text)','execute') retirement
    from unnest(array['anon','authenticated','service_role']) role`);
  for (const row of writers.rows) {
    assert.equal(row.finish, row.role === "service_role");
    assert.equal(row.retirement, row.role === "service_role");
  }
  const times = await db.query(`select n,jsonb_build_object('occurredAt',
    '2026-12-22T09:00:00Z'::timestamptz+n*interval '1 millisecond')->>'occurredAt' value
    from generate_series(0,999) n`);
  for (const row of times.rows) assert.equal(canonicalUtcTimestampMilliseconds(
    `2026-12-22T09:00:00.${String(row.n).padStart(3, "0")}Z`), row.value);
  console.log("Review Finish canonical receipts: hosted locale reproduced, TypeScript/SQL parity and restricted access passed.");
} finally {
  await db.query("rollback");
  await db.end();
}
