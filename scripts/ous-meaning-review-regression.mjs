import { spawnSync } from "node:child_process";
const jobs = [
  ["ous-whole-word-regression.cjs", "--conditions=react-server"],
  ["ous-base-family-regression.cjs", "--conditions=react-server"],
  ["ous-meaning-activity-regression.cjs", "--conditions=react-server"],
  ["ous-meaning-save-regression.cjs", "--conditions=react-server"],
  ["ous-meaning-controls-regression.cjs", ""],
  ["ous-meaning-choice-sql-regression.mjs", ""],
];
for (const [script, conditions] of jobs) {
  const result = spawnSync(process.execPath, ["--import", "tsx", "-r", "tsx/cjs", "scripts/" + script], {
    cwd: process.cwd(), env: { ...process.env, NODE_OPTIONS: conditions }, stdio: "inherit", timeout: 60000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
