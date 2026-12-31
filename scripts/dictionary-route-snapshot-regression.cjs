/* Model the server-private gates being absent from a browser bundle. */
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const skills=['D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS','D4_INF_PLURALS_VES'];
const program=`require('tsx/cjs');
const c=require('./lib/teaching-dictionary-manager/contracts'),
 a=require('./lib/teaching-dictionary-manager/activity-assessment'),
 v=require('./lib/adle/composable-lesson/activity-variants'),
 r=require('./lib/teaching-dictionary-manager/readiness'),
 registry=require('./lib/adle/curriculum-readiness/route-registry').ADLE_CURRICULUM_ROUTE_REGISTRY;
function model(skill,definitions){const payload={displayWord:'people',definition:'Human beings.',dictationSentence:'The people waved.',dictationTargetTokenIndex:1,ageBand:'middle_primary',frequencyBand:'high',complexityBand:'medium',metadata:c.emptyMetadata(),canonicalMorphology:c.emptyMorphology(),skillKeys:[skill],skillSenseIds:{},routeContents:[]};
 const route=c.routeForSkill(skill,definitions),contents=c.routeContentsForSelectedSkills(payload,definitions),content=contents[0];return {route,contents,variants:route?v.activityVariantsForRoute(route.routeId,skill,definitions):[],requirements:content?r.routeRequirements(content,payload,undefined,definitions):[],activities:a.assessWordActivities({microSkillKey:skill,payload,routeContent:content??null,releasedMember:false,routeDefinitions:definitions})};}
`;
const server=JSON.parse(execFileSync(process.execPath,['-e',program+`console.log(JSON.stringify({registry,models:${JSON.stringify(skills)}.map(s=>model(s))}));`],{encoding:'utf8',maxBuffer:2*1024*1024,env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'https://qkpjbajicacbrphthibk.supabase.co',ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging',ADLE_IRREGULAR_PLURAL_NATIVE_WORKBOOK:'enabled',ADLE_PLURAL_VES_NATIVE_WORKBOOK:'enabled'}}));
assert.deepEqual(JSON.parse(JSON.stringify(server.registry)),server.registry,'The authoring snapshot contains only serializable route data');
process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkpjbajicacbrphthibk.supabase.co';
delete process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT;delete process.env.ADLE_IRREGULAR_PLURAL_NATIVE_WORKBOOK;delete process.env.ADLE_PLURAL_VES_NATIVE_WORKBOOK;
require('tsx/cjs');
const c=require('../lib/teaching-dictionary-manager/contracts'),a=require('../lib/teaching-dictionary-manager/activity-assessment'),v=require('../lib/adle/composable-lesson/activity-variants'),r=require('../lib/teaching-dictionary-manager/readiness');
for(const [index,skill]of skills.entries()){
 assert.equal(c.routeForSkill(skill),null,'Private runtime gates remain closed by default');
 const payload={displayWord:'people',definition:'Human beings.',dictationSentence:'The people waved.',dictationTargetTokenIndex:1,ageBand:'middle_primary',frequencyBand:'high',complexityBand:'medium',metadata:c.emptyMetadata(),canonicalMorphology:c.emptyMorphology(),skillKeys:[skill],skillSenseIds:{},routeContents:[]};
 const route=c.routeForSkill(skill,server.registry),contents=c.routeContentsForSelectedSkills(payload,server.registry),content=contents[0];
 const browser={route,contents,variants:v.activityVariantsForRoute(route.routeId,skill,server.registry),requirements:r.routeRequirements(content,payload,undefined,server.registry),activities:a.assessWordActivities({microSkillKey:skill,payload,routeContent:content,releasedMember:false,routeDefinitions:server.registry})};
 assert.deepEqual(JSON.parse(JSON.stringify(browser)),server.models[index],'Server and browser authoring/check models must match without private browser env');
 assert(browser.activities.length>0);assert.equal(c.routeForSkill(skill),null,'An authoring snapshot never changes the default runtime registry');
}
console.log('PASS: server/browser route drafts, activity variants and readiness agree; private runtime gates remain unchanged.');
