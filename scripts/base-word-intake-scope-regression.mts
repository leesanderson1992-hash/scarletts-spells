import assert from 'node:assert/strict';
import { scopeBaseWordIntakeActivation } from '../lib/adle/loaders/base-word-intake-scope';
import type { ActivatedBaseWordReleaseAuthority } from '../lib/adle/curriculum-release-activation';
const source={activationRevisionId:'immutable-revision',releaseManifestId:'immutable-release',family:{families:[
 {baseFamilyKey:'first',members:[{canonicalWordId:'target'},{canonicalWordId:'base'},{canonicalWordId:'practice'}]},
 {baseFamilyKey:'second',baseWordId:'support-base',members:[{canonicalWordId:'other'}]},
 {baseFamilyKey:'also-target',members:[{canonicalWordId:'target'},{canonicalWordId:'another-base'}]},
]},dictionaryWords:['target','base','practice','other','another-base'].map(canonicalWordId=>({canonicalWordId}))} as ActivatedBaseWordReleaseAuthority;
const frozen=structuredClone(source);
const scoped=scopeBaseWordIntakeActivation(source,['target']);
assert.deepEqual(scoped.family.families.map(f=>f.baseFamilyKey),['first','also-target'],'Keep all possible released families; do not hide ambiguity');
assert.deepEqual(scoped.dictionaryWords.map(w=>w.canonicalWordId),['target','base','practice','another-base']);
assert.equal(scoped.activationRevisionId,source.activationRevisionId);
assert.equal(scoped.releaseManifestId,source.releaseManifestId);
assert.deepEqual(source,frozen,'Never mutate immutable authority');
assert.equal(scopeBaseWordIntakeActivation(source,['new-assigned-target'],['support-base']).family.families[0].baseFamilyKey,'second','Keep potential existing anchor families for assigned extensions');
assert.equal(scopeBaseWordIntakeActivation(source,['new-assigned-target']).family.families.length,0,'New targets must be discovered through approved assigned facts, never an unrelated legacy family');
console.log('base-word-intake-scope-regression: passed');
