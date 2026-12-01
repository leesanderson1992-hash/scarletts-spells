/** Isolated root-view and queue equivalence; no live connections. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, resolve } from 'node:path';
const require=createRequire(import.meta.url),modulePath=process.env.PGLITE_MODULE_PATH??process.env.PATH?.split(delimiter).map(p=>resolve(p,'../@electric-sql/pglite')).find(fs.existsSync);
if(!modulePath)throw Error('PGlite required');
const {PGlite}=require(modulePath),db=new PGlite(),checks=[];
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const originalView='create or replace view public.teaching_dictionary_root_skill_families as '+read('scripts/fixtures/root-review-queue/original-root-skill-families.sql');
const originalQueue=read('scripts/fixtures/root-review-queue/original-queue-function.sql');
const migration=read('supabase/migrations/20261201153000_root_review_queue_scoped_reads.sql');
const greek='D4_MOR_ROOTS_COMMON_GREEK_ROOTS',latin='D4_MOR_ROOTS_COMMON_LATIN_ROOTS';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
async function roots(){return(await db.query('select * from teaching_dictionary_root_skill_families order by family_key,revision')).rows;}
async function queue(env,skill,word=null){return(await db.query('select * from teaching_dictionary_lesson_review_queue($1,$2,$3)',[env,skill,word])).rows;}
const check=async(name,f)=>{await f();checks.push({name,passed:true});};
try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table teaching_dictionary_families_with_current_meaning(family_key text,revision int,base_lemma text,base_part_of_speech text,base_kind text,canonical_base_word_id uuid,canonical_base_sense_id text,review_status text,base_meaning text,canonical_family_key text,is_current_family boolean);
 create table canonical_teaching_dictionary_lexical_root_metadata(family_key text,revision int,root_text text,origin_language text,reviewed_at timestamptz);
 create table teaching_dictionary_reviewed_sense_sets(canonical_word_id uuid,sense_set jsonb);
 create table teaching_dictionary_current_sense_morphology(canonical_word_id uuid,sense_id text,morphology_parts jsonb);
 create table micro_skill_catalog(micro_skill_key text,is_active boolean,is_assignable boolean,display_name text);
 create table canonical_teaching_dictionary_words(id uuid,display_word text);
 create table teaching_dictionary_root_language_assignments(canonical_word_id uuid,sense_id text,micro_skill_key text,assignment_role text,source_reviewed_at timestamptz);
 create table teaching_dictionary_bulk_review_exclusions(environment_key text,micro_skill_key text,canonical_word_id uuid,reviewed_at timestamptz);
 create table teaching_dictionary_pair_latest_decisions(id uuid,environment_key text,micro_skill_key text,canonical_word_id uuid,action text);
 create table teaching_dictionary_pair_decision_events(id uuid,decided_at timestamptz);
 create table legacy_queue(environment_key text,word_id uuid,word text,sense_id text,micro_skill_key text);
 create function root_micro_skill_for_historical_language(p_language text) returns text language sql immutable as $$select case when p_language='Greek' then 'D4_MOR_ROOTS_COMMON_GREEK_ROOTS' when p_language='Latin' then 'D4_MOR_ROOTS_COMMON_LATIN_ROOTS' end$$;
 create function teaching_dictionary_lesson_review_queue_before_root_language(p_environment text,p_skill text,p_word uuid) returns table(word_id uuid,word text,sense_id text,micro_skill_key text) language plpgsql stable as $$begin
 if current_setting('test.legacy_tripwire',true)='on' then raise exception 'LEGACY_ARM_EXECUTED';end if;
 return query select q.word_id,q.word,q.sense_id,q.micro_skill_key from legacy_queue q where q.environment_key=p_environment and(p_skill is null or q.micro_skill_key=p_skill) and(p_word is null or q.word_id=p_word);end$$;`);
 for(const key of [greek,latin,'OTHER_SKILL','INACTIVE_SKILL'])await db.query('insert into micro_skill_catalog values($1,$2,true,$1)',[key,key!=='INACTIVE_SKILL']);
 for(const [n,language]of [[1,'Greek'],[2,'Latin']]){await db.query("insert into teaching_dictionary_families_with_current_meaning values($1,1,$1,'root','bound_root',$2,'root','approved','shape',$1,true)",['root-'+n,id(n)]);await db.query("insert into canonical_teaching_dictionary_lexical_root_metadata values($1,1,$1,$2,'2026-01-01')",['root-'+n,language]);await db.query("insert into teaching_dictionary_reviewed_sense_sets values($1,'{\"senses\":[{\"id\":\"root\",\"partOfSpeech\":\"root\"}]}')",[id(n)]);await db.query("insert into teaching_dictionary_current_sense_morphology values($1,'root','[{\"kind\":\"root\"}]')",[id(n)]);}
 for(const n of [100,101,102,103])await db.query('insert into canonical_teaching_dictionary_words values($1,$2)',[id(n),'word-'+n]);
 for(const [n,sense,key,role]of [[100,'first',greek,'family_member'],[100,'second',greek,'family_member'],[101,'first',greek,'family_member'],[102,null,latin,'family_member'],[103,'root',greek,'root_support']])await db.query("insert into teaching_dictionary_root_language_assignments values($1,$2,$3,$4,'2026-01-02')",[id(n),sense,key,role]);
 for(const [n,key]of [[100,greek],[101,'OTHER_SKILL'],[102,'INACTIVE_SKILL']])await db.query("insert into legacy_queue values('production',$1,$2,'legacy',$3)",[id(n),'legacy-'+n,key]);
 await db.exec(originalView);await db.exec(originalQueue);
 const scopeCases=[['production',greek,null],['production',latin,null],['staging',greek,null],['production','OTHER_SKILL',null],['production',null,id(100)],['production',null,null],['production',greek,id(100)],['production',greek,id(103)],['invalid',greek,null]];
 const originalRoots=await roots(),before=[];for(const args of scopeCases)before.push(await queue(...args));
 await db.exec("revoke all on teaching_dictionary_root_skill_families from public,anon,authenticated;grant select on teaching_dictionary_root_skill_families to service_role;revoke all on function teaching_dictionary_lesson_review_queue(text,text,uuid) from public,anon,authenticated;grant execute on function teaching_dictionary_lesson_review_queue(text,text,uuid) to service_role;");
 const attrs=async()=>({view:(await db.query("select oid,relowner,relacl::text,reloptions from pg_class where oid='teaching_dictionary_root_skill_families'::regclass")).rows,fn:(await db.query("select oid,proowner,prosecdef,provolatile,proconfig,proacl::text from pg_proc where oid='teaching_dictionary_lesson_review_queue(text,text,uuid)'::regprocedure")).rows});const beforeAttrs=await attrs();
 await db.exec(migration);
 await check('exact Greek and Latin root authority rows',async()=>assert.deepEqual(await roots(),originalRoots));
 for(let i=0;i<scopeCases.length;i++)await check('exact queue rows '+JSON.stringify(scopeCases[i]),async()=>assert.deepEqual(await queue(...scopeCases[i]),before[i]));
 await check('owner/ACL/invoker/stability/search path/jit-off retained',async()=>{assert.deepEqual(await attrs(),beforeAttrs);assert.ok((await attrs()).fn[0].proconfig.includes('jit=off'));});
 for(const key of [greek,latin])await check('explicit root skill skips legacy arm '+key,async()=>{await db.exec("set test.legacy_tripwire='on'");await queue('production',key);await db.exec("set test.legacy_tripwire='off'");});
 await check('null/broad and other-skill keep legacy behavior',async()=>{await db.exec("set test.legacy_tripwire='on'");await assert.rejects(queue('production',null,id(100)),/LEGACY_ARM_EXECUTED/);await assert.rejects(queue('production','OTHER_SKILL'),/LEGACY_ARM_EXECUTED/);await db.exec("set test.legacy_tripwire='off'");});
 const gateCases=[['root sense must remain root',"update teaching_dictionary_reviewed_sense_sets set sense_set='{\"senses\":[{\"id\":\"root\",\"partOfSpeech\":\"noun\"}]}' where canonical_word_id=$1"],['root analysis must remain current','delete from teaching_dictionary_current_sense_morphology where canonical_word_id=$1'],['one root part required',"update teaching_dictionary_current_sense_morphology set morphology_parts='[{\"kind\":\"base\"}]' where canonical_word_id=$1"]];
 for(const[name,sql]of gateCases){await db.exec('begin');await db.query(sql,[id(1)]);await db.exec(originalView);const baseline=await roots();await db.exec(migration);await check('same fail-closed root support gate: '+name,async()=>{assert.deepEqual(await roots(),baseline);assert.equal(baseline.some(r=>r.family_key==='root-1'),false);});await db.exec('rollback');}
 for(const kind of ['exclusion','deassign']){await db.exec('begin');if(kind==='exclusion')await db.query("insert into teaching_dictionary_bulk_review_exclusions values('production',$1,$2,'2026-01-03')",[greek,id(101)]);else{await db.query("insert into teaching_dictionary_pair_decision_events values($1,'2026-01-03')",[id(900)]);await db.query("insert into teaching_dictionary_pair_latest_decisions values($1,'production',$2,$3,'deassign')",[id(900),greek,id(101)]);}await db.exec(originalQueue);const baseline=await queue('production',greek);await db.exec(migration);await check('same reviewed '+kind+' and timestamp policy',async()=>{assert.deepEqual(await queue('production',greek),baseline);assert.equal(baseline.some(r=>r.word_id===id(101)),false);});await db.exec('rollback');}
 console.log(JSON.stringify({status:'passed',checks:checks.length,tests:checks,scope:'Isolated PGlite uses captured installed root view/queue and candidate migration; fixture providers stand in for unchanged reviewed-source views. Real read-only Production root/association/queue parity recorded separately.',productionWrites:0},null,2));
}finally{await db.close();}
