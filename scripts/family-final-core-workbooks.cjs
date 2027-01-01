const fs=require('fs'),a=require('assert/strict'),M=require('module'),{Client}=require('pg'),{Workbook}=require('exceljs');
const environment=process.argv[2],D='outputs/adle-family-alignment/final-fifteen-20270101/';a(['staging','production'].includes(environment));const label=process.env.FAMILY_FINAL_BATCH||'core';a(['core','your'].includes(label));
const applied=JSON.parse(fs.readFileSync(D+environment+'-'+label+'-apply.json')),common=require('./helpers/family-batch-release/common.cjs'),env=environment==='production'?common.env:require('util').parseEnv(fs.readFileSync('.env.staging.local','utf8'));
const pg=new Client({connectionString:environment==='production'?env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED:env.SUPABASE_STAGING_DB_URL,connectionTimeoutMillis:20000,statement_timeout:60000,query_timeout:90000}),q=async(s,p)=>(await pg.query(s,p)).rows,db=require('./helpers/completed-dictionary-staging/adapter.cjs').adapter(pg),load=M._load;
M._load=function(n,...args){if(n==='server-only')return{};if(n==='@/lib/supabase/service-role')return{createServiceRoleClient:()=>db};return load.call(this,n,...args)};require('tsx/cjs');
(async()=>{await pg.connect();try{await q('begin isolation level repeatable read read only');await q('set local jit=off');
 const {approvedWorkbookFamily,createWorkbookFamily}=require('../lib/teaching-dictionary-manager/workbook-family-resolution'),{buildReviewWorkbook,readReviewWorkbook}=require('../lib/teaching-dictionary-manager/review-workbook'),{loadWordGrammaticalLinks}=require('../lib/teaching-dictionary-manager/grammatical-links'),{loadWordBaseFamilies}=require('../lib/teaching-dictionary-manager/base-family-summary'),{loadManagedFamilyDetail}=require('../lib/teaching-dictionary-manager/family-management');
 const bundles=[],families=new Map(),selected=new Map(),checks=[],retries=[];
 for(const r of applied.results){const set=(await q('select *,reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1',[r.wordId]))[0],morph=await q('select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1',[r.wordId]);
  for(const t of r.targets){const s=set.sense_set.senses.find(s=>s.id===t.senseId),context={wordId:r.wordId,senseId:t.senseId,componentPartId:t.componentPartId,definition:s.definition};a.equal((await approvedWorkbookFamily(db,r.sourceKey,false,context))?.key,t.targetFamilyKey);}
  if(r.kind==='grammatical_past'){
    const native=(await loadWordGrammaticalLinks(db,r.wordId)).find(l=>l.review_family_key===r.sourceKey);a(native?.current&&native.relation_kind==='reviewed_past_form'&&native.base_lemma===r.base);
    a(!(await loadWordBaseFamilies(db,r.wordId)).some(f=>f.name===r.sourceKey),'Retired past word reappeared as a free base');
    const detail=await loadManagedFamilyDetail(db,environment,r.retainedKey);a(detail.nativeForms.some(f=>f.wordId===r.wordId&&f.current));
    a.equal((await q('select count(*)::int n from teaching_dictionary_irregular_past_choices where relationship_id=$1',[r.targets[0].verbFormId]))[0].n,0);
    a.equal((await approvedWorkbookFamily(db,r.sourceKey,false))?.key,r.retainedKey);
    checks.push({word:r.word,olderKeyResolves:true,nativeFormVisible:true,noSpellingClue:true,noLessonChoice:true});continue;
  }
  if(r.kind==='distinct_meanings')a.equal(await approvedWorkbookFamily(db,r.sourceKey,false),null,'Mixed older key chose an arbitrary meaning');
  const ids=r.targets.map(t=>t.senseId),subset={senses:set.sense_set.senses.filter(s=>ids.includes(s.id)),pronunciations:set.sense_set.pronunciations};
  bundles.push({wordId:r.wordId,displayWord:r.word,sourceSenseReviewedAt:set.token,senseSet:subset,analyses:morph.filter(m=>ids.includes(m.sense_id)).map(m=>{const t=r.targets.find(t=>t.senseId===m.sense_id);return{senseId:m.sense_id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum,requestedSkillKeys:[],familyKey:t.targetFamilyKey,componentPartId:t.componentPartId,relationshipKind:'free_base'};})});
  families.set(r.word,[...new Set(r.targets.map(t=>t.targetFamilyKey))]);selected.set(r.wordId,[ids[0]]);
  retries.push(...r.targets.map(t=>({word:r.word,senseId:t.senseId,key:t.targetFamilyKey})));
  checks.push({word:r.word,olderKeyResolvesWithMeaning:true,separateMeaningsRetained:true,wholeWordMeaningRows:ids.length});
 }
 const variants=[];if(bundles.length){const skill='D4_MOR_BASE_WORDS_IDENTIFY_BASE',bytes=await buildReviewWorkbook({skill,title:'Reviewed final family meanings',bundles,notes:new Map(),families,selectedSenseIds:selected});
  for(const variant of ['current','older-keys']){const book=new Workbook();await book.xlsx.load(bytes);const sheet=book.getWorksheet('Words to review'),headers=sheet.getRow(3).values;
   if(variant==='older-keys')sheet.eachRow((row,n)=>{if(n<=3)return;const r=applied.results.find(r=>r.word===row.getCell(headers.indexOf('Word')).text.toLowerCase());if(!r)return;for(let col=1;col<headers.length;col++)if((headers[col]==='Word family'||/^Part \d+ family key$/.test(String(headers[col])))&&row.getCell(col).text)row.getCell(col).value=r.sourceKey;});
   const file=Buffer.from(await book.xlsx.writeBuffer()),parsed=await readReviewWorkbook(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),skill,{decisions:[],resolve:async(_,decision,context)=>approvedWorkbookFamily(db,decision.familyKey,false,context)});a.equal(parsed.pendingFamilies.length,0,JSON.stringify(parsed.pendingFamilies));a.equal(parsed.reviewSummary.selectedWords,bundles.length);fs.writeFileSync(D+environment+'-'+label+'-'+variant+'.xlsx',file);variants.push({variant,selectedWords:bundles.length,noPendingFamilies:true});
  }
 }
 const scopeIds=applied.results.map(r=>r.wordId),counts=async()=>({families:(await q('select count(*)::int n from canonical_teaching_dictionary_lexical_base_families where canonical_base_word_id=any($1)',[scopeIds]))[0].n,events:(await q('select count(*)::int n from teaching_dictionary_sense_family_membership_events where canonical_word_id=any($1)',[scopeIds]))[0].n}),before=await counts();await q('rollback');
 for(const retry of retries){await q('begin');await q('set local jit=off');try{a.equal((await createWorkbookFamily(db,environment==='production'?common.actor:env.STAGING_ADMIN_USER_ID,retry.word,retry.senseId,null)).key,retry.key);a.deepEqual(await counts(),before);}finally{await q('rollback');}}
 const result={passed:true,environment,words:applied.selected,checks,variants,authoringRetryCreatesNoDuplicate:true,noCommittedAssignments:true};fs.writeFileSync(D+environment+'-'+label+'-workbooks.json',JSON.stringify(result,null,2));console.log(result);
 }finally{await q('rollback').catch(()=>{});await pg.end();}})().catch(e=>{console.error(e.stack?.slice(0,3500));process.exitCode=1});
