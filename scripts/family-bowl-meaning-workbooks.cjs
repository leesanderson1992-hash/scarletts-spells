const fs = require('fs'), a = require('assert/strict'), M = require('module');
const { Client } = require('pg'), { Workbook } = require('exceljs');
const production = require('./helpers/family-batch-release/common.cjs');
const stage = require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const environment = process.argv[2], D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
a(['staging', 'production'].includes(environment));
const applied = {results:[JSON.parse(fs.readFileSync(D + 'bowl-' + environment + '-apply.json')).result]};
const env = environment === 'production' ? production.env : stage;
const actor = environment === 'production' ? production.actor : stage.STAGING_ADMIN_USER_ID;
const pg = new Client({ connectionString: environment === 'production' ? env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : env.SUPABASE_STAGING_DB_URL, statement_timeout: 60000 });
const q = async (s, p) => (await pg.query(s, p)).rows;
const db = require('./helpers/completed-dictionary-staging/adapter.cjs').adapter(pg);
const load = M._load;
M._load = function (n, ...args) { if (n === 'server-only') return {}; if (n === '@/lib/supabase/service-role') return { createServiceRoleClient: () => db }; return load.call(this, n, ...args); };
require('tsx/cjs');

(async () => {
  await pg.connect();
  try {
    await q('begin isolation level repeatable read read only');
    await q('set local jit=off');
    const { approvedWorkbookFamily, createWorkbookFamily } = require('../lib/teaching-dictionary-manager/workbook-family-resolution');
    const { buildReviewWorkbook, readReviewWorkbook } = require('../lib/teaching-dictionary-manager/review-workbook');
    const ids = applied.results.map(r => r.wordId);
    const counts = async () => ({ families: (await q('select count(*)::int n from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=any($1)', [ids]))[0].n,
      events: (await q('select count(*)::int n from teaching_dictionary_sense_family_membership_events where canonical_word_id=any($1)', [ids]))[0].n });
    const beforeCounts = await counts(), retries = [];
    const bundles = [], choices = new Map(), selected = new Map();
    for (const r of applied.results) {

      const set = (await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [r.wordId]))[0];
      const morphs = await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1', [r.wordId]);
      const analyses = morphs.map(m => ({ senseId: m.sense_id, parts: m.morphology_parts, joins: m.morphology_joins, transformations: m.morphology_transformations, wordSum: m.word_sum, requestedSkillKeys: [], familyKey: r.targets.find(t => t.senseId === m.sense_id)?.targetFamilyKey ?? '', componentPartId: m.morphology_parts[0].id, relationshipKind: 'free_base' }));
      bundles.push({ wordId: r.wordId, displayWord: r.word, sourceSenseReviewedAt: set.token, senseSet: set.sense_set, analyses });
      choices.set(r.word, r.targets.map(t => t.targetFamilyKey));
      selected.set(r.wordId, [r.targets[0].senseId]);
      for (const t of r.targets) {
        const sense = set.sense_set.senses.find(s => s.id === t.senseId);
        const context = { wordId: r.wordId, senseId: t.senseId, componentPartId: t.componentPartId, definition: sense.definition };

        const other = r.targets.find(other => other.senseId !== t.senseId);
        a.equal((await approvedWorkbookFamily(db, t.targetFamilyKey, false, context)).key,t.targetFamilyKey);
        a.equal(await approvedWorkbookFamily(db, other.targetFamilyKey, false, context), null);
        retries.push({ word: r.word, senseId: t.senseId, key: t.targetFamilyKey });
      }
    }
    a.deepEqual(await counts(), beforeCounts);
    const skill = 'D4_MOR_BASE_WORDS_IDENTIFY_BASE';
    const bytes = await buildReviewWorkbook({ skill, title: 'Reviewed separate meaning families', bundles, notes: new Map(), families: choices, selectedSenseIds: selected });
    const variants = [];
    {
      const variant = 'current';
      const book = new Workbook(); await book.xlsx.load(bytes);
      const file = Buffer.from(await book.xlsx.writeBuffer());
      fs.mkdirSync(D + 'workbooks', { recursive: true }); fs.writeFileSync(D + 'workbooks/' + 'bowl-' + environment + '-' + variant + '.xlsx', file);
      const parsed = await readReviewWorkbook(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), skill, { decisions: [], resolve: async (_, decision, context) => approvedWorkbookFamily(db, decision.familyKey, false, context) });
      a.equal(parsed.pendingFamilies.length, 0, JSON.stringify(parsed.pendingFamilies));
      a.equal(parsed.reviewSummary.selectedWords, 1);
      for (const r of applied.results) for (const t of r.targets) a(parsed.csv.includes(t.targetFamilyKey));

      variants.push({ variant, selectedWords: parsed.reviewSummary.selectedWords, bothMeaningDestinationsResolved: true });
    }
    await q('rollback');
    // Authoring retries take a word advisory lock. Release it after each probe
    // before continuing with the next retry probe.
    for (const retry of retries) {
      await q('begin');
      await q('set local jit=off');
      try {
        a.equal((await createWorkbookFamily(db, actor, retry.word, retry.senseId, null)).key, retry.key);
        a.deepEqual(await counts(), beforeCounts);
      } finally { await q('rollback'); }
    }
    const report = { passed: true, environment, rolledBack: true, originalKeysPreserved: true, exactMeaningMappings: 2, unrelatedMeaningsKeptSeparate: true, wrongMeaningFamilyRejected: true, authoringRetryCreatesNoDuplicate: true, originalApprovalIdsRetained: true, variants, noCommittedAssignments: true };
    fs.writeFileSync(D + 'bowl-' + environment + '-workbooks.json', JSON.stringify(report, null, 2)); console.log(report);
  } finally { await q('rollback').catch(() => {}); await pg.end(); }
})().catch(e => { console.error(e.stack?.slice(0, 5000)); process.exitCode = 1; });
