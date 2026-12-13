/* eslint-disable @typescript-eslint/no-explicit-any -- Private migration manifests preserve full database rows. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import pg from 'pg';
import { prepare,apply,verify,reverse,digest,rows,type Manifest,type Disposition,RETIREMENT_VERSION } from './helpers/suffix-retirement/migration.mts';
import { nativeInventory } from './helpers/suffix-retirement/native-inventory.mts';
const require=createRequire(import.meta.url),Module=require('node:module'),load=Module._load;
Module._load=function(n:string,...a:any[]){if(n==='next/cache')return{unstable_cache:(f:any)=>f,cacheTag(){},cacheLife(){}};return load.call(this,n,...a);};
const option=(k:string)=>process.argv.find(a=>a.startsWith(k+'='))?.slice(k.length+1);
const production=process.argv.includes('--production'),write=process.argv.includes('--apply'),reversal=process.argv.includes('--reverse');
assert(!write||!reversal,'Choose apply or reversal');
const environment=production?'production':'staging',sourceSha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const output=option('--output');assert(output&&/^outputs\/[a-zA-Z0-9_/-]+$/.test(output)&&!output.includes('..'),'Explicit private outputs directory required');fs.mkdirSync(output,{recursive:true});
const url=production?process.env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:process.env.SUPABASE_STAGING_DB_URL;
const ref=production?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk';assert(url&&new URL(url).username.includes(ref),'Matching explicit database required');
const actorId=production?process.env.PRODUCTION_ADMIN_USER_ID:process.env.STAGING_ADMIN_USER_ID;assert(actorId);
const manifestPath=option('--manifest');const mutating=write||reversal;
let manifest:Manifest|undefined=manifestPath?JSON.parse(fs.readFileSync(manifestPath,'utf8')):undefined;
if(mutating){assert(manifest,'Prepared manifest required');assert.equal(manifest.environment,environment);assert.equal(manifest.projectRef,ref);assert.equal(manifest.sourceSha,sourceSha,'Manifest must match exact source SHA');if(production){assert(manifest.productionApproved===true&&manifest.ownerApprovalReference?.trim(),'Production remains held: explicit task-specific approval required');assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'','Production source must be clean');assert.equal(option('--confirm-manifest'),digest(manifest),'Exact manifest confirmation required');}}
const db=new pg.Client({connectionString:url,connectionTimeoutMillis:10000,statement_timeout:30000,query_timeout:40000,keepAlive:true});
let queries=0,egressBytes=0;const original=db.query.bind(db);(db as any).query=async(...a:any[])=>{queries++;const r:any=await (original as any)(...a);egressBytes+=Buffer.byteLength(JSON.stringify(r.rows??[]));return r;};
await db.connect();const start=Date.now();try{
 await db.query(mutating?'begin isolation level serializable':'begin isolation level repeatable read read only');await db.query("set local lock_timeout='5s';set local idle_in_transaction_session_timeout='2min'");
 if(!manifest){const native=await nativeInventory(db);const mappings=await rows(db,'spelling_canonical_mappings','t.micro_skill_key=any($1::text[])',[['D4_MOR_SUFFIXES_LY','D4_MOR_SUFFIXES_OUS','D4_MOR_SUFFIXES_TION','D4_MOR_SUFFIXES_SION']]);
 const dispositions:Disposition[]=mappings.map(m=>{const targetSkill=m.correct_spelling_normalized==='information'?'D4_MOR_SUFFIXES_ATION':({D4_MOR_SUFFIXES_LY:'D4_MOR_SUFFIXES_LY_ALLY',D4_MOR_SUFFIXES_OUS:'D4_MOR_SUFFIXES_OUS_IOUS_EOUS',D4_MOR_SUFFIXES_TION:'D4_MOR_SUFFIXES_ION_NOUNS',D4_MOR_SUFFIXES_SION:'D4_MOR_SUFFIXES_ION_NOUNS'} as Record<string,string>)[m.micro_skill_key];const teachingAllowed=native.pairs.some((p:any)=>p.word===m.correct_spelling_normalized&&p.skill===targetSkill);assert(teachingAllowed||m.correct_spelling_normalized==='happily','Unexpected missing teaching assignment');return {mappingId:m.id,targetSkill,teachingAllowed,...(m.mapping_status==='active'&&m.resolver_visibility_status==='visible'&&!m.metadata?.automatic_detection_eligibility?{eligibility:'token_safe' as const}:{}),reason:'Retained reviewed correction; unique normalized nonword correction with visibility audit evidence. Assignment decisions separately govern teaching.'};});
 manifest=await prepare(db,{environment,sourceSha,actorId,dispositions,nativePairs:native.pairs,allocationRows:native.allocations});fs.writeFileSync(output+'/'+environment+'-manifest.json',JSON.stringify(manifest,null,2),{mode:0o600});fs.writeFileSync(output+'/'+environment+'-native-before.json',JSON.stringify(native.pairs,null,2),{mode:0o600});
 }
 let report:any={version:RETIREMENT_VERSION,environment,sourceSha,manifestFingerprint:digest(manifest),counts:manifest.counts,plannedChanges:manifest.mutations.length,productionWrites:0};
 if(write){const nativeBefore=await nativeInventory(db);report={...report,...await apply(db,manifest),...await verify(db,manifest)};const nativeAfter=await nativeInventory(db);assert.equal(digest(nativeAfter.pairs),digest(nativeBefore.pairs),'Native pools changed during identity retirement');await db.query('commit');report.productionWrites=production?report.changed:0;report.mode='applied';}
 else if(reversal){report={...report,...await reverse(db,manifest)};await db.query('commit');report.mode='reversed';}
 else{await db.query('rollback');report.mode='read_only_preparation';}
 report.metrics={queries,egressBytes,elapsedMs:Date.now()-start};fs.writeFileSync(output+'/'+environment+'-'+report.mode+'.json',JSON.stringify(report,null,2),{mode:0o600});console.log(JSON.stringify(report));
}catch(e){await db.query('rollback').catch(()=>{});throw e;}finally{await db.end();}
