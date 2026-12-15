import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import pg from "pg";
import { parseSubmissionReview } from "../app/(authenticated)/courses/review/review-utils";

const [envFile, expectedProject, output] = process.argv.slice(2);
assert(envFile && expectedProject && output, "Pass env file, expected project ref and receipt path");
process.loadEnvFile(envFile);
const url = expectedProject === "wwohrqtunajrbwxyssjf"
  ? process.env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED
  : process.env.SUPABASE_STAGING_DB_URL_POOLER_SHARED ?? process.env.SUPABASE_STAGING_DB_URL;
assert(url && new URL(url).username.endsWith(`.${expectedProject}`), "Database project mismatch");
const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 10000 });
await db.connect();
try {
  await db.query("begin read only");
  await db.query("set local statement_timeout='20s'");
  const child = (await db.query("select id,parent_user_id from children where not is_archived order by created_at limit 1")).rows[0];
  assert(child);
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: child.parent_user_id, role: "authenticated" })]);
  const started = performance.now();
  const facts = (await db.query("select public.load_review_queue_facts($1) facts", [child.id])).rows[0].facts;
  const elapsedMs = Math.round(performance.now() - started);
  const submissions = (await db.query("select id,submission_text from task_submissions where child_id=$1 and parent_user_id=$2", [child.id,child.parent_user_id])).rows;
  const samples = (await db.query("select id,sample_text from writing_samples where child_id=$1 and parent_user_id=$2", [child.id,child.parent_user_id])).rows;
  assert.equal(facts.submissions.length, submissions.length);
  assert.equal(facts.writingSamples.length, samples.length);
  const byId = new Map(submissions.map(row => [row.id,row]));
  for (const row of facts.submissions) {
    assert.equal(row.selected_option_count, parseSubmissionReview(byId.get(row.id)!.submission_text).selectedOptions.length);
    assert(!("submission_text" in row)); assert(!("parent_review_note" in row));
  }
  const samplesById = new Map(samples.map(row => [row.id,row]));
  for (const row of facts.writingSamples) {
    assert.equal(row.has_written_text, Boolean(samplesById.get(row.id)!.sample_text?.trim()));
    assert(!("sample_text" in row));
  }
  for (const [key,table] of Object.entries({ writingIssues:"writing_issues",suggestions:"writing_issue_suggestions",verifications:"parent_verifications",suppressions:"writing_false_positive_suppressions",correctionAttempts:"writing_issue_correction_attempts",processingJobs:"task_submission_processing_jobs" })) {
    const count = (await db.query(`select count(*)::int total from public.${table} where child_id=$1 and parent_user_id=$2`,[child.id,child.parent_user_id])).rows[0].total;
    assert.equal(facts[key].length,count);
  }
  const nullChild = "00000000-0000-0000-0000-000000000000";
  await db.query("savepoint ownership");
  await assert.rejects(db.query("select public.load_review_queue_facts($1)",[nullChild]),{code:"42501"});
  await db.query("rollback to ownership");
  await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:nullChild,role:"authenticated"})]);
  await db.query("savepoint wrong_parent");
  await assert.rejects(db.query("select public.load_review_queue_facts($1)",[child.id]),{code:"42501"});
  await db.query("rollback to wrong_parent");
  await db.query("set local role anon");
  await db.query("savepoint anonymous");
  await assert.rejects(db.query("select public.load_review_queue_facts($1)",[child.id]),{code:"42501"});
  await db.query("rollback to anonymous");
  const receipt = { project:expectedProject, observedAt:new Date().toISOString(), elapsedMs,
    submissions:submissions.length,samples:samples.length,summaryBytes:Buffer.byteLength(JSON.stringify(facts)),
    omittedWritingBytes:Buffer.byteLength(JSON.stringify([...submissions,...samples])),
    choiceCountsIdentical:true,hasWritingIdentical:true,statusFactCountsIdentical:true,ownershipIsolation:true,anonymousDenied:true };
  await writeFile(output,JSON.stringify(receipt,null,2)+"\n");
  console.log(receipt);
} finally { await db.query("rollback"); await db.end(); }
