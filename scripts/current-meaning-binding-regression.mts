import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {loadCurrentLessonSenses} from '../lib/teaching-dictionary-manager/lesson-sense-projection';
process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';
const pronunciation={id:'uk',ipa:'/test/',spokenSyllableCount:1,stressPattern:'primary'};
const sense={id:'current',definition:'Approved current meaning.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'A test.',dictationTargetTokenIndex:1};
const binding=(s:typeof sense)=>({environment_key:'staging',canonical_word_id:'word',micro_skill_key:'skill',sense_id:s.id,sense_snapshot:s,pronunciation_snapshot:pronunciation});
let sets={senses:[sense],pronunciations:[pronunciation]},bindings=[binding({...sense,id:'removed'}),binding(sense)];
const client={from(table:string){const q={select(){return q},eq(){return q},in(){return q},then(resolve:(v:unknown)=>unknown){const data=table==='teaching_dictionary_effective_lesson_sense_bindings'?bindings:table==='teaching_dictionary_reviewed_sense_sets'?[{canonical_word_id:'word',sense_set:sets}]:sets.senses.map(s=>({id:'sentence-'+s.id,canonical_word_id:'word',sense_id:s.id,sentence:s.dictationSentence,target_token_index:1,source_row_hash:'reviewed'}));return Promise.resolve({data,error:null}).then(resolve)}};return q}} as unknown as SupabaseClient;
async function main(){
 assert.equal((await loadCurrentLessonSenses(client,['word'],['skill'])).get('word:skill')?.status,'current','Removed aliases cannot block an explicitly selected current meaning');
 bindings=[binding({...sense,id:'removed'})];assert.equal((await loadCurrentLessonSenses(client,['word'],['skill'])).get('word:skill')?.status,'stale','A removed choice alone cannot choose a replacement');
 const second={...sense,id:'second',definition:'Another approved meaning.'};sets={senses:[sense,second],pronunciations:[pronunciation]};bindings=[binding(sense),binding(second)];
 assert.equal((await loadCurrentLessonSenses(client,['word'],['skill'])).get('word:skill')?.status,'stale','Two valid choices remain ambiguous');
 const perSense=await loadCurrentLessonSenses(client,['word'],['skill'],true);assert.equal(perSense.get('word:skill:current')?.status,'current');assert.equal(perSense.get('word:skill:second')?.status,'current');
 sets={senses:[sense],pronunciations:[pronunciation]};bindings=[binding({...sense,definition:'Older wording.'})];assert.equal((await loadCurrentLessonSenses(client,['word'],['skill'])).get('word:skill')?.status,'stale','Changed facts require a current publication binding');
 console.log('Current meaning selection ignores obsolete aliases while preserving ambiguity and snapshot freshness.');
}main().catch(e=>{console.error(e);process.exitCode=1});
