/** Sequential real staging transactions: fixtures mutate shared schema inside
 * rollback, so running them concurrently would create artificial lock failures. */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { SUFFIX_CURRICULUM } from "../lib/adle/morphology/suffix-curriculum";

assert(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"), "Explicit staging environment required");
const sourceSha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const directory = process.env.ADLE_SUFFIX_CURRICULUM_PROOF_OUTPUT ?? "outputs/suffix-curriculum-20261205";
assert(/^outputs\/[a-zA-Z0-9_/-]+$/.test(directory) && !directory.includes(".."));
mkdirSync(directory, { recursive: true });
const results: Record<string, unknown>[] = [];
// Resume only recorded successful full proofs. Preserve their original SHA;
// a later test-fixture repair must not relabel earlier evidence as newly run.
const previous = process.argv.includes("--resume")
  ? JSON.parse(readFileSync(`${directory}/all-skills.json`, "utf8")).results as Record<string, unknown>[] : [];
for (const { key } of SUFFIX_CURRICULUM) {
  const completed = previous.find(row => row.skill === key && row.passed && row.transactionRolledBack
    && row.actualAuthenticatedFinish && row.retryNoDuplicates && row.reloadCompleted);
  if (completed && completed.assignmentAuthority) {
    results.push(completed);
    console.log(JSON.stringify({ step: "retained_prior_proof", skill: key, sourceSha: completed.sourceSha }));
    continue;
  }
  console.log(JSON.stringify({ step: "starting", skill: key, sourceSha }));
  const run = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/verify-suffix-curriculum-staging.cjs", key], {
    env: { ...process.env, ADLE_SUFFIX_CURRICULUM_PROOF: "1", CONTEXT_AI_DEPLOYMENT_SHA: sourceSha },
    encoding: "utf8", maxBuffer: 10 * 1024 * 1024,
  });
  writeFileSync(`${directory}/${key}.log`, (run.stdout ?? "") + (run.stderr ?? ""), { mode: 0o600 });
  assert.equal(run.status, 0, `Staging proof failed for ${key}; inspect its scoped log`);
  const result = JSON.parse(readFileSync(`${directory}/${key}-staging.json`, "utf8"));
  assert(result.passed && result.transactionRolledBack && result.actualAuthenticatedFinish && result.retryNoDuplicates && result.reloadCompleted && result.assignmentAuthority?.assignerOwnsCurrentDecision);
  results.push({ ...result, sourceSha, proofKind: "synthetic_staging_real_actions_with_Next_hook_adapters" });
  writeFileSync(`${directory}/all-skills.json`, JSON.stringify({ sourceSha, completed: results.length, total: SUFFIX_CURRICULUM.length, results }, null, 2));
  console.log(JSON.stringify({ step: "passed", skill: key, completed: results.length, total: SUFFIX_CURRICULUM.length }));
}
