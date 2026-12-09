/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the real saved-family action with deterministic durable ports. */
const assert=require('node:assert/strict'),Module=require('node:module'),{randomUUID}=require('node:crypto');
const row={id:randomUUID(),environment_key:'staging',canonical_word_id:randomUUID(),micro_skill_key:'D4_MOR_SUFFIXES_NESS',base_form:'sweet',base_kind:'free_base',updated_at:'2026-12-09T00:00:00Z',family_resolved:false,lease_until:null};let writes=0,scheduled=0,unavailable=false;
const db={from(table){assert.equal(table,'teaching_dictionary_family_dependencies');let patch;const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},single(){return q},update(value){patch=value;return q},then(resolve,reject){if(patch){assert.equal(filters.updated_at,row.updated_at);Object.assign(row,patch);writes++;return Promise.resolve({data:[{id:row.id}],error:null}).then(resolve,reject)}return Promise.resolve({data:{...row},error:null}).then(resolve,reject)}};return q}};
const original=Module._load;Module._load=function(n,...a){
 if(n==='@/lib/admin/access')return{requireAdminUser:async()=>{if(unavailable)throw new(require('../lib/supabase/auth-check').AuthCheckUnavailableError)();return{id:randomUUID()}}};
 if(n==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>db};
 if(n==='@/lib/adle/route-activation-environment')return{resolveAdleRouteActivationEnvironment:()=> 'staging'};
 if(n==='@/lib/teaching-dictionary-manager/workbook-family-resolution')return{approvedWorkbookFamily:async()=>({key:'sweet-family',base:'sweet',kind:'free_base'})};
 if(n==='@/lib/teaching-dictionary-manager/family-dependency-scheduling')return{scheduleFamilyDependencyRecheck(base,word){assert.equal(base,undefined);assert.equal(word,row.canonical_word_id);scheduled++}};
 if(n==='@/lib/teaching-dictionary-manager/family-dependencies')return{recheckWaitingFamilyWords(){assert.fail('Family save must acknowledge before recheck')},familyMeaningKey:s=>s};
 if(n==='next/navigation')return{redirect(){assert.fail('Unexpected redirect')}};
 if(n==='next/server')return{after(){assert.fail('Use the durable scheduler port')}};
 if(n==='next/cache')return{unstable_cache:f=>f,revalidateTag(t,profile){assert.equal(profile,'max')},updateTag(){assert.fail('No page rebuild inside save')},revalidatePath(){assert.fail('No page rebuild inside save')}};
 return original.call(this,n,...a);
};
(async()=>{try{const save=require('../app/(authenticated)/admin/teaching-dictionary/lesson-updates/family-dependency-actions').assignSavedReviewFamily;const input={id:row.id,expectedUpdatedAt:row.updated_at,familyKey:'sweet-family'};assert((await save(input)).ok);assert.equal(row.confirmed_family_key,'sweet-family');assert.equal(row.status,'waiting');assert.equal(writes,1);assert.equal(scheduled,1);assert(!(await save(input)).ok,'Stale retry cannot overwrite saved choice');unavailable=true;const result=await save(input);assert(!result.ok&&/sign-in check.*review is retained/.test(result.error));assert.equal(writes,1);console.log('PASS: durable family choice acknowledged before deferred checks, no page rebuild, stale retry safe, sign-in timeout retains review.');}finally{Module._load=original}})().catch(e=>{console.error(e.stack);process.exitCode=1});
