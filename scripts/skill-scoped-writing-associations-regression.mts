import assert from 'node:assert/strict';import type{SupabaseClient}from'@supabase/supabase-js';
import{loadPublishedWritingAssociations}from'../lib/writing-engine/whole-writing/knowledge-repository';
const rows:Record<string,Record<string,unknown>[]>={
 adle_reviewed_word_skill_pairs:[{id:'a',release_id:'r1',canonical_word_id:'word-a',micro_skill_key:'skill-a',relationship_role:'demonstrates',source_reference:'review',licence_reference:'owned'},{id:'b',release_id:'r2',canonical_word_id:'word-a',micro_skill_key:'skill-b',relationship_role:'demonstrates',source_reference:'review',licence_reference:'owned'},{id:'c',release_id:'r3',canonical_word_id:'word-c',micro_skill_key:'skill-a',relationship_role:'demonstrates',source_reference:'review',licence_reference:'owned'},{id:'d',release_id:'r4',canonical_word_id:'word-d',micro_skill_key:'skill-a',relationship_role:'demonstrates',source_reference:'review',licence_reference:'owned'}],
 adle_reviewed_word_skill_releases:[{id:'r1',environment_key:'staging',release_key:'first',reviewed_by:'reviewer'},{id:'r2',environment_key:'staging',release_key:'other-skill',reviewed_by:'reviewer'},{id:'r3',environment_key:'staging',release_key:'withdrawn',reviewed_by:'reviewer'},{id:'r4',environment_key:'production',release_key:'other-environment',reviewed_by:'reviewer'}],
 adle_reviewed_word_skill_withdrawals:[{release_id:'r3'}],
};
const calls:Array<{table:string;filters:Array<[string,unknown[]]>}>=[];
const db={from(table:string){const filters:Array<[string,unknown[]]>=[];let start=0,end=Infinity;const q={select(){return q;},eq(k:string,v:unknown){filters.push([k,[v]]);return q;},in(k:string,v:unknown[]){filters.push([k,v]);return q;},order(){return q;},range(a:number,b:number){start=a;end=b+1;return q;},then(resolve:(value:unknown)=>unknown){calls.push({table,filters});return Promise.resolve({data:rows[table].filter(row=>filters.every(([k,values])=>values.includes(row[k]))).slice(start,end),error:null}).then(resolve);}};return q;}} as unknown as SupabaseClient;
const before=await loadPublishedWritingAssociations(db,'staging');calls.length=0;
const after=await loadPublishedWritingAssociations(db,'staging',undefined,{microSkillKey:'skill-a'});
assert.deepEqual(after,before.filter(row=>row.microSkillKey==='skill-a'));assert.equal(after.length,2);assert.equal(after.find(row=>row.canonicalWordId==='word-c')?.rowStatus,'inactive');
assert(calls.filter(call=>call.table==='adle_reviewed_word_skill_pairs').every(call=>call.filters.some(([key,values])=>key==='micro_skill_key'&&values[0]==='skill-a')));
assert(calls.filter(call=>call.table==='adle_reviewed_word_skill_releases').every(call=>call.filters.some(([key])=>key==='id')),'Never load every release just to show one micro-skill');
assert.deepEqual(await loadPublishedWritingAssociations(db,'staging',undefined,{microSkillKey:''}),[],'An empty explicit skill scope must never fall back to a global release read');
const count=calls.length;assert.deepEqual(await loadPublishedWritingAssociations(db,'staging',[],{microSkillKey:'skill-a'}),[]);assert.equal(calls.length,count);
assert.equal((await loadPublishedWritingAssociations(db,'staging','word-a')).length,2,'Existing word-only callers keep both valid skill associations');
console.log({passed:true,skillScopeMatchesLegacyInterpretation:true,withdrawalsAndEnvironmentPreserved:true,noAllReleaseScan:true,emptyScopeNoReads:true,legacyWordCallersPreserved:true});
