/** Offline SQL parity with approved dictionary-only fixtures; no network/database access. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { delimiter, resolve } from 'node:path';
import { buildGreekRootReleasePackage } from '../lib/adle/morphology/greek-root-release.ts';
const require=createRequire(import.meta.url);
const modulePath=process.env.PGLITE_MODULE_PATH??process.env.PATH?.split(delimiter).map(p=>resolve(p,'../@electric-sql/pglite')).find(fs.existsSync);
if(!modulePath)throw Error('Run with @electric-sql/pglite@0.5.8 on PATH or PGLITE_MODULE_PATH.');
const {PGlite}=require(modulePath),db=new PGlite(),checks=[];
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const poolSql=read('supabase/migrations/20261130002000_greek_reviewed_root_pool.sql');
const original=poolSql.slice(poolSql.indexOf('create or replace function public.adle_greek_dictionary_v1'),poolSql.indexOf('create or replace function public.adle_greek_teaching_v1'));
const migration=read('supabase/migrations/20261201150000_greek_dictionary_scoped_reads.sql');
const fixture=name=>JSON.parse(read('scripts/fixtures/greek-dictionary-scoped-reads/'+name+'.json'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const check=(name,fn)=>Promise.resolve().then(fn).then(()=>checks.push({name,passed:true}));
async function closure(roster){return(await db.query('select adle_greek_dictionary_v1($1::jsonb) value',[JSON.stringify(roster)])).rows[0].value;}
async function load(f){
 await db.exec('truncate teaching_dictionary_families_with_current_meaning,teaching_dictionary_root_skill_families,teaching_dictionary_current_sense_family_memberships,canonical_teaching_dictionary_words,teaching_dictionary_reviewed_sense_sets,teaching_dictionary_current_sense_morphology;');
 for(const x of f.closure.families){await db.query('insert into teaching_dictionary_families_with_current_meaning values($1,$2,$3,$4,$5,$6,$7,$8,true)',[x.familyKey,x.revision,x.baseKind,x.rootWordId,x.rootSenseId,x.root,x.meaning,x.reviewStatus]);await db.query('insert into teaching_dictionary_root_skill_families values($1,$2,$3,$4)',[x.familyKey,x.revision,x.origin,x.microSkillKey]);}
 for(const w of f.closure.words){await db.query('insert into canonical_teaching_dictionary_words values($1,$2,$3,$4,$5)',[w.canonicalWordId,w.spelling,w.dialect,w.rowStatus,w.reviewStatus]);const ss={senses:[{id:w.senseId,definition:w.definition,partOfSpeech:w.partOfSpeech,pronunciationId:w.pronunciationId,dictationSentence:w.sentence,dictationTargetTokenIndex:w.targetTokenIndex}],pronunciations:[{id:w.pronunciationId,ipa:w.ipa,spokenSyllableCount:w.spokenSyllableCount,stressPattern:w.stressPattern}]};await db.query('insert into teaching_dictionary_reviewed_sense_sets values($1,$2::jsonb,$3)',[w.canonicalWordId,JSON.stringify(ss),w.reviewedAt]);await db.query('insert into teaching_dictionary_current_sense_morphology values($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb)',[w.morphologyId,w.canonicalWordId,w.senseId,w.wordSum,JSON.stringify(w.parts),JSON.stringify(w.joins),JSON.stringify(w.transformations)]);for(const m of w.memberships)await db.query('insert into teaching_dictionary_current_sense_family_memberships values($1,$2,$3,$4,$5,$6)',[w.canonicalWordId,w.senseId,w.morphologyId,m.familyKey,m.familyRevision,m.componentPartId]);}
}
try{
 await db.exec(`create schema extensions;create role anon;create role authenticated;create role service_role;
 create function extensions.digest(bytea,text) returns bytea language sql immutable strict as $$select sha256($1)$$;
 create table teaching_dictionary_families_with_current_meaning(family_key text,revision integer,base_kind text,canonical_base_word_id uuid,canonical_base_sense_id text,base_lemma text,base_meaning text,review_status text,is_current_family boolean);
 create table teaching_dictionary_root_skill_families(family_key text,revision integer,origin_language text,micro_skill_key text);
 create table teaching_dictionary_current_sense_family_memberships(canonical_word_id uuid,sense_id text,sense_morphology_id uuid,family_key text,current_family_revision integer,component_part_id text);
 create table canonical_teaching_dictionary_words(id uuid,display_word text,dialect_code text,row_status text,review_status text);
 create table teaching_dictionary_reviewed_sense_sets(canonical_word_id uuid,sense_set jsonb,reviewed_at timestamptz);
 create table teaching_dictionary_current_sense_morphology(id uuid,canonical_word_id uuid,sense_id text,word_sum text,morphology_parts jsonb,morphology_joins jsonb,morphology_transformations jsonb);`);
 const hashes=read('supabase/migrations/20261021212000_adle_weak_vowel_assignment.sql');await db.exec(hashes.slice(hashes.indexOf('create function public.adle_weak_vowel_canonical_json_text_v1'),hashes.indexOf('create function public.adle_weak_vowel_snapshot_valid_v3')));
 await db.exec(read('supabase/migrations/20261130000100_greek_native_validation.sql'));
 await db.exec(poolSql.slice(0,poolSql.indexOf('create or replace function public.adle_greek_dictionary_v1'))+'\ncommit;');
 await db.exec(read('supabase/migrations/20261130000400_greek_teaching_seed.sql'));
 await db.exec(poolSql.slice(poolSql.indexOf('create or replace function public.adle_greek_teaching_v1'),poolSql.indexOf('create function public.adle_greek_selected_facts_in_pool_v2')));
 const packages={};
 for(const name of ['pilot-five','reviewed-32','reviewed-36']){
  const f=fixture(name);await load(f);await db.exec(original);const before=await closure(f.closure.roster);
  await check(name+' original source projection matches frozen closure',()=>assert.deepEqual(before,f.closure));
  const beforePackage=(await db.query('select adle_greek_release_package_v1($1,$2::jsonb,$3::jsonb) value',[f.releaseKey,JSON.stringify(f.approvalRefs),JSON.stringify(before)])).rows[0].value;
  await db.exec(migration);const after=await closure(f.closure.roster);
  await check(name+' optimized closure/fingerprints/ordered memberships unchanged',()=>{assert.deepEqual(after,before);assert.equal(JSON.stringify(after),JSON.stringify(before));});
  const sql=(await db.query('select adle_greek_release_package_v1($1,$2::jsonb,$3::jsonb) value',[f.releaseKey,JSON.stringify(f.approvalRefs),JSON.stringify(after)])).rows[0].value;
  const ts=buildGreekRootReleasePackage({releaseKey:f.releaseKey,approvalRefs:f.approvalRefs,closure:f.closure});
  await check(name+' SQL/TS package equality and exact approved semantic hash',()=>{assert.deepEqual(sql,ts);assert.equal(JSON.stringify(sql),JSON.stringify(beforePackage));assert.equal(sql.packageSha256,f.packageSemanticSha256);});
  await check(name+' exact historical package file bytes',()=>assert.equal(sha(JSON.stringify(ts,null,2)+'\n'),f.packageFileSha256));packages[name]=f.packageSemanticSha256;
 }
 const f=fixture('reviewed-36');await load(f);const base=f.closure.roster,first=base[0],word=f.closure.words.find(w=>w.canonicalWordId===first.canonicalWordId);
 // Membership facts outside the focused roster must remain present; overlapping
 // focus components must not duplicate the complete membership projection.
 const other={familyKey:'independent_component_family',familyRevision:7,senseId:word.senseId,morphologyId:word.morphologyId,componentPartId:'independent-part',reviewStatus:'approved'};
 await db.query('insert into teaching_dictionary_current_sense_family_memberships values($1,$2,$3,$4,$5,$6)',[word.canonicalWordId,word.senseId,word.morphologyId,other.familyKey,other.familyRevision,other.componentPartId]);
 await db.exec(original);const extendedBefore=await closure(base);await db.exec(migration);const extendedAfter=await closure(base);
 await check('retain independent non-focus memberships and overlapping geothermal/thermodynamics without duplication',()=>{assert.deepEqual(extendedAfter,extendedBefore);assert.ok(extendedAfter.words.find(w=>w.canonicalWordId===word.canonicalWordId).memberships.some(m=>m.familyKey===other.familyKey));});
 const negatives=[['changed reviewed source definition',`update teaching_dictionary_reviewed_sense_sets set sense_set=jsonb_set(sense_set,'{senses,0,definition}','"Changed source definition"'::jsonb) where canonical_word_id=$1`,[first.canonicalWordId]],['removed membership',"delete from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key=$2 and component_part_id=$3",[first.canonicalWordId,first.familyKey,first.componentPartId]],['stale membership revision','update teaching_dictionary_current_sense_family_memberships set current_family_revision=999 where canonical_word_id=$1',[first.canonicalWordId]],['unapproved word',"update canonical_teaching_dictionary_words set review_status='draft' where id=$1",[first.canonicalWordId]],['root authority micro-skill drift',"update teaching_dictionary_root_skill_families set micro_skill_key='unapproved' where family_key=$1",[first.familyKey]],['stale morphology identity',"update teaching_dictionary_current_sense_morphology set id='00000000-0000-4000-8000-000000000099' where canonical_word_id=$1",[first.canonicalWordId]]];
 for(const[name,sql,args]of negatives){await load(f);await db.exec(original);await db.query(sql,args);const before=await closure(base);await db.exec(migration);const after=await closure(base);await check('same fail-closed current-source behavior: '+name,()=>{assert.deepEqual(after,before);assert.notDeepEqual(after,f.closure);});}
 await load(f);const foreign=structuredClone(base);foreign[0].familyKey='foreign_family_not_approved';await db.exec(original);const foreignBefore=await closure(foreign);await db.exec(migration);const foreignAfter=await closure(foreign);
 await check('foreign focus family is never admitted',()=>{assert.deepEqual(foreignAfter,foreignBefore);assert.ok(!foreignAfter.words.some(w=>w.canonicalWordId===first.canonicalWordId));});
 await db.exec(original);await db.exec('revoke all on function adle_greek_dictionary_v1(jsonb) from public,anon,authenticated;grant execute on function adle_greek_dictionary_v1(jsonb) to service_role;');
 const attributes=()=>db.query("select prosecdef,provolatile,proconfig,proacl::text from pg_proc where oid='public.adle_greek_dictionary_v1(jsonb)'::regprocedure");const priorAttributes=(await attributes()).rows;await db.exec(migration);
 await check('signature/security-definer/stability/search-path/grants unchanged',async()=>{assert.deepEqual((await attributes()).rows,priorAttributes);for(const role of ['anon','authenticated','service_role'])assert.equal((await db.query('select has_function_privilege($1,$2,\'execute\') ok',[role,'public.adle_greek_dictionary_v1(jsonb)'])).rows[0].ok,role==='service_role');});
 await check('invalid roster input remains rejected',async()=>{await assert.rejects(db.query("select adle_greek_dictionary_v1('{}'::jsonb)"),/GREEK_ROSTER_INVALID/);});
 console.log(JSON.stringify({status:'passed',checks:checks.length,packages,tests:checks,scope:'Isolated PGlite executes original and optimized dictionary functions plus actual SQL/TS package factories. Approved dictionary fixtures only; no live writes. Real read-only Production SELECT timings and exact parity captured separately.'},null,2));
}finally{await db.close();}
