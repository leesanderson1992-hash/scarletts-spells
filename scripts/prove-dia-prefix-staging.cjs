/* eslint-disable @typescript-eslint/no-require-imports -- guarded native server-action staging proof */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const root=process.cwd();const envPath=process.env.DIA_STAGING_ENV_FILE;assert(envPath,'Set DIA_STAGING_ENV_FILE');
const output=process.env.DIA_STAGING_OUTPUT??'.tmp/dia-staging';fs.mkdirSync(output,{recursive:true});
const commitFixture=process.argv.includes('--commit-disposable-fixture');let retain=false;
process.loadEnvFile(envPath);
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,'https://qkpjbajicacbrphthibk.supabase.co');
assert(new URL(process.env.SUPABASE_STAGING_DB_URL).username.includes('qkpjbajicacbrphthibk'));
Object.assign(process.env,{ADLE_ROUTE_ACTIVATION_ENVIRONMENT:'staging',ADLE_CANONICAL_LESSON_REVALIDATION:'enabled',ADLE_DYNAMIC_PREFIX_COMPILER_MODE:'shared_authoritative'});
const actor=process.env.STAGING_ADMIN_USER_ID;assert(actor);let db;const old=Module._load;
Module._load=function(name,...args){if(name==='@/lib/admin/access')return{requireAdminUser:async()=>({id:actor})};if(name==='@/lib/supabase/server')return{createClient:async()=>db.userClient};if(name==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>db};if(name==='next/cache')return{revalidatePath(){},revalidateTag(){},updateTag(){},cacheLife(){},cacheTag(){},unstable_cache:fn=>fn};if(name==='next/server')return{after(){}};if(name==='next/navigation')return{redirect(url){throw Object.assign(new Error(url),{fixtureRedirect:url})}};return old.call(this,name,...args)};
(async()=>{const {Client}=require('pg');const sql=new Client({connectionString:process.env.SUPABASE_STAGING_DB_URL,connectionTimeoutMillis:15000,statement_timeout:30000,ssl:{rejectUnauthorized:false}});await sql.connect();try{await sql.query('begin');db=require(root+'/scripts/helpers/completed-dictionary-staging/adapter.cjs').adapter(sql);
const rpc=db.rpc; db.rpc=(name,args)=>new Proxy(rpc(name,args),{get(t,k){if(k==='then')return(resolve,reject)=>t.then(r=>{if(r.error)console.log(JSON.stringify({phase:'rpc_error',name,error:r.error}));return resolve(r)},reject);return Reflect.get(t,k)}});
const baseline=await sql.query("select production_enabled from canonical_teaching_dictionary_prefix_profiles where micro_skill_key='D4_MOR_PREFIXES_DIA' and row_status='active'");assert.equal(baseline.rows.length,1);assert.equal(baseline.rows[0].production_enabled,false);
const Excel=require('exceljs'),b=new Excel.Workbook();await b.xlsx.readFile(process.env.DIA_STAGING_WORKBOOK);
const health=['diabetes','diabetic','dialysis','diarrhoea'],connections=require(root+'/app/dev/adle/dia/meaning-connections.json');
for(const [name,keep] of [['Words to review',health],['Supporting bases',['bet','lysis']]]){const s=b.getWorksheet(name),h=s.getRow(3).values;for(let n=s.rowCount;n>=4;n--){const word=s.getCell(n,h.indexOf('Word')).text;if(!keep.includes(word)){s.spliceRows(n,1);continue;}for(const [key,value]of Object.entries({'Canonical word id':'','Source sense reviewed at':'','Use in lesson':name==='Words to review'?'Yes':'No','Draft explanation: how the parts connect to the meaning':connections[word]??''})){const col=h.indexOf(key);if(col>0)s.getCell(n,col).value=value;}}}
const bytes=await b.xlsx.writeBuffer();fs.writeFileSync(path.join(output,'staging-fixture.xlsx'),bytes);
const {importReviewedMultiSenseCsv}=require(root+'/app/(authenticated)/admin/teaching-dictionary/multi-sense-actions');
// Start one approved existing record, while the other three are genuinely new.
const {readReviewWorkbook}=require(root+'/lib/teaching-dictionary-manager/review-workbook');
const {parseMultiSenseCsv,renderMultiSenseCsv}=require(root+'/lib/teaching-dictionary-manager/multi-sense-csv');
const parsed=await readReviewWorkbook(bytes,'D4_MOR_PREFIXES_DIA',{decisions:[],resolve:async()=>null});
const existing=parseMultiSenseCsv(parsed.csv).find(w=>w.displayWord==='diabetes');assert(existing);
existing.analyses.forEach(a=>{a.requestedSkillKeys=[];a.familyKey='';a.componentPartId='';a.relationshipKind=''});
const seed=new FormData();seed.set('multi_sense_csv',new File([renderMultiSenseCsv(existing)],'existing-diabetes.csv'));
const seeded=await importReviewedMultiSenseCsv({},seed);assert(!seeded.error,JSON.stringify(seeded));
const preserved=(await sql.query("select s.canonical_word_id,s.sense_set,s.reviewed_at from teaching_dictionary_reviewed_sense_sets s join canonical_teaching_dictionary_words w on w.id=s.canonical_word_id where w.normalised_word='diabetes'")).rows[0];assert(preserved);
const form=new FormData();form.set('workbook_skill','D4_MOR_PREFIXES_DIA');form.set('review_workbook',new File([bytes],'dia-health-staging-fixture.xlsx'));form.set('workbook_batch_size','1');form.set('workbook_batch_offset','0');
let result=await importReviewedMultiSenseCsv({},form);console.log(JSON.stringify({phase:'first_batch',result}));
fs.writeFileSync(path.join(output,'receipt.json'),JSON.stringify(result,null,2));
assert(!result.error,JSON.stringify(result));
const replay=await importReviewedMultiSenseCsv({},form);assert(!replay.error,JSON.stringify(replay));console.log(JSON.stringify({phase:'batch_replay',result:replay}));
for(let offset=1;offset<6;offset++) {
 form.set('workbook_batch_offset',String(offset));
 result=await importReviewedMultiSenseCsv({},form);console.log(JSON.stringify({phase:'batch',offset,result}));assert(!result.error,JSON.stringify(result));
}
const roots=(await sql.query("select id,normalised_word from canonical_teaching_dictionary_words where normalised_word=any($1)",[['bet','lysis']])).rows;
for(const r of roots){const set=(await sql.query('select sense_set from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[r.id])).rows[0];const saved=await require(root+'/app/(authenticated)/admin/teaching-dictionary/root-family-actions').approveRootFamily({wordId:r.id,senseId:set.sense_set.senses[0].id,origin:'Greek',pronunciationApplicability:'not_applicable',ipa:''});console.log({phase:'root_family',root:r.normalised_word,saved});assert(saved.ok,JSON.stringify(saved));}
const families=(await sql.query("select family_key,base_lemma from teaching_dictionary_families_with_current_meaning where is_current_family and review_status='approved' and base_lemma=any($1)",[['bet','lysis']])).rows;
const decisions=[{row:4,familyKey:families.find(f=>f.base_lemma==='bet').family_key},{row:5,familyKey:families.find(f=>f.base_lemma==='bet').family_key},{row:7,familyKey:families.find(f=>f.base_lemma==='lysis').family_key}];
form.set('family_decisions',JSON.stringify(decisions));form.delete('workbook_batch_size');form.delete('workbook_batch_offset');
result=await importReviewedMultiSenseCsv({},form);console.log(JSON.stringify({phase:'resume_families',result}));assert(!result.error&&!result.issues?.length,JSON.stringify(result));
const queue=await require(root+'/lib/teaching-dictionary-manager/prefix-bulk-review').loadPendingPrefixWorkbookQueue(db,'D4_MOR_PREFIXES_DIA');console.log(JSON.stringify({phase:'queue',rows:queue}));assert.equal(queue.length,4);assert(queue.every(r=>!r.blockers.length),JSON.stringify(queue.map(r=>r.blockers)));
const checks=(await require(root+'/lib/teaching-dictionary-manager/lesson-preflight').loadLessonReadiness({routeId:'dynamic_prefix_word_lab',microSkillKey:'D4_MOR_PREFIXES_DIA'}))[0]; console.log(JSON.stringify({phase:'preflight',status:checks.status,blockers:checks.blockers,compilerReady:checks.compilerReady,words:checks.words.map(w=>({word:w.word,ready:w.ready,blockers:w.blockers}))}));
const pub=new FormData();pub.set('skill','D4_MOR_PREFIXES_DIA');for(const row of queue){pub.append('word_id',row.wordId);pub.append('draft_id',row.id);}
const scope={environment:'staging',actor,skill:'D4_MOR_PREFIXES_DIA'},jobs=require(root+'/lib/teaching-dictionary-manager/prefix-publish-jobs');
let job=await jobs.startPrefixPublishJob(db,scope,require('node:crypto').randomUUID(),queue.map(r=>r.wordId),queue.map(r=>r.id));
for(let step=0;step<20 && !['completed','blocked'].includes(job.phase);step++){job=await jobs.processPrefixPublishJob(db,scope,job.id);console.log(JSON.stringify({phase:'publication',step,job}));assert(!job.error,job.error);}
assert.equal(job.phase,'completed',JSON.stringify(job));
const runtime=await require(root+'/lib/adle/morphology/dynamic-prefix-profile-loader').loadDynamicPrefixProfiles(db,'00000000-0000-4000-8000-000000000001',{microSkillKeys:['D4_MOR_PREFIXES_DIA'],allowStagingProfiles:true});console.log(JSON.stringify({phase:'runtime',profiles:runtime.profiles.map(p=>({key:p.microSkillKey,words:[...p.wordsByCanonicalId.values()].map(w=>({word:w.displayWord,parts:w.parts,connection:w.partsMeaning}))}))}));assert.equal(runtime.profiles[0]?.wordsByCanonicalId.size,4);
assert.equal((await sql.query("select production_enabled from canonical_teaching_dictionary_prefix_profiles where micro_skill_key='D4_MOR_PREFIXES_DIA' and row_status='active'")).rows[0].production_enabled,false);
const after=(await sql.query('select canonical_word_id,sense_set,reviewed_at from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[preserved.canonical_word_id])).rows[0];assert.deepEqual(after,preserved,'Unchanged approved definition/pronunciation and review timestamp must survive');
const finish=await require(root+'/scripts/helpers/completed-dictionary-staging/finish.cjs').finish({db,sql,actor,skill:'D4_MOR_PREFIXES_DIA',wordIds:queue.map(r=>r.wordId),targetLimit:4,includeAssignmentIdentity:true,...(commitFixture?{afterAssignmentPersisted:async({child,date,assignment,payload})=>{fs.writeFileSync(path.join(output,'browser-fixture.json'),JSON.stringify({child,date,assignment,payload},null,2),{mode:0o600});throw Object.assign(new Error('Disposable browser fixture ready'),{fixtureReady:true})}}:{})});console.log(JSON.stringify({phase:'finish',finish}));fs.writeFileSync(path.join(output,'finish-cli.json'),JSON.stringify(finish,null,2));


}catch(e){if(commitFixture&&e.fixtureReady){await sql.query('commit');retain=true;console.log(JSON.stringify({phase:'browser_fixture',retained:true,profileEnabled:false}));}else throw e;}finally{if(!retain)await sql.query('rollback');await sql.end();}})().catch(e=>{console.error(e.stack);process.exitCode=1});
