import assert from 'node:assert/strict';
import {compoundReviewStatusGroups} from '../lib/teaching-dictionary-manager/compound-review-status';
const rows=Array.from({length:30},(_,i)=>({id:String(i),reviewStatus:'ready_to_publish'}));
const pending=['homework','therefore','today'].map(id=>({id,reviewStatus:'needs_information'}));
const groups=compoundReviewStatusGroups([...rows,...pending]);
assert.equal(groups.ready.length,30);assert.deepEqual(groups.needsInformation.map(row=>row.id),['homework','therefore','today']);
assert.equal(compoundReviewStatusGroups([{id:'unclassified'}]).ready.length,0,'Unknown readiness must never be treated as ready');
console.log('PASS: ready publications are separate from genuinely missing facts; unknown states fail closed.');
