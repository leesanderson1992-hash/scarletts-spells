/* eslint-disable @typescript-eslint/no-require-imports -- SSR regression for the teaching presentation. */
const assert = require('node:assert/strict');
global.React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { suffixTeachingPresentation } = require('../lib/adle/morphology/suffix-teaching-presentation');
const { TeachingPages } = require('../components/adle/first-impression/teaching-pages');
const teaching = { pages: [
  { id: 'what-suffix', title: 'What is a suffix?', paragraphs: [], examples: [] },
  { id: 'today-suffix', title: 'Discover the suffix -ous', paragraphs: ['Reviewed explanation.'], examples: Array.from({ length: 4 }, (_, i) => ({ text: `Example ${i}`, explanation: 'Reviewed meaning.' })) },
  { id: 'spelling-rules', title: 'Learn the spelling rules', paragraphs: [], examples: [], sections: [1, 2, 3, 4, 5].map(n => ({ heading: n === 3 ? 'Rule 3: Keep the e after a soft g' : `Rule ${n}: Reviewed rule`, paragraphs: ['Reviewed explanation.'] })) },
], meetWords: { words: [] } };
const before = JSON.stringify(teaching);
const config = suffixTeachingPresentation('D4_MOR_SUFFIXES_OUS_IOUS_EOUS', teaching);
function render(page) { return renderToStaticMarkup(React.createElement(TeachingPages, { config, initialPageIndex: page, includeMeetWords: false, onComplete() {} })); }
const discovery = render(1), rules = render(2), intro = render(0);
assert(discovery.includes('aria-label="Play the -ous sound"'));
assert(discovery.includes('/audio/teaching-sounds/ous-2bee835244604e4d.wav'));
assert(rules.includes('aria-label="Play the soft g sound"'));
assert(rules.includes('/audio/teaching-sounds/soft-g-d9e7365e43b45b9e.wav'));
assert(!intro.includes('data-teaching-sound'));
assert(!discovery.includes('autoPlay'));
assert.equal(JSON.stringify(teaching), before, 'Sound controls cannot change frozen lesson facts');
for (const skill of ['D4_MOR_SUFFIXES_LY_ALLY', 'D4_MOR_SUFFIXES_NESS']) {
  assert(!suffixTeachingPresentation(skill, teaching).pages.some(p => p.titleSound || p.sectionSounds));
}
const older = structuredClone(teaching); older.pages[1].examples.pop();
assert(!suffixTeachingPresentation('D4_MOR_SUFFIXES_OUS_IOUS_EOUS', older).pages.some(p => p.titleSound || p.sectionSounds));
console.log('PASS: accessible manual phoneme controls are scoped to current OUS teaching and preserve frozen facts.');

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const recordings = require('../content/teaching-dictionary/audio/approved-suffix-sounds-20261207/manifest.json');
for (const clip of recordings.recordings) {
  assert.equal(clip.approval, 'owner-approved');
  assert.equal(createHash('sha256').update(fs.readFileSync('public' + clip.src)).digest('hex'), clip.sha256, 'Lesson must use the exact owner-approved recording');
}
assert(discovery.includes('Sound recording credits (opens in a new tab)'));
assert(rules.includes('/audio/teaching-sounds/credits.txt'));
console.log('PASS: exact approved human recording hashes and accessible attribution.');
