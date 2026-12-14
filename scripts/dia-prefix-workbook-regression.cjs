/* eslint-disable @typescript-eslint/no-require-imports -- native workbook regression */
const assert = require('node:assert/strict');
const Excel = require('exceljs');
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://qkpjbajicacbrphthibk.supabase.co', ADLE_ROUTE_ACTIVATION_ENVIRONMENT: 'staging' });
const { DIA_PREFIX_SKILL: skill, DIA_PREFIX_MEANINGS, prefixOriginExplanation } = require('../lib/teaching-dictionary-manager/dia-prefix');
const { buildReviewWorkbook, readReviewWorkbook } = require('../lib/teaching-dictionary-manager/review-workbook');
const { parseMultiSenseCsv } = require('../lib/teaching-dictionary-manager/multi-sense-csv');
const { supportingWorkbookAuthority } = require('../lib/teaching-dictionary-manager/supporting-workbook-authority');
const { startPrefixPublishJob, processPrefixPublishJob } = require('../lib/teaching-dictionary-manager/prefix-publish-jobs');
const { validTeachingPageCount } = require('../lib/adle/teaching-page-policy');
const part = (id, kind, text, gloss, start) => ({ id, kind, sourceText: text, surfaceText: text, gloss, displayRange: { start, end: start + text.length } });
const bundle = (word, parts, definition = 'Synthetic review definition') => ({ wordId: '', displayWord: word, sourceSenseReviewedAt: '',
  senseSet: { senses: [{ id: 'meaning', definition, partOfSpeech: 'noun', pronunciationId: 'uk', dictationSentence: 'We tested ' + word + '.', dictationTargetTokenIndex: 2 }],
    pronunciations: [{ id: 'uk', ipa: '/test/', spokenSyllableCount: 1, stressPattern: 'primary' }] },
  analyses: [{ senseId: 'meaning', parts, joins: parts.slice(1).map((p, i) => ({ afterPartId: parts[i].id, beforePartId: p.id, joinType: 'none' })), transformations: [], wordSum: parts.map(p => p.sourceText).join(' + ') + ' → ' + word, familyKey: '', componentPartId: '', relationshipKind: '', requestedSkillKeys: [] }] });
