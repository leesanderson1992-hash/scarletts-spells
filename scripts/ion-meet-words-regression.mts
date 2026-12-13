import assert from 'node:assert/strict';
import { suffixTeachingPresentation } from '../lib/adle/morphology/suffix-teaching-presentation';
import type { MorphologyWordSnapshot } from '../lib/adle/morphology/payload';
import type { ResolvedMorphologyTeachingPages } from '../lib/adle/morphology/morphology-teaching-pages';
const skill = 'D4_MOR_SUFFIXES_ION_NOUNS';
const cases = [
  ['competition', 'compete', ['compete', 'i', 'tion']],
  ['addition', 'add', ['add', 'i', 'tion']],
  ['definition', 'define', ['define', 'i', 'tion']],
  ['supervision', 'supervise', ['super', 'vis', 'ion']],
  ['progression', 'progress', ['progress', 'ion']],
] as const;
const teaching = { pages: [
  { id: 'today-suffix', title: 'Discover the suffix -ion', examples: Array.from({ length: 4 }, () => ({ text: 'Reviewed example', explanation: 'Approved meaning.' })), paragraphs: [] },
  { id: 'spelling-rules', title: 'Rules', examples: [], paragraphs: [], sections: Array.from({ length: 3 }, (_, i) => ({ heading: 'Rule ' + (i + 1) + ': Reviewed spelling', paragraphs: [] })) },
], meetWords: { words: cases.map(([word, base]) => ({ id: word, word, wordParts: [base, 'ion'], detail: 'Approved noun meaning.' })) } } as unknown as ResolvedMorphologyTeachingPages;
const words = cases.map(([word, base, parts]) => ({ canonicalWordId: word, displayWord: word, semanticBaseText: base,
  canonicalWordSum: parts.join(' + ') + ' → ' + word,
  parts: [{ sourceText: base }, { sourceText: 'ion' }],
  partsMeaning: { version: 'dictionary_parts_v1', components: parts.map(text => ({ text })) },
})) as unknown as MorphologyWordSnapshot[];
const before = JSON.stringify({ teaching, words });
const result = suffixTeachingPresentation(skill, teaching, words);
for (const [index, [, base, parts]] of cases.entries()) {
  assert.deepEqual(result.meetWords.words[index].wordParts, [...parts]);
  assert.equal(words[index].semanticBaseText, base, 'Keep the complete verb for meaning and Build');
}
const legacy = structuredClone(words); delete legacy[0].canonicalWordSum;
assert.deepEqual(suffixTeachingPresentation(skill, teaching, legacy).meetWords.words[0].wordParts, ['compete', 'i', 'tion']);
assert.equal(JSON.stringify({ teaching, words }), before, 'Do not rewrite existing immutable lessons');
assert.deepEqual(suffixTeachingPresentation(skill, teaching).meetWords, teaching.meetWords, 'Keep an unmatched entry unchanged');
console.log('PASS: ION Meet the Words preserves frozen connectors, actual suffix parts, deeper roots and complete teaching bases.');
