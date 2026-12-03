import assert from 'node:assert/strict';
import {canonicalPrefixReviewMessages} from '../lib/teaching-dictionary-manager/prefix-review-status';
const ready={state:'ready_to_publish' as const,issues:[],legacyBlockers:['Editorial sign-off missing or stale'],pending:true,pendingBlockers:[]};
assert.deepEqual(canonicalPrefixReviewMessages(ready),['Approved Dictionary facts are ready. Publish the updated lesson version; no repeat fact approval is needed.']);
assert.deepEqual(canonicalPrefixReviewMessages({...ready,pendingBlockers:['Choose the age band.']}),['Choose the age band.']);
assert.deepEqual(canonicalPrefixReviewMessages({...ready,state:'needs_facts',issues:['Approve the selected meaning.']}),['Approve the selected meaning.']);
assert.deepEqual(canonicalPrefixReviewMessages({...ready,legacyBlockers:['Runtime loader rejects this word or its structure']}),['Runtime loader rejects this word or its structure']);
assert.deepEqual(canonicalPrefixReviewMessages({...ready,state:'current',pending:false}),[]);
console.log('PASS: canonical prefix readiness drops repeat editorial prompts and preserves real fact, metadata and runtime blockers.');
