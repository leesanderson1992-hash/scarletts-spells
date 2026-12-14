/* eslint-disable @typescript-eslint/no-require-imports -- native queue module boundary fixtures */
const assert = require('node:assert/strict');
const Module = require('node:module');
const skill = 'D4_MOR_PREFIXES_DIA';
const source = 'Reviewed dia- Bulk review';
const payload = { displayWord: 'diabetes', routeContents: [{ routeId: 'dynamic_prefix_word_lab', microSkillKey: skill, content: { workbookSenseRevision: 'approved-v1' } }] };
let revision = 'approved-v1';
const drafts = [
  { id: 'newer-schwa', canonical_word_id: 'word', source_reference: 'Schwa Bulk review workbook v1', payload: { displayWord: 'diabetes', skillKeys: ['D4_SCHWA_MEDIAL_COMMON_WEAK_VOWELS'] } },
  { id: 'reviewed-dia', canonical_word_id: 'word', source_reference: source, payload },
];
const before = structuredClone(drafts);
const original = Module._load;
Module._load = function (name, ...args) {
  if (name === './contracts') return { publicationBlockers: () => [], routeBlockers: () => [] };
  if (name === './lesson-revalidation-scope') return { canonicalPrefixRevalidationEnabled: () => false };
  return original.call(this, name, ...args);
};
const db = { from(table) {
  const filters = [];
  const q = { select() { return q; }, eq(key, value) { filters.push(row => row[key] === value); return q; },
    in(key, values) { filters.push(row => values.includes(row[key])); return q; }, order() { return q; },
    then(resolve) { const rows = table === 'teaching_dictionary_manager_drafts' ? drafts
      : [{ canonical_word_id: 'word', reviewed_at: revision }];
      return Promise.resolve({ data: rows.filter(row => filters.every(test => test(row))), error: null }).then(resolve); } };
  return q;
} };
(async () => {
  const { loadPrefixWorkbookQueue } = require('../lib/teaching-dictionary-manager/prefix-bulk-review');
  const queue = await loadPrefixWorkbookQueue(db, skill, ['word']);
  assert.equal(queue.length, 1, 'A newer review for another lesson must not hide the selected prefix review');
  assert.equal(queue[0].id, 'reviewed-dia');
  assert.deepEqual(queue[0].blockers, []);
  revision = 'approved-v2';
  assert((await loadPrefixWorkbookQueue(db, skill, ['word']))[0].blockers.length, 'Changed canonical review versions still block a stale draft');
  assert.deepEqual(drafts, before, 'Both lesson reviews stay untouched');
  console.log('PASS: newer schwa review coexists with dia publication; stale canonical facts remain blocked and both reviews are preserved.');
})().catch(error => { console.error(error); process.exitCode = 1; });
