import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {discoverLessonWordIds} from '../lib/teaching-dictionary-manager/lesson-word-scope';
import {ED_REGULAR_SKILL} from '../lib/adle/ing/contracts';

async function main(){
 process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';
 const calls:{table:string;filters:Record<string,unknown>}[]=[];
 const db={from(table:string){const filters:Record<string,unknown>={};const q={select(){return q},in(key:string,value:unknown){filters[key]=value;return q},eq(key:string,value:unknown){filters[key]=value;return q},order(){return q},async range(){calls.push({table,filters});return {error:null,data:table==='adle_reviewed_word_skill_pairs'?[{canonical_word_id:'reviewed'}]:table==='canonical_teaching_dictionary_word_support'?[{canonical_word_id:'support'}]:table==='spelling_canonical_mappings'?[{correct_spelling_normalized:'mapped'}]:table==='canonical_teaching_dictionary_words'?[{id:'mapped-id'}]:[]}}};return q},async rpc(name:string,args:Record<string,unknown>){assert.equal(name,'adle_released_inflection_memberships_v2');assert.equal(args.p_micro_skill_key,ED_REGULAR_SKILL);return{error:null,data:[{canonical_word_id:'released-id',micro_skill_key:ED_REGULAR_SKILL,content_valid:true,member_role:'target'}]}}} as unknown as SupabaseClient;
 assert.deepEqual((await discoverLessonWordIds(db,ED_REGULAR_SKILL)).sort(),['mapped-id','released-id','reviewed','support']);
 for(const call of calls){if(call.table==='canonical_teaching_dictionary_words')assert.deepEqual(call.filters.normalised_word,['mapped'],'never scan the whole Dictionary to resolve a mapping');else assert.deepEqual(call.filters.micro_skill_key,[ED_REGULAR_SKILL],'discovery must stay on the chosen lesson');}
 assert.equal(calls.filter(c=>c.table==='canonical_teaching_dictionary_words').length,1);
 console.log('Regular -ed discovery: scoped reviewed/support/resolver/released identities, bounded Dictionary lookup, no approvals inferred.');
}
void main();
