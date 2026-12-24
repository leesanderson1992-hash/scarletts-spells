// Run with the staging environment only. Every test mutation rolls back.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
const skill = 'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PAST';
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, 'https://qkpjbajicacbrphthibk.supabase.co');
assert(process.env.SUPABASE_STAGING_DB_URL?.includes('qkpjbajicacbrphthibk'));

async function main() {
  const db = new Client({ connectionString: process.env.SUPABASE_STAGING_DB_URL, statement_timeout: 30000 });
  await db.connect();
  try {
    await db.query('begin');
    const { rows: [r] } = await db.query(`select r.*, w.id word_id
      from adle_route_activation_heads h
      join adle_route_activation_revisions r on r.id=h.current_revision_id
      join canonical_teaching_dictionary_words w on w.normalised_word='heard' and w.dialect_code='en-GB'
      where h.environment_key='staging' and h.micro_skill_key=$1
        and h.route_id='irregular_past_word_lab' and r.activation_status='enabled'`, [skill]);
    assert(r, 'Published staging release is required');
    const child = r.readiness_report.scope.childIds[0];
    const args = [child, r.word_id, skill, 'heard', 'irregular_past_word_lab', 'v1', r.id,
      r.release_manifest_id, r.release_manifest_sha256, r.dependency_fingerprint];
    const ready = async (changes = {}) => {
      const values = [...args];
      for (const [index, value] of Object.entries(changes)) values[Number(index)] = value;
      return (await db.query('select adle_release_specialist_intake_ready_v1($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ready', values)).rows[0].ready;
    };
    assert.equal(await ready(), true, 'Current published heard must be admitted');
    for (const [name, changes] of Object.entries({
      wrongChild: {0: randomUUID()}, wrongWord: {1: randomUUID()}, wrongSpelling: {3: 'unlisted'},
      wrongSkill: {2: 'D4_INF_PAST_TENSE_ED_REGULAR'}, wrongRoute: {4: 'adle_word_level'},
      wrongVersion: {5: 'v2'}, missingActivation: {6: null}, missingRelease: {7: null},
      wrongRelease: {7: randomUUID()}, wrongSha: {8: '0'.repeat(64)}, wrongDependencies: {9: '0'.repeat(64)},
    })) assert.equal(await ready(changes), false, name);

    await db.query('savepoint current_facts');
    await db.query("update canonical_teaching_dictionary_words set review_status='draft' where id=$1", [r.word_id]);
    assert.equal(await ready(), false, 'Unapproved facts must not be admitted');
    await db.query('rollback to savepoint current_facts');
    await db.query('savepoint catalog');
    await db.query('update micro_skill_catalog set is_assignable=false where micro_skill_key=$1', [skill]);
    assert.equal(await ready(), false, 'Inactive assignment route must not be admitted');
    await db.query('rollback to savepoint catalog');
    assert.equal(await ready(), true);
    await db.query('rollback');
    console.log('PASS: current heard release; 11 invalid authorities rejected; unapproved facts and unassignable skill rejected; all mutations rolled back');
  } finally {
    await db.query('rollback').catch(() => {});
    await db.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
