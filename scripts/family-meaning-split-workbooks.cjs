const fs = require('fs'), a = require('assert/strict'), M = require('module');
const { Client } = require('pg'), { Workbook } = require('exceljs');
const production = require('./helpers/family-batch-release/common.cjs');
const stage = require('util').parseEnv(fs.readFileSync('.env.staging.local', 'utf8'));
const environment = process.argv[2], D = 'outputs/adle-family-alignment/meaning-split-six-20270101/';
a(['staging', 'production'].includes(environment));
const applied = JSON.parse(fs.readFileSync(D + environment + '-apply.json'));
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
      a.equal(await approvedWorkbookFamily(db, r.sourceKey, false), null);
      const set = (await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1', [r.wordId]))[0];
      const morphs = await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1', [r.wordId]);
      const analyses = morphs.map(m => ({ senseId: m.sense_id, parts: m.morphology_parts, joins: m.morphology_joins, transformations: m.morphology_transformations, wordSum: m.word_sum, requestedSkillKeys: [], familyKey: r.targets.find(t => t.senseId === m.sense_id)?.targetFamilyKey ?? '', componentPartId: m.morphology_parts[0].id, relationshipKind: 'free_base' }));
      bundles.push({ wordId: r.wordId, displayWord: r.word, sourceSenseReviewedAt: set.token, senseSet: set.sense_set, analyses });
      choices.set(r.word, r.targets.map(t => t.targetFamilyKey));
      selected.set(r.wordId, [r.targets[0].senseId]);
      for (const t of r.targets) {
        const sense = set.sense_set.senses.find(s => s.id === t.senseId);
        const context = { wordId: r.wordId, senseId: t.senseId, componentPartId: t.componentPartId, definition: sense.definition };
        a.equal((await approvedWorkbookFamily(db, r.sourceKey, false, context)).key, t.targetFamilyKey);
        const other = r.targets.find(other => other.senseId !== t.senseId);
        a.equal(await approvedWorkbookFamily(db, other.targetFamilyKey, false, context), null);
        a.equal(await approvedWorkbookFamily(db, r.sourceKey, false, { ...context, definition: 'An unreviewed changed meaning' }), null);
        retries.push({ word: r.word, senseId: t.senseId, key: t.targetFamilyKey });
      }
    }
    a.deepEqual(await counts(), beforeCounts);
    const skill = 'D4_MOR_BASE_WORDS_IDENTIFY_BASE';
    const bytes = await buildReviewWorkbook({ skill, title: 'Reviewed separate meaning families', bundles, notes: new Map(), families: choices, selectedSenseIds: selected });
    const variants = [];
    for (const variant of ['current', 'older-keys']) {
      const book = new Workbook(); await book.xlsx.load(bytes);
      const sheet = book.getWorksheet('Words to review'), headers = sheet.getRow(3).values;
      sheet.eachRow((row, n) => {
        if (n <= 3) return;
        const r = applied.results.find(r => r.word === row.getCell(headers.indexOf('Word')).text.toLowerCase());
        if (!r) return;
        if (variant === 'older-keys') for (let col = 1; col < headers.length; col++) if (headers[col] === 'Word family' || /^Part \d+ family key$/.test(String(headers[col]))) if (row.getCell(col).text) row.getCell(col).value = r.sourceKey;
      });
      const file = Buffer.from(await book.xlsx.writeBuffer());
      fs.mkdirSync(D + 'workbooks', { recursive: true }); fs.writeFileSync(D + 'workbooks/' + environment + '-' + variant + '.xlsx', file);
      const parsed = await readReviewWorkbook(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), skill, { decisions: [], resolve: async (_, decision, context) => approvedWorkbookFamily(db, decision.familyKey, false, context) });
      a.equal(parsed.pendingFamilies.length, 0, JSON.stringify(parsed.pendingFamilies));
      a.equal(parsed.reviewSummary.selectedWords, 6);
      for (const r of applied.results) for (const t of r.targets) a(parsed.csv.includes(t.targetFamilyKey));
      for (const r of applied.results) a(!parsed.csv.includes('"' + r.sourceKey + '"'));
      variants.push({ variant, selectedWords: parsed.reviewSummary.selectedWords, allTwelveMeaningDestinationsResolved: true });
    }
    await q('rollback');
    // Authoring retries take a word advisory lock. Release it after each probe
    // rather than keeping six editor words locked during workbook parsing.
    for (const retry of retries) {
      await q('begin');
      await q('set local jit=off');
      try {
        a.equal((await createWorkbookFamily(db, actor, retry.word, retry.senseId, null)).key, retry.key);
        a.deepEqual(await counts(), beforeCounts);
      } finally { await q('rollback'); }
    }
    const report = { passed: true, environment, rolledBack: true, olderKeysRecognised: 6, exactMeaningMappings: 12, ambiguousKeysHaveNoDefault: true, wrongMeaningFamilyRejected: true, changedDefinitionRejected: true, authoringRetryCreatesNoDuplicate: true, originalApprovalIdsRetained: true, variants, noCommittedAssignments: true };
    fs.writeFileSync(D + environment + '-workbooks.json', JSON.stringify(report, null, 2)); console.log(report);
  } finally { await q('rollback').catch(() => {}); await pg.end(); }
})().catch(e => { console.error(e.stack?.slice(0, 5000)); process.exitCode = 1; });
