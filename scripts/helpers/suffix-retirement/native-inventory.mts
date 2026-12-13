/* eslint-disable @typescript-eslint/no-explicit-any -- Native profile loader rows are validated by its typed runtime. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { effectiveComplexityLevel } from '../../../lib/adle/dictionary-eligibility';
import { rows, digest } from './migration.mts';
const require=createRequire(import.meta.url);
export async function nativeInventory(db:Client){
 const client=require('../completed-dictionary-staging/adapter.cjs').adapter(db);
 const {loadDynamicSuffixProfiles}=require('../../../lib/adle/morphology/dynamic-suffix-profile-loader');
 const loaded=await loadDynamicSuffixProfiles(client,'00000000-0000-4000-8000-000000000001',{});
 assert.equal(loaded.profiles.length,15,'Exactly fifteen revised native profiles required');
 const ids=[...new Set<string>(loaded.profiles.flatMap((p:any)=>[...p.wordsByCanonicalId.keys()]))];
 const [versions,bandings,overrides]=await Promise.all([rows(db,'canonical_teaching_dictionary_banding_versions','t.is_active'),rows(db,'canonical_teaching_dictionary_word_banding',"t.canonical_word_id=any($1::uuid[]) and t.row_status='active'",[ids]),rows(db,'canonical_teaching_dictionary_banding_overrides',"t.canonical_word_id=any($1::uuid[]) and t.row_status='active'",[ids])]);
 assert.equal(versions.length,1);const v=versions[0];const version={bandingVersion:v.banding_version,isActive:true,levelCount:v.level_count};
 const pairs=loaded.profiles.flatMap((p:any)=>[...p.wordsByCanonicalId.values()].map((w:any)=>{const b=bandings.find(x=>x.canonical_word_id===w.canonicalWordId&&x.banding_version===v.banding_version),o=overrides.find(x=>x.canonical_word_id===w.canonicalWordId);return {wordId:w.canonicalWordId,word:w.displayWord,skill:p.microSkillKey,factsFingerprint:digest(w),teachingFingerprint:digest(p.introduction),level:effectiveComplexityLevel(b?{canonicalWordId:w.canonicalWordId,bandingVersion:b.banding_version,structuralScore:b.structural_score,complexityLevel:b.complexity_level,rowStatus:b.row_status}:null,o?{canonicalWordId:w.canonicalWordId,overrideLevel:o.override_level,overrideReason:o.override_reason,rowStatus:o.row_status}:null,version)};}));
 const keys=['D4_MOR_SUFFIXES_LY_ALLY','D4_MOR_SUFFIXES_OUS_IOUS_EOUS','D4_MOR_SUFFIXES_ION_NOUNS'];
 const batch=(await rows(db,'canonical_teaching_dictionary_import_batches',"t.batch_status='applied'"))[0];assert(batch);
 const now=new Date().toISOString();const allocations=keys.flatMap(skill=>Array.from({length:v.level_count},(_,i)=>({id:randomUUID(),micro_skill_key:skill,complexity_level:i+1,allocation:new Set(pairs.filter((p:any)=>p.skill===skill&&p.level===i+1).map((p:any)=>p.wordId)).size,banding_version:v.banding_version,import_batch_id:batch.id,row_status:'active',created_at:now,updated_at:now,computed_at:now})));
 pairs.sort((a:any,b:any)=>a.skill.localeCompare(b.skill)||a.wordId.localeCompare(b.wordId));
 return {pairs,allocations,profileCount:loaded.profiles.length};
}
