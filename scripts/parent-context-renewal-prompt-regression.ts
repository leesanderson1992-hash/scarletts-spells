import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isContextRenewalDue } from "../lib/writing-engine/whole-writing/parent-context-renewal-status";

for (const status of ["current", "not_authorised", "declined"]) {
  assert.equal(isContextRenewalDue(status), false, `${status} must not interrupt the dashboard`);
}
for (const status of ["due_soon", "expired"]) assert.equal(isContextRenewalDue(status), true);
const page = readFileSync("app/(authenticated)/dashboard/page.tsx", "utf8");
assert.match(page, /manualContextChoices \? contextRenewals/);
assert.match(page, /contextRenewals.filter\(\(renewal\) => isContextRenewalDue\(renewal.status\)\)/);
assert.match(page, /renewals=\{promptRenewals\}/);
console.log("PASS: only due renewals prompt automatically; manual management retains every profile");
