/** Disposable staging regression: a restored head can get a new successor, while stale writers remain blocked. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
const connection=process.env.SUPABASE_STAGING_DB_URL;
assert(connection?.includes('qkpjbajicacbrphthibk'),'Staging database required');
const actor=process.env.STAGING_ADMIN_USER_ID;assert(actor);
const sql=new pg.Client({connectionString:connection});await sql.connect();
try{
 await sql.query('begin');
 await sql.query(fs.readFileSync('supabase/migrations/20261204180000_activation_republish_after_rollback.sql','utf8').replace(/^begin;|commit;\s*$/g,''));
 const head=(await sql.query("select r.* from adle_route_activation_heads h join adle_route_activation_revisions r on r.id=h.current_revision_id where h.environment_key='staging' and h.route_id='base_word_lab' and h.micro_skill_key='D4_MOR_BASE_WORDS_IDENTIFY_BASE'")).rows[0];assert(head);
 const create=()=>sql.query("select set_adle_route_activation_revision_v2($1,$2,'staging',$3,$4,$5,$6,$7,'Disposable rollback and republish regression') id",[head.release_manifest_sha256,head.micro_skill_key,head.activation_status,head.incomplete_assignment_policy,JSON.stringify({...head.readiness_report,scope:{kind:"child_allowlist",childIds:[randomUUID()]}}),head.id,actor]);
 const first=(await create()).rows[0].id;assert.notEqual(first,head.id);
 // This is the head restoration performed by the existing rollback boundary;
 // keep both immutable descendants as audit history.
 await sql.query("update adle_route_activation_heads set current_revision_id=$1 where environment_key='staging' and route_id=$2 and micro_skill_key=$3",[head.id,head.route_id,head.micro_skill_key]);
 const second=(await create()).rows[0].id;assert.notEqual(first,second);
 assert.equal((await sql.query('select count(*)::int n from adle_route_activation_revisions where previous_revision_id=$1',[head.id])).rows[0].n>=2,true);
 await sql.query('savepoint stale_writer');await assert.rejects(create,/ACTIVATION.*CHANGED|changed|STALE|HEAD|REVISION/i);await sql.query('rollback to savepoint stale_writer');
 assert.equal((await sql.query("select current_revision_id from adle_route_activation_heads where environment_key='staging' and route_id=$1 and micro_skill_key=$2",[head.route_id,head.micro_skill_key])).rows[0].current_revision_id,second);
 console.log('Restored-head republish, immutable branches and stale-writer rejection passed; all staging changes rolled back.');
}finally{await sql.query('rollback');await sql.end();}
