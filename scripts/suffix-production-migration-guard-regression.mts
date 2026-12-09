import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
const directory = ".tmp/suffix-migration-guard";
mkdirSync(directory, { recursive: true });
const manifest = directory + "/wrong-sha.json";
writeFileSync(manifest, JSON.stringify({ kind: "owner-authorised-production-suffix-curriculum", candidateSha: "0".repeat(40) }));
try {
  for (const [args, expected] of [
    [["--production"], "Production is never a rollback test"],
    [["--production", "--apply"], "Production requires a task-specific authority manifest"],
    [["--production", "--apply", "--authority-manifest=" + manifest], "Authority must match this exact isolated candidate"],
  ] as const) {
    const run = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/refactor-suffix-curriculum.mts", ...args], { encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert((run.stdout + run.stderr).includes(expected), run.stdout + run.stderr);
  }
  console.log("Production migration rejects absent apply authority, absent manifest and mismatched candidate SHA before database access.");
} finally { rmSync(manifest, { force: true }); }
