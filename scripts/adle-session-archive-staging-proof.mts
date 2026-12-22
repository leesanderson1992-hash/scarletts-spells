// Disposable staging fixture only. Run with NODE_OPTIONS=--conditions=react-server.
import fs from 'node:fs';
import { parseEnv } from 'node:util';
import assert from 'node:assert/strict';
import pg from 'pg';
const [fixturePath] = process.argv.slice(2);
assert(fixturePath, 'Pass the private disposable fixture JSON path');
const f = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const env = parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, 'https://qkpjbajicacbrphthibk.supabase.co');
assert(f.tag.startsWith('archive-release-staging-'), 'Only the named disposable fixture is allowed');
const db = new pg.Client({ connectionString: env.SUPABASE_STAGING_DB_URL });
await db.connect();
const archive = (assignment = f.oldReviewAssignment) => db.query('select public.archive_unstarted_adle_session_v1($1,$2,$3) result', [assignment, f.parent, f.child]);
async function rollbackTest(run: () => Promise<void>) {
  await db.query('begin');
  try { await run(); } finally { await db.query('rollback'); }
}
try {
  const child = (await db.query('select first_name from children where id=$1', [f.child])).rows[0];
  assert.equal(child?.first_name, 'Archive Release Staging');
  await rollbackTest(async () => {
    await db.query("update adle_review_sessions set draft_text='Saved fixture draft' where id=$1", [f.oldReviewSession]);
    await assert.rejects(archive, /SAVED_WORK_IN_PROGRESS/);
  });
  await rollbackTest(async () => {
    await db.query("update adle_specialist_stage_checkpoints set checkpoint_payload=jsonb_set(checkpoint_payload,'{state,reflectionText}','\"Saved fixture reflection\"') where daily_assignment_id=$1", [f.lesson]);
    await assert.rejects(() => archive(f.lesson), /SAVED_WORK_IN_PROGRESS/);
  });
  await rollbackTest(async () => {
    await db.query("update adle_specialist_stage_checkpoints set checkpoint_payload=checkpoint_payload #- '{state,stage}' where daily_assignment_id=$1", [f.lesson]);
    await assert.rejects(() => archive(f.lesson), /SAVED_WORK_IN_PROGRESS/);
  });
  await rollbackTest(async () => {
    await db.query('set local role authenticated');
    await assert.rejects(archive, /permission denied/);
  });
  await rollbackTest(async () => {
    await assert.rejects(() => db.query('update daily_assignments set archived_at=now() where id=$1', [f.oldReviewAssignment]), /RECEIPT_REQUIRED/);
  });
  for (const [assignment, sql, args] of [
    [f.oldReviewAssignment, 'update adle_review_sessions set draft_text=draft_text where id=$1', [f.oldReviewSession]],
    [f.lesson, 'update adle_specialist_stage_checkpoints set state_version=state_version where daily_assignment_id=$1', [f.lesson]],
    [f.lesson, 'update assignment_items set status=status where id=$1', [f.lessonItem]],
    [f.lesson, 'delete from adle_review_completion_receipts where review_session_id=$1', [f.completedReview]],
  ] as const) {
    await rollbackTest(async () => {
      const result = (await archive(assignment)).rows[0].result;
      assert.equal(result.archived, true);
      assert.equal((await archive(assignment)).rows[0].result.replayed, true);
      await assert.rejects(() => db.query(sql, [...args]), /ADLE_SESSION_ARCHIVED/);
    });
  }
  console.log('Archive staging regression passed: saved draft/reflection/missing-stage protection, role isolation, receipt requirement, retries and stale Review/lesson/receipt writes. All mutations rolled back.');
} finally { await db.end(); }