(async () => {
  const input = [bundle('diameter', [part('prefix', 'prefix', 'dia', 'through or across', 0), part('root', 'root', 'meter', 'measure', 3)]),
    bundle('diabetes', [part('whole', 'base', 'diabetes', 'Synthetic preserved whole-word meaning', 0)])];
  const bytes = await buildReviewWorkbook({ skill, title: 'Dia review fixture', bundles: input, notes: new Map(), families: new Map() });
  const book = new Excel.Workbook(); await book.xlsx.load(bytes);
  const main = book.getWorksheet('Words to review'), support = book.getWorksheet('Supporting bases');
  const heads = main.getRow(3).values, col = label => heads.indexOf(label);
  assert.equal(main.getCell(4, col('Prefix meaning group')).dataValidation.formulae[0], '"Through or across,Apart,Between"');
  for (const r of [4, 5]) { main.getCell(r, col('Use in lesson')).value = 'Yes'; main.getCell(r, col('Prefix meaning group')).value = 'Through or across'; }
  main.getCell(5, col('Origin and meaning connection')).value = 'The historical name includes a passing-through connection.';
  main.getCell(4, col('Draft explanation: how the parts connect to the meaning')).value = 'Dia means across and meter means measure. Together, measure across.';
  main.getCell(4, col('Explanation review')).value = 'Approved classroom wording.';
  const root = support.getRow(4); root.values = main.getRow(4).values;
  for (let c = 1; c <= heads.length; c++) root.getCell(c).value = null;
  for (const [key, value] of Object.entries({ Word: 'meter', Meaning: 'measure', 'Part of speech': 'root', 'Use in lesson': 'No', 'Sense id': 'measure-root',
    'Part 1 id': 'root', 'Part 1 kind': 'root', 'Part 1 underlying form': 'meter', 'Part 1 visible letters': 'meter', 'Part 1 meaning': 'measure' })) root.getCell(col(key)).value = value;
  const parse = async (options = {}) => readReviewWorkbook(await book.xlsx.writeBuffer(), skill, { decisions: [], resolve: async () => null, ...options });
  const parsed = await parse(); const facts = parseMultiSenseCsv(parsed.csv);
  assert.equal(parsed.reviewSummary.selectedMeanings, 2); assert.equal(parsed.reviewSummary.supportingWords, 1);
  assert.equal(parsed.prefixMeanings.get(5), 'through_across');
  assert(parsed.prefixOrigins.get(5).includes('passing-through'));
  assert.equal(parsed.prefixOrigins.get(4), 'Dia means across and meter means measure. Together, measure across.');
  for (const heading of ['Explanation review', 'Draft explanation: how the parts connect to the meaning']) support.spliceColumns(col(heading), 1);
  assert.equal((await parse()).reviewSummary.supportingWords, 1, 'Supporting entries may retain their older headings');
  assert.deepEqual(facts.find(b => b.displayWord === 'diabetes').analyses[0].parts, input[1].analyses[0].parts);
  assert.equal(facts.find(b => b.displayWord === 'meter').analyses[0].requestedSkillKeys.length, 0);
  assert(parsed.pendingFamilies.some(task => task.word === 'diameter' && task.baseKind === 'bound_root'));
  const first = await parse({ batch: { offset: 0, size: 1 } }); assert.deepEqual(first.rowNumbers, [10004]);
  const resumed = await parse({ batch: { offset: 1, size: 1 } }); assert.deepEqual(resumed.rowNumbers, [4]);
  main.getCell(4, col('Prefix meaning group')).value = 'Unknown'; await assert.rejects(parse, /choose Through or across or Apart or Between/);
  main.getCell(4, col('Prefix meaning group')).value = 'Apart';
  assert.equal((await parse()).prefixMeanings.get(4), 'apart');
  main.getCell(4, col('Use in lesson')).value = 'No'; assert.equal((await parse()).reviewSummary.selectedMeanings, 1);
  const existing = structuredClone(input[0]); const incoming = structuredClone(existing);
  incoming.senseSet.senses[0].definition = 'An unwanted replacement';
  assert.deepEqual(supportingWorkbookAuthority(incoming, existing).bundle.senseSet, existing.senseSet);
  const suffixOnly = bundle('diarrhoea', [part('prefix', 'prefix', 'dia', 'through or across', 0), part('suffix', 'suffix', 'rrhoea', 'flow', 3)]);
  const suffixBook = new Excel.Workbook(); await suffixBook.xlsx.load(await buildReviewWorkbook({ skill, title: 'Suffix-only remainder', bundles: [suffixOnly], notes: new Map(), families: new Map() }));
  const suffixSheet = suffixBook.getWorksheet('Words to review'); suffixSheet.getCell(4, col('Use in lesson')).value = 'Yes'; suffixSheet.getCell(4, col('Prefix meaning group')).value = 'Through or across';
  const suffixRead = await readReviewWorkbook(await suffixBook.xlsx.writeBuffer(), skill, { decisions: [], resolve: async () => null });
  assert.equal(suffixRead.pendingFamilies.length, 0, 'Do not invent a base/root family for a reviewed prefix plus suffix');
  const { evaluateLessonCandidate } = require('../lib/teaching-dictionary-manager/lesson-candidate');
  const candidate = { wordId: 'fixture', displayWord: suffixOnly.displayWord, skillKey: skill, senseId: 'meaning', senseSet: suffixOnly.senseSet, familyLinks: [], morphology: { analysisStatus: 'approved', reviewStatus: 'approved_for_first_exposure', ...suffixOnly.analyses[0] } };
  assert.equal(evaluateLessonCandidate(candidate).status, 'ready');
  assert.equal(evaluateLessonCandidate({ ...candidate, skillKey: 'D4_MOR_PREFIXES_RE_PRE' }).status, 'not_match');
  const scope = { skill, actor: 'fixture', environment: 'production' }; const noWrites = { from() { throw new Error('Unexpected database write'); }, rpc() { throw new Error('Unexpected database write'); } };
  await assert.rejects(() => startPrefixPublishJob(noWrites, scope, 'fixture', [], []), /Unexpected database write/);
  await assert.rejects(() => processPrefixPublishJob(noWrites, scope, 'fixture'), /Unexpected database write/);
  await assert.rejects(() => startPrefixPublishJob(noWrites, { ...scope, environment: 'staging' }, 'fixture', [], []), /Unexpected database write/, 'Reviewed dia publication reuses the shared workflow in staging');
  assert.throws(() => prefixOriginExplanation('x'.repeat(1201)), /1,200/);
  assert.deepEqual(DIA_PREFIX_MEANINGS.map(m => m.label), ['Through or across', 'Apart', 'Between']);
  assert(validTeachingPageCount(3)); assert(!validTeachingPageCount(4)); assert(validTeachingPageCount(4, 'four_reading_pages_v1')); assert(!validTeachingPageCount(5, 'four_reading_pages_v1'));
  const { saveDiaPrefixChoice, loadDiaPrefixChoice } = require('../lib/teaching-dictionary-manager/prefix-lesson-choices');
  const writes = [], filters = [];
  const choicesDb = { from(table) {
    assert.equal(table, 'teaching_dictionary_prefix_lesson_choices');
    const query = { select() { return query; }, eq(key, value) { filters.push([key, value]); return query; },
      async maybeSingle() { return { data: { origin_explanation: 'Previously reviewed history.', meaning_bin_key: 'between' }, error: null }; },
      async upsert(value, options) { writes.push({ value, options }); return { error: null }; } };
    return query;
  } };
  await saveDiaPrefixChoice(choicesDb, 'actor', 'word', 'sense', 'between', '');
  assert.equal(writes[0].value.origin_explanation, 'Previously reviewed history.');
  assert.equal(writes[0].value.meaning_bin_key, 'between');
  assert.equal(writes[0].value.environment_key, 'staging');
  assert.deepEqual(filters, [['environment_key', 'staging'], ['canonical_word_id', 'word'], ['micro_skill_key', skill], ['sense_id', 'sense']]);
  await assert.rejects(() => saveDiaPrefixChoice(noWrites, 'actor', 'word', 'sense', 'invalid'), /Choose a reviewed dia/);
  assert.equal((await loadDiaPrefixChoice(choicesDb, 'word', 'sense')).meaning_bin_key, 'between');
  console.log('PASS: native dia workbook, three categories, whole-word preservation, origin notes, bound-root dependencies, support-only rows, smaller-batch resume, explicit No, inactive publication and bounded teaching pages.');
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
