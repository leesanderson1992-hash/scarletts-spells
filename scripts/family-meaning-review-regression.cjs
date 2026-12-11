/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the shared queue warning guard. */
const assert = require('node:assert/strict');
const {currentFamilyMeaningReview}=require('../lib/teaching-dictionary-manager/family-meaning-review');
const change={canonical_word_id:'possible',sense_id:'adjective',family_key:'possible_family',component_part_id:'base',base_lemma:'possible'};
const old={...change,sense_morphology_id:'whole-word-analysis',event_sequence:1,action:'approve'};
const input={wordId:'possible',senseId:'adjective',senseMorphologyId:'poss-ible-analysis',changes:[change],membershipHistory:[old]};
assert.equal(currentFamilyMeaningReview(input),undefined,'Historical complete-base link must not block the new root analysis');
assert.equal(currentFamilyMeaningReview({...input,senseMorphologyId:'whole-word-analysis'}),'possible','A real meaning change on the selected analysis must remain visible');
assert.equal(currentFamilyMeaningReview({...input,membershipHistory:[old,{...old,sense_morphology_id:'poss-ible-analysis',event_sequence:2}]}),'possible','Use the latest event when the part id is reused');
assert.equal(currentFamilyMeaningReview({...input,membershipHistory:[]}), 'possible','Missing source evidence must not hide a meaning-change warning');
assert.equal(currentFamilyMeaningReview({...input,senseMorphologyId:null}), 'possible','Legacy analysis keeps the conservative warning');
assert.equal(currentFamilyMeaningReview({...input,senseId:'another-sense'}),undefined,'Sense boundaries are exact');
assert.equal(currentFamilyMeaningReview({...input,membershipHistory:[{...old,sense_morphology_id:'poss-ible-analysis',event_sequence:2,action:'withdraw'}]}),undefined);
assert.equal(currentFamilyMeaningReview({...input,changes:[{...change,family_key:'genuinely_changed_family',base_lemma:'different'},change]}),'different','Do not suppress a distinct family change');
console.log(JSON.stringify({passed:true,obsoleteLinkExcluded:true,currentMeaningChangeRetained:true,latestEventAndSenseGuards:true,missingEvidenceConservative:true}));
