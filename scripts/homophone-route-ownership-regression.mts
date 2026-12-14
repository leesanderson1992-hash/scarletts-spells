import assert from 'node:assert/strict';
import {ADLE_CURRICULUM_ROUTE_REGISTRY,getCurriculumRouteDefinition,getCurriculumRouteOwnerForTaxonomy,getNewAssignmentCurriculumRouteForMicroSkill,getCurriculumRouteOwnedMicroSkills} from '../lib/adle/curriculum-readiness/route-registry';
import {resolveCanonicalIntakeRoute} from '../lib/adle/canonical-intake/route-readiness';
import {HOMOPHONE_LESSONS} from '../lib/adle/homophone/lesson';
const legacy=getCurriculumRouteDefinition('homophone_word_lab','v2')!;
const contextual=getCurriculumRouteDefinition('homophone_contextual_choice','v1')!;
const shared=contextual.supportedMicroSkillKeys.filter(key=>legacy.supportedMicroSkillKeys.includes(key));
assert(shared.includes('D4_HOM_FUNCTION_WORD_HOMOPHONES_WERE_WHERE_WEAR'));
for(const key of shared){
 assert.equal(getCurriculumRouteOwnerForTaxonomy({microSkillKey:key,skillClusterKey:null})?.routeId,'homophone_word_lab');
 assert.equal(getNewAssignmentCurriculumRouteForMicroSkill(key)?.routeId,'homophone_word_lab');
 assert.equal(resolveCanonicalIntakeRoute(key).routeId,'homophone_word_lab');
 assert(contextual.supportedMicroSkillKeys.includes(key),'Explicit contextual activation and saved snapshots must remain supported');
}
for(const key of contextual.supportedMicroSkillKeys.filter(key=>!legacy.supportedMicroSkillKeys.includes(key)))
 assert.equal(getCurriculumRouteOwnerForTaxonomy({microSkillKey:key,skillClusterKey:null})?.routeId,'homophone_contextual_choice');
assert.deepEqual(legacy.supportedMicroSkillKeys,HOMOPHONE_LESSONS.map(l=>l.microSkillKey).sort());
for(const key of new Set(ADLE_CURRICULUM_ROUTE_REGISTRY.flatMap(getCurriculumRouteOwnedMicroSkills)))
 assert.doesNotThrow(()=>getCurriculumRouteOwnerForTaxonomy({microSkillKey:key,skillClusterKey:null}),`Ambiguous declared owner: ${key}`);
console.log(JSON.stringify({passed:true,sharedHomophoneKeys:shared.length,allDeclaredOwnersUnique:true,legacyAndContextualCompatibilityPreserved:true}));

// Contextual selection remains explicit and child-scoped even for a shared key.
const {contextualHomophoneRouteSelectedForChild}=await import('../lib/adle/homophone/convergence-readiness-loader');
const {allEligibleActivationReport}=await import('../lib/adle/route-activation-scope');
let active=true;
const client={from(table:string){const query={select(){return this},eq(){return this},async maybeSingle(){return {data:table==='adle_route_activation_heads'?{current_revision_id:'revision'}:{activation_status:active?'enabled':'paused',activation_route_key:'homophone_contextual_choice:v1',readiness_report:allEligibleActivationReport()},error:null}}};return query;}} as unknown as import('@supabase/supabase-js').SupabaseClient;
const probe={client,childId:'11111111-1111-4111-8111-111111111111',microSkillKey:shared[0],environmentKey:'production' as const};
assert.equal(await contextualHomophoneRouteSelectedForChild(probe),true);
active=false;
assert.equal(await contextualHomophoneRouteSelectedForChild(probe),false);
console.log('explicit contextual activation and pause preserved');
