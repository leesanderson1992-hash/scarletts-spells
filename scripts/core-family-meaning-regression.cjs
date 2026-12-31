// Installed-stage integration proof. All authoring/import/removal trials roll back.
const fs = require("fs"),
  assert = require("assert/strict"),
  M = require("module"),
  { Client } = require("pg");
if (fs.existsSync(".env.staging.local"))
  Object.assign(
    process.env,
    require("util").parseEnv(fs.readFileSync(".env.staging.local", "utf8")),
  );
Object.assign(process.env, {
  ADLE_ROUTE_ACTIVATION_ENVIRONMENT: "staging",
  ADLE_CANONICAL_LESSON_REVALIDATION: "enabled",
});
assert.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
assert(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
const actor = process.env.STAGING_ADMIN_USER_ID;
assert(actor);
require("tsx/cjs");
const fixturePath = process.argv[2],
  dir = process.argv[3];
assert(
  fixturePath && dir,
  "Supply the prepared staging fixture manifest and output directory",
);
const reports = JSON.parse(fs.readFileSync(fixturePath)).cases;
assert.equal(reports.length, 3);
const pg = new Client({
    connectionString: process.env.SUPABASE_STAGING_DB_URL,
    statement_timeout: 60000,
  }),
  q = async (s, p) => (await pg.query(s, p)).rows,
  db = require("./helpers/completed-dictionary-staging/adapter.cjs").adapter(
    pg,
  ),
  prior = M._load;
M._load = function (n, ...args) {
  if (n === "server-only") return {};
  if (n === "@/lib/supabase/service-role")
    return { createServiceRoleClient: () => db };
  if (n === "@/lib/admin/access")
    return { requireAdminUser: async () => ({ id: actor }) };
  if (n === "@/lib/teaching-dictionary-manager/family-dependency-scheduling")
    return { scheduleFamilyDependencyRecheck() {} };
  if (n === "next/cache")
    return {
      unstable_cache: (f) => f,
      cacheTag() {},
      cacheLife() {},
      revalidateTag() {},
      revalidatePath() {},
      updateTag() {},
    };
  if (n === "next/server") return { after() {} };
  return prior.call(this, n, ...args);
};
(async () => {
  await pg.connect();
  try {
    await q("begin");
    await q("set local jit=off");
    await q("select set_config('request.jwt.claim.role','service_role',true)");
    if (process.env.CORE_FAMILY_REHEARSE_INDEPENDENCE === "enabled")
      await q(
        fs
          .readFileSync(
            "supabase/migrations/20261231154244_preserve_independent_core_family_meanings.sql",
            "utf8",
          )
          .replace(/^begin;\s*/, "")
          .replace(/commit;\s*$/, ""),
      );
    const checks = await require("./helpers/core-family-staging/checks.cjs")({
      q,
      db,
      actor,
      dir,
      reports,
    });
    await q("rollback");
    const result = {
      passed: true,
      stagingOnly: true,
      allAuthoringAndImportTrialsRolledBack: true,
      independenceMigrationRehearsed:
        process.env.CORE_FAMILY_REHEARSE_INDEPENDENCE === "enabled",
      ...checks,
    };
    fs.writeFileSync(
      dir + "installed-stage-regression.json",
      JSON.stringify(result, null, 2),
    );
    console.log({
      passed: true,
      relatedMeaningSaves: checks.saves.length,
      fullWorkbookImports: checks.fullWorkbookImports,
    });
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
