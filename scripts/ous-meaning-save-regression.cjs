/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the authenticated action with bounded service fixtures. */
const assert=require('node:assert/strict'), Module=require('node:module');
const word='00000000-0000-4000-8000-000000000001';let admin=true,removed=false,stageBlocked=true,saves=0,stages=0;const original=Module._load;
const bundle={wordId:word,displayWord:'curious'},facts={age_band:'upper_primary'};
const db={from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:null,error:null})})};
Module._load=function(name,...args){
 if(name==='server-only')return{};
 if(name==='next/cache')return{revalidatePath(){},updateTag(){},unstable_cache:f=>f};
 if(name==='@/lib/admin/access')return{requireAdminUser:async()=>{if(!admin)throw Error('Admin required');return{id:'admin'}}};
 if(name==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>db};
 if(name==='@/lib/writing-engine/whole-writing/knowledge-repository')return{loadPublishedWritingAssociations:async()=>[]};
 if(name==='@/lib/adle/word-skill-relationships/pair-decision-veto')return{loadCurrentPairDeassignments:async()=>new Set(removed?[word+':D4_MOR_SUFFIXES_OUS_IOUS_EOUS']:[])};
 if(name==='@/lib/adle/word-skill-relationships/pair-key')return{canonicalPairKey:(word,skill)=>word+':'+skill};
 if(name==='@/lib/teaching-dictionary-manager/ing-staging-scope')return{ingReviewEnvironment:()=> 'staging'};
 if(name==='@/lib/teaching-dictionary-manager/lesson-review-requests')return{loadLessonReviewRequests:async()=>new Map([[word,{sense_id:'adjective'}]])};
 if(name==='@/lib/teaching-dictionary-manager/ous-meaning-choices')return{loadOusMeaningActivityRows:async()=>[{id:word,senseId:'adjective'}],saveOusMeaningChoice:async(_db,actor,input)=>{assert.equal(actor,'admin');assert.equal(input.senseId,'adjective');saves++;return{activity:'meaning_match',revision:'saved-revision'}}};
 if(name==='@/lib/teaching-dictionary-manager/able-ible-review')return{loadAbleIbleWorkbook:async()=>({bundles:[bundle],suffixFacts:new Map([[word,facts]])}),stageAbleIbleWord:async(_db,actor,b,s,f,skill)=>{assert.equal(b,bundle);assert.equal(f,facts);assert.equal(actor,'admin');assert.equal(s,'adjective');assert.equal(skill,'D4_MOR_SUFFIXES_OUS_IOUS_EOUS');stages++;if(stageBlocked)throw Error('Resolve the root family.')}};
 return original.call(this,name,...args);
};
const {saveOusMeaningActivity}=require('../app/(authenticated)/admin/teaching-dictionary/lesson-updates/ous-meaning-actions');
function form(sense='adjective'){const f=new FormData();f.set('word_id',word);f.set('sense_id',sense);f.set('meaning_activity','Meaning Match');return f;}
(async()=>{
 const partial=await saveOusMeaningActivity(form());assert(partial.ok);assert.match(partial.message,/Meaning activity saved.*Resolve the root family/);assert.equal(partial.revision,'saved-revision');assert.equal(saves,1);
 stageBlocked=false;const ready=await saveOusMeaningActivity(form());assert(ready.ok);assert.match(ready.message,/Publish applies/);assert.equal(stages,2);
 const wrong=await saveOusMeaningActivity(form('another-meaning'));assert(!wrong.ok);assert.equal(saves,2,'wrong meaning cannot write');
 removed=true;assert(!(await saveOusMeaningActivity(form())).ok);assert.equal(saves,2,'de-assignment cannot be undone by a choice');
 admin=false;await assert.rejects(()=>saveOusMeaningActivity(form()),/Admin required/);assert.equal(saves,2);
 console.log('PASS: authenticated save retains a choice before family readiness, stages approved facts unchanged, rejects wrong senses/de-assigned words and enforces admin access.');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
