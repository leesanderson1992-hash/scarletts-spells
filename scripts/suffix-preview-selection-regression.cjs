/* eslint-disable @typescript-eslint/no-require-imports */
// Run: NODE_OPTIONS=--conditions=react-server node --import tsx scripts/suffix-publication-plan-regression.cjs
const assert=require('node:assert/strict'),Module=require('node:module'),{randomUUID}=require('node:crypto');
const fingerprint='a'.repeat(64),scope={actor:randomUUID(),skill:'D4_MOR_SUFFIXES_LY_ALLY',environment:'staging'};
const originalIds=Array.from({length:41},()=>randomUUID()),plans=[],receipts=new Map(),launches=[];
let addedLater=false,loseCommitResponse=true,eligible=null;
const lesson=ids=>({status:'ready_to_launch',compilerReady:true,reviewedCandidateIds:ids,releaseId:'origin',profileSourceHash:'origin-hash',preflightFingerprint:ids===originalIds?fingerprint:require('node:crypto').createHash('sha256').update(ids.join(',')).digest('hex')});
const original=Module._load;
Module._load=function(n,...args){
 if(n==='./lesson-preflight')return{loadLessonReadiness:async s=>[lesson(s.candidateVersionIds)]};
 if(n==='./ready-lesson-publication')return{loadReadyLessonPublication:async(_db,s)=>({lesson:lesson(s.candidateVersionIds ? s.candidateVersionIds.filter(id=>!eligible || eligible.includes(id)) : (addedLater?[...originalIds,randomUUID()]:originalIds))})};
 if(n==='./suffix-publication-service')return{
  readLegacySuffixPublication:async()=>null,
  commitSuffixBatch:async(_db,_scope,fp,ids)=>{if(!receipts.has(fp)){assert(ids.length<=30);receipts.set(fp,ids);launches.push(ids);if(loseCommitResponse){loseCommitResponse=false;throw Error('Lost commit acknowledgement');}}return{phase:'verifying',launchId:fp};},
  verifySuffixBatch:async(_db,_scope,fp)=>{assert(receipts.has(fp));return{phase:'completed'};}
 };
 return original.call(this,n,...args);
};
const clone=v=>v===undefined?undefined:structuredClone(v);
const db={rpc:async()=>({data:{profileId:'origin',sourceRowHash:'origin-hash'},error:null}),from(table){assert.equal(table,'teaching_dictionary_suffix_publication_plans');let filters=[],op='select',patch;
 const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},maybeSingle(){return q},insert(v){op='insert';patch=v;return q},update(v){op='update';patch=v;return q},then(resolve,reject){try{let rows=plans.filter(r=>filters.every(f=>f(r)));
 if(op==='insert'){const row={id:randomUUID(),revision:0,status:'active',next_index:0,batch_fingerprint:null,completed_launch_ids:[],...patch};plans.push(row);rows=[row];}
 if(op==='update')rows.forEach(r=>Object.assign(r,patch));
 const data=clone(op==='select'?rows[0]??null:rows);return Promise.resolve({data,error:null}).then(resolve,reject);
 }catch(e){return Promise.reject(e).then(resolve,reject)}}};return q;
}};
(async()=>{try{
 const service=require('../lib/teaching-dictionary-manager/suffix-publication-plan');
 await assert.rejects(()=>service.commitSuffixPublication(db,scope,fingerprint),/Lost commit/);
 addedLater=true; // Saved selection cannot grow when another review arrives.
 let progress=await service.readSuffixPublication(db,scope);assert.equal(progress.totalWords,41);assert.equal(progress.phase,'verifying');
 progress=await service.verifySuffixPublication(db,scope,fingerprint);assert.equal(progress.completedWords,20);assert.equal(progress.phase,'publishing');
 assert.equal((await service.verifySuffixPublication(db,scope,fingerprint)).completedWords,20,'Lost verification response must not skip a batch');
 while(progress.phase!=='completed'){await service.commitSuffixPublication(db,scope,fingerprint);progress=await service.verifySuffixPublication(db,scope,fingerprint);}
 assert.equal(progress.completedWords,41);assert.deepEqual(launches.map(x=>x.length),[20,20,1]);assert.deepEqual(launches.flat(),originalIds);
 assert.equal((await service.commitSuffixPublication(db,scope,fingerprint)).phase,'completed');assert.equal(launches.length,3);assert.equal(await service.readSuffixPublication(db,scope),null);
 plans[0].status='cancelled'; await assert.rejects(()=>service.verifySuffixPublication(db,scope,fingerprint),/selection was replaced/); await assert.rejects(()=>service.commitSuffixPublication(db,scope,fingerprint),/refreshed preview/); assert.equal(launches.length,3);
 plans.length=0; receipts.clear(); launches.length=0; addedLater=true;
 const stale='b'.repeat(64);
 const selected=originalIds.slice(0,2);
 const fresh=await service.commitSuffixPublication(db,scope,stale,selected);
 assert.equal(fresh.totalWords,2,'Unchanged reviewed versions can publish despite a changed whole-preview fingerprint');
 assert.deepEqual(plans[0].version_ids,selected,'Newly ready words outside the shown selection must not be added');
 plans.length=0; receipts.clear(); launches.length=0;
 eligible=[selected[0]];
 const partial=await service.commitSuffixPublication(db,scope,'c'.repeat(64),selected);
 assert.equal(partial.totalWords,1,'Only still-ready original reviews publish');
 assert.deepEqual(plans[0].version_ids,eligible);
 plans.length=0; eligible=[];
 await assert.rejects(()=>service.commitSuffixPublication(db,scope,'d'.repeat(64),selected),e=>e.code==='SUFFIX_PREVIEW_CHANGED');
 assert.equal(plans.length,0,'A fully blocked selection must never create a plan');
 eligible=null;
 await assert.rejects(()=>service.commitSuffixPublication(db,scope,'e'.repeat(64)),e=>e.code==='SUFFIX_PREVIEW_CHANGED','Old clients still require the exact preview fingerprint');
 console.log('Suffix publication plan: 41 words, frozen selection, lost responses, reload, retry and exact completion passed.');
 }finally{Module._load=original;}})().catch(e=>{console.error(e);process.exitCode=1});
