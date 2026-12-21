import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, resolve } from 'node:path';
const require=createRequire(import.meta.url),root=process.env.PATH?.split(delimiter).map(path=>resolve(path,'../@electric-sql/pglite')).find(existsSync);
if(!root)throw Error('Run with npx --package=@electric-sql/pglite@0.5.8');
const {PGlite}=require(root),db=new PGlite();
try {
 await db.exec(`create table micro_skill_clusters(id uuid primary key default gen_random_uuid(),mastery_domain_key text,skill_family_key text,skill_cluster_key text unique,display_name text,is_active boolean,is_assignable boolean,metadata jsonb);
 create table micro_skill_catalog(id uuid primary key default gen_random_uuid(),mastery_domain_key text,skill_family_key text,skill_cluster_key text,micro_skill_key text unique,display_name text,is_active boolean,is_assignable boolean,practice_route text,allowed_template_keys text[],metadata jsonb,updated_at timestamptz default now());
 create table retained_evidence(id uuid primary key default gen_random_uuid(),micro_skill_key text,kind text,allocation integer);
 insert into micro_skill_catalog(mastery_domain_key,skill_family_key,skill_cluster_key,micro_skill_key,display_name,is_active,is_assignable,metadata)
 select 'D4','D4_INF','D4_INF_PAST_TENSE_ED',key,'Existing reviewed label',true,false,'{"existing_approval":"keep"}'::jsonb from unnest(array['D4_INF_PAST_TENSE_ED_T_SOUND','D4_INF_PAST_TENSE_ED_D_SOUND','D4_INF_PAST_TENSE_ED_ID_SOUND','D4_INF_PAST_TENSE_ED_SOUND_VARIANTS']) key;
 insert into retained_evidence(micro_skill_key,kind,allocation) select micro_skill_key,'resolver',7 from micro_skill_catalog;
 insert into retained_evidence(micro_skill_key,kind,allocation) select micro_skill_key,'proficiency',11 from micro_skill_catalog;`);
 const before=(await db.query('select * from retained_evidence order by id')).rows;
 const ids=(await db.query('select id,micro_skill_key from micro_skill_catalog order by id')).rows;
 const migration=readFileSync('supabase/migrations/20261221130258_ed_ending_sounds_cluster.sql','utf8');
 await db.exec(migration);
 assert.deepEqual((await db.query('select * from retained_evidence order by id')).rows,before);
 assert.deepEqual((await db.query('select id,micro_skill_key from micro_skill_catalog order by id')).rows,ids);
 const changed=(await db.query('select * from micro_skill_catalog order by id')).rows;
 assert.equal(changed.filter(r=>r.skill_cluster_key==='D4_INF_ED_ENDING_SOUNDS').length,3);
 assert(changed.filter(r=>r.skill_cluster_key==='D4_INF_ED_ENDING_SOUNDS').every(r=>!r.is_assignable && r.metadata.existing_approval==='keep'));
 assert(changed.find(r=>r.micro_skill_key.endsWith('SOUND_VARIANTS')).is_active===false);
 await db.exec(migration);
 assert.deepEqual((await db.query('select * from micro_skill_catalog order by id')).rows,changed,'Repeat produces no updates');
 await db.exec("begin; update micro_skill_catalog set skill_cluster_key='D4_INF_PAST_TENSE_ED'; rollback;");
 assert.deepEqual((await db.query('select * from micro_skill_catalog order by id')).rows,changed);
 console.log('PASS -ed cluster taxonomy: stable keys/IDs, existing flags/approvals and resolver/scoring evidence preserved; idempotent repeat.');
} finally { await db.close(); }
