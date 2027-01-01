const a=require('assert/strict'),M=require('module'),prior=M._load;M._load=function(n,...args){if(n==='server-only')return{};if(n==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>null};return prior.call(this,n,...args)};require('tsx/cjs');
const {approvedWorkbookFamily,WorkbookFamilyReviewError}=require('../lib/teaching-dictionary-manager/workbook-family-resolution');
function mock(mode='newer',known='calling_out'){
 const rows={old:{family_key:'old',canonical_family_key:'tears',review_status:'approved',base_kind:'free_base',base_lemma:'cry',base_meaning:'Earlier broad family'},tears:{family_key:'tears',canonical_family_key:'tears',review_status:'approved',base_kind:'free_base',base_lemma:'cry',base_meaning:'Tears'},calling_out:{family_key:'calling_out',canonical_family_key:'calling_out',review_status:'approved',base_kind:'free_base',base_lemma:'cry',base_meaning:'Calling out'}};
 return{from(table){let key;const c={select(){return c},eq(_,v){key=v;return c},order(){return c},limit(){return c},in(){return c},maybeSingle(){return Promise.resolve({data:rows[key]??null,error:null})},then(resolve){return Promise.resolve({data:[],error:null}).then(resolve)}};return c},async rpc(name,args){
  if(name==='resolve_family_disposition_v2')return mode==='stale'?{error:{message:'FAMILY_DISPOSITION_REVIEW_CHANGED'},data:null}:mode==='legacy'?{data:{handled:false},error:null}:{data:args.p_sense?{handled:true,target:'calling_out',version:2}:{handled:true,target:null,needsMeaningReview:true,version:2},error:null};
  if(name==='resolve_reviewed_retired_family_target_v1')return{data:null,error:null};
  if(name==='teaching_dictionary_reviewed_family_relationships_v1')return{data:[{sense_id:'noun-call',component_part_id:'base',canonical_family_key:known}],error:null};
  throw Error('Unexpected authority read '+name);
 }};
}
(async()=>{const context={wordId:'cry',senseId:'noun-call',componentPartId:'base',definition:'A loud call or shout.'};
 a.equal((await approvedWorkbookFamily(mock(),'old',false,context)).key,'calling_out','A newer exact meaning must take precedence over the older broad tears alias');
 a.equal(await approvedWorkbookFamily(mock(),'old',false),null,'An ambiguous old key must require a meaning choice');
 await a.rejects(()=>approvedWorkbookFamily(mock('stale'),'old',false,context),e=>e instanceof WorkbookFamilyReviewError&&e.reviewHref.endsWith('family=old'),'A stale exact review must not fall back to the broad alias');
 a.equal((await approvedWorkbookFamily(mock('legacy','tears'),'old',false,context)).key,'tears','An alias without a newer exact-context review retains its established behaviour');
 console.log({passed:true,newerExactContextWins:true,ambiguityRequiresChoice:true,staleReviewFailsClosed:true,olderAliasCompatibilityPreserved:true});
})().catch(e=>{console.error(e.stack?.slice(0,2000));process.exitCode=1});
