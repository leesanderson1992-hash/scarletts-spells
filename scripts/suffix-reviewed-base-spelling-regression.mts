import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadSuffixImmediateBase } from '../lib/teaching-dictionary-manager/suffix-immediate-base';
const part=(id:string,kind:string,sourceText:string,surfaceText=sourceText,start=0)=>({id,kind,sourceText,surfaceText,gloss:'reviewed meaning',displayRange:{start,end:start+surfaceText.length}});
const target=[part('p','prefix','super'),part('r','root','vis','vis',5),part('s','suffix','ion','ion',8)];
function fixture(options:{transform?:boolean;ambiguous?:boolean;wrongParts?:boolean}={}){
 const baseParts=[part('p','prefix',options.wrongParts?'under':'super'),part('r','root','vis','vise',5)];
 const senses=[{id:'base',definition:'Watch over and guide someone.',partOfSpeech:'verb',pronunciationId:'uk'}];
 if(options.ambiguous)senses.push({...senses[0],id:'other'});
 const rows:Record<string,Record<string,unknown>[]>={canonical_teaching_dictionary_words:[{id:'word',display_word:'supervise',normalised_word:'supervise',dialect_code:'en-GB',row_status:'active'}],teaching_dictionary_reviewed_sense_sets:[{canonical_word_id:'word',reviewed_at:'2026-12-12T00:00:00Z',sense_set:{senses,pronunciations:[{id:'uk',ipa:'/ˈsuː.pə.vaɪz/',spokenSyllableCount:3,stressPattern:'primary-unstressed-unstressed'}]}}],teaching_dictionary_current_sense_morphology:senses.map(s=>({id:'m-'+s.id,canonical_word_id:'word',sense_id:s.id,morphology_parts:baseParts,morphology_joins:[{afterPartId:'p',beforePartId:'r',joinType:'none'}],morphology_transformations:options.transform===false?[]:[{type:'other_reviewed_change',sourcePartId:'r',sourceText:'vis',surfaceText:'vise',explanation:'Reviewed vis to vise spelling.'}],word_sum:'super + vis → supervise'})),teaching_dictionary_current_sense_family_memberships:senses.map(s=>({canonical_word_id:'word',sense_id:s.id,sense_morphology_id:'m-'+s.id,family_key:'vis-family',component_part_id:'r',relationship_kind:'derived'}))};
 let wordReads=0;
 const db={from(table:string){if(table==='canonical_teaching_dictionary_words')wordReads++;const filters:Array<(r:Record<string,unknown>)=>boolean>=[];const q={select(){return q},eq(k:string,v:unknown){filters.push(r=>r[k]===v);return q},in(k:string,v:unknown[]){filters.push(r=>v.includes(r[k]));return q},maybeSingle(){return Promise.resolve({data:(rows[table]??[]).filter(r=>filters.every(f=>f(r)))[0]??null,error:null})},then(resolve:(v:unknown)=>unknown,reject?:(e:unknown)=>unknown){return Promise.resolve({data:(rows[table]??[]).filter(r=>filters.every(f=>f(r))),error:null}).then(resolve,reject)}};return q}} as unknown as SupabaseClient;
 return {db,reads:()=>wordReads};
}
const valid=fixture();const source=await loadSuffixImmediateBase(valid.db,target as never,'vis-family',true);assert.equal(source?.displayWord,'supervise');assert.equal(source?.senseId,'base');assert.equal(valid.reads(),3,'complete-base lookup must remain bounded');
await assert.rejects(()=>loadSuffixImmediateBase(fixture({transform:false}).db,target as never,'vis-family',true));
await assert.rejects(()=>loadSuffixImmediateBase(fixture({wrongParts:true}).db,target as never,'vis-family',true));
await assert.rejects(()=>loadSuffixImmediateBase(fixture({ambiguous:true}).db,target as never,'vis-family',true));
const selected=await loadSuffixImmediateBase(fixture({ambiguous:true}).db,target as never,'vis-family',true,false,{selection:{wordId:'word',senseId:'base'}});assert.equal(selected?.senseId,'base');
await assert.rejects(()=>loadSuffixImmediateBase(fixture().db,target as never,'vis-family',true,false,{selection:{wordId:'different',senseId:'base'}}));
const simple=[part('b','base','act'),part('s','suffix','ion','ion',3)];const skipped=fixture();assert.equal(await loadSuffixImmediateBase(skipped.db,simple as never,'vis-family'),undefined);assert.equal(skipped.reads(),0);
console.log('PASS: reviewed final-e complete bases, preserved root parts, bounded reads and explicit ambiguous-sense selection');
