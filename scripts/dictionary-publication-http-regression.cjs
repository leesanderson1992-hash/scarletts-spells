/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),Module=require('node:module');
const {AuthCheckUnavailableError}=require('../lib/supabase/auth-check');
process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkpjbajicacbrphthibk.supabase.co';process.env.ADLE_SUFFIX_CURRICULUM_V2='enabled';process.env.ADLE_SUFFIX_REVIEW_FIRST='enabled';
let mode='unavailable',authCalls=0,serviceCalls=0,dbCalls=0;const actor='00000000-0000-4000-8000-000000000001';const db={};
const original=Module._load;Module._load=function(name,...args){
 if(name==='@/lib/admin/access')return{getAdminUser:async()=>{authCalls++;if(mode==='unavailable')throw new AuthCheckUnavailableError();return mode==='authorized'?{status:mode,user:{id:actor}}:{status:mode,user:null};}};
 if(name==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>{dbCalls++;return db;}};
 if(name==='@/lib/teaching-dictionary-manager/ing-staging-scope')return{ingReviewEnvironment:()=> 'staging'};
 if(name==='@/lib/adle/route-activation-environment')return{resolveAdleRouteActivationEnvironment:()=> 'staging'};
 if(name==='next/cache')return{unstable_cache:fn=>fn,cacheTag(){},cacheLife(){},revalidateTag(){},revalidatePath(){throw Error('A JSON acknowledgement must not rebuild a page');}};
 if(name==='next/navigation')return{redirect(){throw Error('A JSON acknowledgement must not navigate');}};
 if(name==='@/lib/teaching-dictionary-manager/multi-sense-import-service')return{importReviewedMultiSenseAsActor:async(id,form)=>{serviceCalls++;assert.equal(id,actor);assert.equal(form.get('workbook_batch_size'),'1');return{words:1,progress:{offset:0,nextOffset:1,total:25}};}};
 if(name==='@/lib/teaching-dictionary-manager/suffix-publication-service')return{readSuffixPublication:async()=>null,commitSuffixPublication:async(client,scope,fingerprint)=>{serviceCalls++;assert.equal(scope.actor,actor);assert.equal(scope.environment,'staging');return{phase:'verifying',fingerprint,launchId:actor};},verifySuffixPublication:async()=>{serviceCalls++;return{phase:'completed'};}};
 return original.call(this,name,...args);
};
(async()=>{
 const routes=['workbook-upload','suffix-publish','prefix-publish','schwa-publish','compound-publish','base-word-publish'];
 for(const name of routes){const api=require('../app/api/admin/teaching-dictionary/'+name+'/route');assert.equal(api.maxDuration,300);authCalls=0;let response=await api.POST(new Request('https://fixture.test/api',{method:'POST',headers:{origin:'https://other.test'},body:'{}'}));assert.equal(response.status,403);assert.equal(authCalls,0,'Cross-origin requests must stop before authentication');
  for(const [status,expected]of [['unavailable',503],['unauthenticated',401],['forbidden',403]]){mode=status;const before=serviceCalls;response=await api.POST(new Request('https://fixture.test/api',{method:'POST',headers:{origin:'https://fixture.test','content-type':'application/json'},body:'{}'}));assert.equal(response.status,expected,name+': '+status);assert(response.headers.get('content-type').includes('application/json'));assert(response.headers.get('cache-control').includes('no-store'));assert((await response.json()).error);assert.equal(serviceCalls,before);}
 }
 mode='authorized';let body=new FormData();body.set('workbook_batch_size','1');body.set('workbook_skill','D4_MOR_SUFFIXES_ADJECTIVE_Y');const upload=require('../app/api/admin/teaching-dictionary/workbook-upload/route');let response=await upload.POST(new Request('https://fixture.test/api',{method:'POST',headers:{origin:'https://fixture.test'},body}));assert.equal(response.status,200);assert.deepEqual((await response.json()).progress,{offset:0,nextOffset:1,total:25});
 const suffix=require('../app/api/admin/teaching-dictionary/suffix-publish/route');for(const action of ['publish','verify']){response=await suffix.POST(new Request('https://fixture.test/api',{method:'POST',headers:{origin:'https://fixture.test','content-type':'application/json'},body:JSON.stringify({skill:'D4_MOR_SUFFIXES_ADJECTIVE_Y',fingerprint:'a'.repeat(64),action})}));assert.equal(response.status,200);assert.equal((await response.json()).progress.phase,action==='publish'?'verifying':'completed');}
 const {finishDictionaryPublication}=require('../lib/teaching-dictionary-manager/publication-action-response');body=new FormData();body.set('inline_publish','1');const result={href:'/admin/teaching-dictionary/lesson-updates?skill=fixture',published:3,error:'One word remains blocked'};assert.deepEqual(finishDictionaryPublication(body,result,['/expensive-page']),result);
 assert.equal(serviceCalls,3);assert.equal(dbCalls,2);
 console.log('PASS: six publishing/upload endpoints preserve JSON recovery on auth failure; cross-origin calls stop before work; saves acknowledge without page rebuilding; suffix commit and verification are separate.');
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
