import assert from 'node:assert/strict';
import { canonicalIntakeSourceSkill } from '../lib/adle/canonical-intake/source-skill';
import { SUFFIX_SKILL_SUCCESSORS } from '../lib/adle/morphology/suffix-curriculum';
import { routeActivationFacts } from '../lib/adle/loaders/canonical-intake-live';
import type { SupabaseClient } from '@supabase/supabase-js';
process.env.ADLE_SUFFIX_CURRICULUM_V2='enabled';
process.env.ADLE_SUFFIX_REVIEW_FIRST='enabled';
process.env.ADLE_SUFFIX_CURRICULUM_ACTIVE_SKILLS=Object.values(SUFFIX_SKILL_SUCCESSORS).join(',');
for(const [old,next] of Object.entries(SUFFIX_SKILL_SUCCESSORS)) {
  assert.equal(canonicalIntakeSourceSkill(old),next);
  assert.equal(canonicalIntakeSourceSkill(old,{old_micro_skill_key:old,new_micro_skill_key:next}),next);
}
assert.equal(canonicalIntakeSourceSkill('old',{resolver_change:true,new_micro_skill_key:'new'}),'new');
assert.throws(()=>canonicalIntakeSourceSkill('old',{old_micro_skill_key:'other',new_micro_skill_key:'new'}));
process.env.VERCEL_ENV='production';
process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='production';
process.env.ADLE_BASE_WORD_FAMILY_PILOT_ENABLED='enabled';
process.env.ADLE_BASE_WORD_FAMILY_PILOT_SCOPE='all_eligible';
process.env.ADLE_DYNAMIC_SUFFIX_PRODUCTION_ENABLED='enabled';
process.env.ADLE_DYNAMIC_PREFIX_PRODUCTION_ENABLED='enabled';
const tables:string[]=[];
const db={from(table:string){tables.push(table);assert(!/prefix|compound|activation|dependency|family/.test(table),`unrelated route read: ${table}`);const query:Record<string,unknown>={then:(ok:(value:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(ok)};for(const op of ['select','eq','in','order','range','limit','like'])query[op]=()=>query;return query;}} as unknown as SupabaseClient;
await routeActivationFacts(db,'fixture-child',[],['D4_MOR_SUFFIXES_LY_ALLY']);
assert(tables.includes('canonical_teaching_dictionary_suffix_profiles'));
assert(!tables.includes('adle_curriculum_release_manifests'));
console.log('canonical-intake-shared-source-regression: passed (successors, governed receipts, route isolation)');
