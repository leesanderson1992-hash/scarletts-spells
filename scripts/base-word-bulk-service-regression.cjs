/* eslint-disable @typescript-eslint/no-require-imports -- Service boundary regression with deterministic review and native publisher ports. */
const assert=require('node:assert/strict'),Module=require('module');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),words=[id(1),id(2)],bases=[id(3),id(4)],actor=id(5),active=new Set();
let saves=0,carried=[],anchorReads=0;
const original=Module._load;
Module._load=function(n,...args){
 if(n==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>({})};
 if(n==='./ing-staging-scope')return{ingReviewEnvironment:()=> 'staging'};
 if(n==='./base-word-review')return{loadIdentifyBaseReview:async()=>({current:[...active].map(canonicalWordId=>({canonicalWordId})),rows:words.map((wordId,i)=>({id:wordId,baseWordId:bases[i],note:'Ready',choices:[{id:'selected'}]}))})};
 if(n==='@/lib/adle/base-word-canonical-workflow')return{canonicalBaseWordWorkflowEnabled:()=>true};
 if(n==='@/lib/adle/loaders/base-word-family-anchors')return{loadBaseWordFamilyAnchors:async(db,ids)=>{anchorReads++;assert.deepEqual(ids,bases);return[{wordId:bases[0]}]}};
 if(n==='./reuse-approved-legacy-facts')return{reuseApprovedLegacyDictionaryFacts:async(db,who,wordId)=>{assert.equal(who,actor);carried.push(wordId)}};
 if(n==='./bulk-approval-service')return{saveBulkSkillApprovalsAsActor:async(input,who)=>{saves++;assert.equal(who,actor);assert.equal(input.microSkillKey,'D4_MOR_BASE_WORDS_IDENTIFY_BASE');assert.equal(input.allowReassignment,false);assert.equal(input.workbookReadback,true);assert.deepEqual(input.applyWordIds,words);words.forEach(id=>active.add(id));return{ok:true,blocked:[]}}};
 return original.call(this,n,...args);
};
(async()=>{try{const service=require('../lib/teaching-dictionary-manager/base-word-bulk-publish-service').publishReadyBaseWordBatch;
const input=words.map(wordId=>({wordId,senseId:'selected'}));const first=await service(input,actor);
assert.deepEqual(first.publishedWordIds,words);assert.deepEqual(carried,[bases[1]],'Only a selected word’s missing legacy support base is represented; modern approvals are reused');
const retry=await service(input,actor);assert.deepEqual(retry.alreadyActiveWordIds,words);assert.equal(saves,1);assert.equal(anchorReads,1);assert.equal(carried.length,1);
console.log('Base bulk service: scoped native publication, no reassignment, legacy support reuse and retry passed.');
}finally{Module._load=original}})().catch(e=>{console.error(e.stack);process.exitCode=1});
