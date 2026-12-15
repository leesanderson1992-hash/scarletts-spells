import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {loadAdleContextReview} from "../lib/adle/review-work/context-review";
import {planPassageWindows} from "../lib/writing-engine/whole-writing/context-passage-scan";
import {fingerprint} from "../lib/writing-engine/baseline/source";
const submittedText="Today I walked to the park. We played together and then walked home.";
const sourceHash=createHash("sha256").update(submittedText).digest("hex");
const windows=planPassageWindows({fields:[{path:"/submittedWritingText",text:submittedText,hash:fingerprint(submittedText)}]})!;
assert(windows.length>0);
function fixture(options:{attemptFailure?:boolean;missingWindow?:boolean;badSpan?:boolean}={}){
 const filters:{table:string;column:string;value:unknown}[]=[];
 const tables:Record<string,unknown[]>={
  adle_review_context_sources:[{id:"source-owned",source_hash:sourceHash,capture_mode:"shadow"}],
  adle_review_context_jobs:[{id:"job",status:"complete",error_code:null}],
  adle_review_context_attempts:options.missingWindow?[]:windows.map(w=>({window_fingerprint:w.caseId,result_status:"SCANNED"})),
  adle_review_context_findings:options.badSpan?[{id:"finding",source_hash:sourceHash,start_utf16:0,end_utf16:5,observed_text:"wrong",prefix_text:"",correction:"Today"}]:[],
 };
 const client={from(table:string){let invalid=false;const result=()=>({data:tables[table]??[],error:invalid||options.attemptFailure&&table==="adle_review_context_attempts"?{message:"column job_id does not exist"}:null});const q={select(){return q},eq(column:string,value:unknown){filters.push({table,column,value});if(table==="adle_review_context_attempts"&&column==="job_id")invalid=true;return q},order(){return q},in(){return q},maybeSingle:async()=>({data:(tables[table]??[])[0]??null,error:null}),then(resolve:(r:ReturnType<typeof result>)=>unknown){return Promise.resolve(result()).then(resolve)}};return q}} as unknown as SupabaseClient;
 return{client,filters};
}
async function main(){
 const f=fixture();const input={client:f.client,reviewSessionId:"review",parentUserId:"parent",childId:"child",submittedText};
 const complete=await loadAdleContextReview(input);assert.equal(complete.status,"complete");assert.equal(complete.partial,false);
 assert(f.filters.some(f=>f.table==="adle_review_context_attempts"&&f.column==="source_id"&&f.value==="source-owned"));
 const partial=await loadAdleContextReview({...input,client:fixture({missingWindow:true}).client});assert.equal(partial.status,"complete");assert.equal(partial.partial,true);assert.match(partial.reason!,/manual review/);
 const offline=await loadAdleContextReview({...input,client:fixture({attemptFailure:true}).client});assert.equal(offline.status,"unavailable");assert.equal(offline.partial,true);assert.deepEqual(offline.findings,[]);
 const corrupt=await loadAdleContextReview({...input,client:fixture({badSpan:true}).client});assert.equal(corrupt.status,"unavailable");assert.deepEqual(corrupt.findings,[]);
 console.log("PASS: scan coverage uses the owned source, missing windows stay partial, and unavailable or mismatched AI results cannot crash Review Work or show unsafe findings.");
}
void main();
