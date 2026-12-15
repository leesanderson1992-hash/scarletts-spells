import assert from "node:assert/strict";
import type {SupabaseClient} from "@supabase/supabase-js";
import {persistSpecialistCheckpoint} from "../lib/adle/review-v3/specialist-checkpoint-persistence";
const payload={state:{stage:"reflect",reflectionText:"keep my work"}};
const input={assignmentId:"assignment",childId:"child",parentUserId:"parent",adapterKey:"base_word_family_v1",checkpointSchemaVersion:"base_word_resume_v1",lessonSnapshotFingerprint:"frozen",checkpointPayload:payload,expectedStateVersion:2};
let previous={checkpoint_payload:payload,state_version:3,adapter_key:input.adapterKey,checkpoint_schema_version:input.checkpointSchemaVersion,lesson_snapshot_fingerprint:"frozen",completed_at:null as string|null};
let error="adle_specialist_checkpoint_state_conflict";
const client={rpc:async()=>({data:null,error:{message:error}}),from(){const q={select(){return q},eq(){return q},maybeSingle:async()=>({data:previous,error:null})};return q}} as unknown as SupabaseClient;
async function main(){
assert.deepEqual(await persistSpecialistCheckpoint({...input,client}),{stateVersion:3});
await assert.rejects(()=>persistSpecialistCheckpoint({...input,client,checkpointPayload:{state:{stage:"intro"}}}),/state_conflict/);
previous={...previous,completed_at:"2026-12-15"};await assert.rejects(()=>persistSpecialistCheckpoint({...input,client}),/state_conflict/);
error="adle_specialist_checkpoint_authority_conflict";await assert.rejects(()=>persistSpecialistCheckpoint({...input,client}),/authority_conflict/);
console.log("PASS: exact Base Word save retries recover lost acknowledgements; changed, completed and unauthorised saves still fail.");}
void main();
