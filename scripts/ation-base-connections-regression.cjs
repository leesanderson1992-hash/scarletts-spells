/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('assert/strict'),Module=require('module');
const {ationVerbIngForm,canonicalAtionActivityMeaning}=require('../lib/adle/morphology/ation-activity-presentation');
assert.equal(ationVerbIngForm('consider','Careful thought about something before deciding.','unstressed-primary-unstressed'),'considering');
assert.equal(ationVerbIngForm('refer','','unstressed-primary'),'referring');
assert.equal(ationVerbIngForm('open','','primary-unstressed'),'opening');
assert.equal(ationVerbIngForm('travel','','primary-unstressed'),'travelling');
assert.equal(ationVerbIngForm('consider'),null,'Missing reviewed stress still requires resolution');
assert.equal(canonicalAtionActivityMeaning({semanticBaseText:'consider',baseStressPattern:'unstressed-primary-unstressed',derivedMeaning:'Careful thought about something before deciding.',parts:[{role:'base',sourceText:'consider'},{role:'suffix',sourceText:'ation',gloss:'The process of'}]}),'The process of considering.');
const original=Module._load;
const senses=[{id:'companions',partOfSpeech:'verb',definition:'To spend time with other people.',pronunciationId:'uk'},{id:'society',partOfSpeech:'verb',definition:'To teach someone how to behave within society.',pronunciationId:'uk'}];
Module._load=function(n,...a){if(n==='./multi-sense-export')return{loadReviewedMeaningBundles:async()=>[{wordId:'socialise-id',displayWord:'socialise',sourceSenseReviewedAt:'reviewed',senseSet:{senses,pronunciations:[{id:'uk',stressPattern:'primary-unstressed-unstressed'}]},analyses:senses.map(s=>({senseId:s.id,familyKey:'soci'}))}]};return original.call(this,n,...a)};
const {loadSuffixImmediateBase}=require('../lib/teaching-dictionary-manager/suffix-immediate-base');
const db={from(){const q={select(){return q},eq(){return q},maybeSingle:async()=>({data:{id:'socialise-id',display_word:'socialise'},error:null})};return q}};
const parts=[{sourceText:'soci'},{sourceText:'al'},{sourceText:'ise'},{sourceText:'ation'}];
(async()=>{try{await assert.rejects(()=>loadSuffixImmediateBase(db,parts,'soci'),/approved verb meaning/);
const chosen=await loadSuffixImmediateBase(db,parts,'soci',false,false,{selection:{wordId:'socialise-id',senseId:'society'}});assert.equal(chosen.senseId,'society');assert.equal(chosen.senseSet.senses.length,1);assert.equal(chosen.senseSet.senses[0].definition,senses[1].definition);
await assert.rejects(()=>loadSuffixImmediateBase(db,parts,'soci',false,false,{selection:{wordId:'another-word',senseId:'society'}}),/selected complete base/);
assert.deepEqual(senses.map(s=>s.id),['companions','society']);console.log('PASS: reviewed stress resolves considering, explicit approved verb selection is exact, and ambiguity still blocks without a choice.');}finally{Module._load=original}})().catch(e=>{console.error(e.stack);process.exitCode=1});