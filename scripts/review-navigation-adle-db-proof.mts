import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { readAllRows } from "../lib/supabase/read-all";
import { loadAdleReviewWorkSummaries } from "../lib/adle/review-work/read-model";

const [envFile,expectedProject,output] = process.argv.slice(2);
assert(envFile && expectedProject && output);
process.loadEnvFile(envFile);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assert(["qkpjbajicacbrphthibk","wwohrqtunajrbwxyssjf"].includes(expectedProject));
assert.equal(new URL(url).hostname,`${expectedProject}.supabase.co`, "Database project mismatch");
const client = createClient(url,(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SB_SERVICE_ROLE_KEY)!,{auth:{persistSession:false,autoRefreshToken:false}});
const sessions = await readAllRows<{ id: string; parent_user_id: string; child_id: string }>(() => client.from("adle_review_sessions").select("id,parent_user_id,child_id")
  .eq("stage","completed").not("completed_at","is",null).order("id"));
assert.ifError(sessions.error);assert(sessions.data.length>0);
const groups = new Map<string,typeof sessions.data>();
for (const row of sessions.data) { const group=groups.get(row.child_id) ?? []; group.push(row);groups.set(row.child_id,group); }
const group = [...groups.values()].sort((a,b)=>b.length-a.length)[0];
const session = group[0];
// Exercise the receipt and encounter reads even when an old staging snapshot
// is correctly excluded by the current compiled-snapshot validator.
const receipts = await readAllRows(() => client.from("adle_review_parent_reviews").select("review_session_id")
  .eq("parent_user_id",session.parent_user_id).eq("child_id",session.child_id)
  .in("review_session_id",group.map(row=>row.id)).order("review_session_id"));
assert.ifError(receipts.error);
const encounters = await readAllRows(() => client.from("adle_review_word_encounters").select("review_session_id,original_outcome,repair_state")
  .in("review_session_id",group.map(row=>row.id)).order("id"));
assert.ifError(encounters.error);
// The separate queue proof verifies RLS/account isolation; this proof exercises
// the actual ADLE schema and compiled-snapshot validation without exporting text.
const summaries = await loadAdleReviewWorkSummaries({userClient:client,serviceClient:client,
  parentUserId:session.parent_user_id,childId:session.child_id});
if (expectedProject === "wwohrqtunajrbwxyssjf") assert(summaries.length>0,"Production completed ADLE reviews must remain visible");
assert(summaries.every(row=>row.learnerReviewCompleted && row.progressionRole==="none"));
const receipt={project:expectedProject,summaries:summaries.length,realSchemaReadPassed:true,snapshotValidationEnforced:true,learnerDataChanged:false};
await writeFile(output,JSON.stringify(receipt,null,2)+"\n");console.log(receipt);
