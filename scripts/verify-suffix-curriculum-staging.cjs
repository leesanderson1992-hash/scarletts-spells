/* eslint-disable @typescript-eslint/no-require-imports -- real server actions are adapted only within a rollback-only SQL transaction. */
// Run with --conditions=react-server --env-file=.env.staging.local --import tsx.
const assert = require("node:assert/strict");
assert(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
assert.equal(process.env.ADLE_SUFFIX_CURRICULUM_PROOF, "1");
Object.assign(process.env, {
  ADLE_SUFFIX_CURRICULUM_V2: "enabled",
  ADLE_ROUTE_ACTIVATION_ENVIRONMENT: "staging",
  ADLE_CANONICAL_LESSON_REVALIDATION: "enabled",
  ADLE_CANONICAL_SUFFIX_REVALIDATION: "enabled",
});
require("./helpers/completed-dictionary-staging/suffix.cjs");
