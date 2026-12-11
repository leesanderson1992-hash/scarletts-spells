/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const {recoverSuffixPublication:recover}=require('../lib/teaching-dictionary-manager/suffix-publication-recovery');
const old='a'.repeat(64),fresh='b'.repeat(64),pending={fingerprint:old,phase:'publishing'},saved={fingerprint:old,phase:'verifying',completedWords:20,totalWords:42};
assert.equal(recover(pending,null,fresh),null,'A finished server selection cannot leave an obsolete Resume button');
assert.equal(recover(pending,null,old),pending,'Retry an unacknowledged current intent when no server plan exists yet');
assert.equal(recover(pending,saved,fresh),saved,'A saved plan must survive newer unrelated word reviews');
assert.equal(recover(null,saved,fresh),saved,'A fresh browser session must recover the saved batch');
const complete={fingerprint:old,phase:'completed'};assert.equal(recover(complete,null,fresh),complete);
assert.equal(recover(null,null,fresh),null);
console.log('PASS: obsolete browser intent cleared; real saved progress, fresh sessions and current retries preserved.');
