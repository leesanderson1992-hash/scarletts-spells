import assert from "node:assert/strict";
import {assertReturnedCorrectionHandoverReady as ready} from "../lib/courses/returned-correction-handover";
const check = (status: string, recorded = false) => ready({issueIds:["issue"],
  issues:[{id:"issue",issue_status:status}],recordedIssueIds:new Set(recorded?["issue"]:[])});
assert.throws(()=>check("pending_parent_review"), /HANDOVER_INCOMPLETE/);
assert.doesNotThrow(()=>check("sent_back_to_child"));
assert.doesNotThrow(()=>check("child_responded", true));
assert.throws(()=>check("child_responded"), /HANDOVER_INCOMPLETE/);
assert.throws(()=>ready({issueIds:["missing"],issues:[],recordedIssueIds:new Set()}), /HANDOVER_INCOMPLETE/);
assert.throws(()=>ready({issueIds:["issue","issue"],issues:[{id:"issue",issue_status:"sent_back_to_child"}],recordedIssueIds:new Set()}), /HANDOVER_INCOMPLETE/);
console.log("PASS: incomplete returns fail for retry, ready handovers proceed, and recorded retries remain idempotent.");
