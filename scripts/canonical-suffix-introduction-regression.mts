import assert from 'node:assert/strict';
import {canonicalSuffixIntroduction} from '../lib/adle/morphology/canonical-suffix-examples';
const original={examples:[{affix:'able',base:'wash',word:'washable',meaning:'old'},{affix:'ible',base:'sens',word:'sensible',meaning:'old'}],spellingRules:['Use wash → washable.','Use sens- → sensible.']};
const current=canonicalSuffixIntroduction(original,[{affixVariant:'able',displayWord:'noticeable',semanticBaseText:'notice',derivedMeaning:'Able to Easily see or recognise'}]);
assert.deepEqual(current.examples,[{affix:'able',base:'notice',word:'noticeable',meaning:'Able to Easily see or recognise'}]);
assert.deepEqual(current.spellingRules,['Use notice → noticeable.']);
assert.equal(original.examples[0].word,'washable');
console.log('Canonical introductory examples and embedded rule facts passed');
