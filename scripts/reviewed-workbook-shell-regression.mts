import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

// Disposable staging-only proof: reviewed workbook facts may initialise an
// assigned in-review shell, but rejected records and invalid reviews stay held.
const connectionString = process.env.SUPABASE_STAGING_DB_URL;
assert(connectionString?.includes('qkpjbajicacbrphthibk'), 'Staging database required');
const actor = process.env.STAGING_ADMIN_USER_ID;
assert(actor, 'Disposable proof actor required');
const db = new pg.Client({ connectionString });
await db.connect();
try {
  await db.query('begin');
  await db.query(readFileSync('supabase/migrations/20261213170000_reviewed_workbook_existing_shell.sql', 'utf8').replace(/^begin;|commit;\s*$/g, ''));
  const template = (await db.query("select * from canonical_teaching_dictionary_words where normalised_word='wash' and row_status='active' limit 1")).rows[0];
  assert(template);
  async function shell(status = 'in_review') {
    const word = 'shellproof' + randomUUID().replaceAll('-', '');
    const row = { ...template, id: randomUUID(), display_word: word, normalised_word: word,
      word_key: word, source_row_hash: word, review_status: status };
    await db.query('insert into canonical_teaching_dictionary_words select (jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)).*', [row]);
    return row;
  }
  async function review(row: {id: string; display_word: string}, invalid = false) {
    const word = row.display_word;
    return db.query('select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8)',
      [randomUUID(), row.id, word, '', { senses: [{id:'teaching',definition:'A disposable fixture.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'We tested '+word+' today.',dictationTargetTokenIndex:2}], pronunciations: [{id:'uk',ipa:'/test/',spokenSyllableCount:1,stressPattern:'primary'}] },
       JSON.stringify([{senseId:'teaching',parts:[{id:'base',kind:'base',sourceText:word,surfaceText:invalid?'wrong':word,gloss:'A disposable fixture.',displayRange:{start:0,end:word.length}}],joins:[],transformations:[],wordSum:word+' → '+word,requestedSkillKeys:[]}]),actor,'Disposable reviewed workbook shell regression']);
  }
  const fresh = await shell();
  await review(fresh);
  assert.equal((await db.query('select review_status from canonical_teaching_dictionary_words where id=$1',[fresh.id])).rows[0].review_status,'approved_for_first_exposure');
  assert.equal((await db.query('select count(*)::int n from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[fresh.id])).rows[0].n,1);
  for (const [status,invalid] of [['in_review',true],['rejected',false]] as const) {
    const held = await shell(status);
    await db.query('savepoint held_review');
    await assert.rejects(review(held,invalid));
    await db.query('rollback to savepoint held_review');
    assert.equal((await db.query('select review_status from canonical_teaching_dictionary_words where id=$1',[held.id])).rows[0].review_status,status);
    assert.equal((await db.query('select count(*)::int n from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[held.id])).rows[0].n,0);
    await db.query('release savepoint held_review');
  }
  await db.query('rollback');
  console.log(JSON.stringify({passed:true,existingShellReviewed:true,invalidReviewAtomic:true,rejectedRecordPreserved:true,stagingRolledBack:true}));
} finally { await db.query('rollback').catch(()=>{}); await db.end(); }
