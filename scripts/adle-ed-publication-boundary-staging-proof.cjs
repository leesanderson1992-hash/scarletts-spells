/* eslint-disable @typescript-eslint/no-require-imports -- CLI proof loads actual server modules with Next cache hooks stubbed. */
// Run with staging environment variables; this proof rolls all lesson/grant changes back.
const fs = require("fs"),
  a = require("assert/strict"),
  M = require("module"),
  { Client } = require("pg"),
  { createClient } = require("@supabase/supabase-js");
a.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
a(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
fs.mkdirSync("outputs/ed-publication-boundary-staging", { recursive: true });
const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  ),
  old = M._load,
  out = "outputs/ed-publication-boundary-staging",
  actor = process.env.STAGING_ADMIN_USER_ID;
M._load = function (n, ...args) {
  if (n === "next/cache")
    return { unstable_cache: (f) => f, cacheTag() {}, cacheLife() {} };
  return old.call(this, n, ...args);
};
const sql = new Client({
  connectionString: process.env.SUPABASE_STAGING_DB_URL,
  statement_timeout: 15000,
  lock_timeout: 2000,
});
(async () => {
  const update =
      await require("../lib/teaching-dictionary-manager/ed-staging-release").loadEdPublication(
        db,
      ),
    initial =
      await require("../lib/adle/ed-sounds/readiness-loader").loadEdSoundsRelease(
        { client: db, environmentKey: "staging" },
      );
  a.equal(update.words.length, 80);
  const pkg =
    require("../lib/adle/ed-sounds/release").buildEdSoundsReleasePackage(
      update.words,
      update.contrasts,
      "ed-boundary-proof-" + Date.now(),
      [
        ...new Set(update.words.map((w) => w.approvalRef)),
        ...update.contrasts.map((w) => w.approvalRef),
      ],
    );
  const hash = async (v) => {
    const r = await db.rpc("adle_generic_snapshot_json_sha256_v1", {
      p_value: v,
    });
    a.ifError(r.error);
    return r.data;
  };
  const hashes = new Map(
    await Promise.all(
      pkg.authorities.map(async (x) => {
        x.semanticFingerprint = await hash(x.semanticProjection);
        return [x.authorityKey, x.semanticFingerprint];
      }),
    ),
  );
  for (const s of pkg.manifest.microSkills)
    for (const dep of s.dependencies)
      dep.semanticFingerprint = hashes.get(dep.authorityKey);
  pkg.packageSha256 = await hash({
    schemaVersion: pkg.schemaVersion,
    activation: pkg.activation,
    manifest: pkg.manifest,
    authorities: pkg.authorities,
  });
  const args = [
    pkg,
    await hash(pkg),
    update.expectedHeads,
    initial.revisions[0].readiness_report,
    actor,
    "staging",
  ];
  await sql.connect();
  try {
    async function attempt(expectFailure) {
      await sql.query("begin");
      try {
        await sql.query(
          "revoke insert on public.adle_curriculum_dependency_authorities from service_role",
        );
        await sql.query("set local role service_role");
        const start = Date.now();
        let error, release;
        try {
          release = (
            await sql.query(
              "select public.publish_activate_adle_ed_sounds_v2($1,$2,$3,$4,$5,$6) id",
              args,
            )
          ).rows[0].id;
        } catch (e) {
          error = e;
        }
        if (expectFailure) {
          a.equal(error?.code, "42501");
          a.match(
            error?.message,
            /permission denied for table adle_curriculum_dependency_authorities/,
          );
        } else {
          a.ifError(error);
          a(release);
          const retry = (
            await sql.query(
              "select public.publish_activate_adle_ed_sounds_v2($1,$2,$3,$4,$5,$6) id",
              args,
            )
          ).rows[0].id;
          a.equal(retry, release);
        }
        await sql.query("rollback");
        return {
          permissionDenied: expectFailure,
          publicationSucceeded: !expectFailure,
          elapsedMs: Date.now() - start,
          rolledBack: true,
        };
      } catch (e) {
        await sql.query("rollback");
        throw e;
      }
    }
    const repaired = await attempt(false);
    const grants = (
      await sql.query(
        "select has_function_privilege('anon','public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text)','EXECUTE') anon,has_function_privilege('authenticated','public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text)','EXECUTE') authenticated,has_function_privilege('service_role','public.publish_activate_adle_ed_sounds_v2(jsonb,text,jsonb,jsonb,uuid,text)','EXECUTE') service,has_schema_privilege('anon','adle_governed_private','USAGE') anon_private,has_schema_privilege('authenticated','adle_governed_private','USAGE') authenticated_private",
      )
    ).rows[0];
    a.deepEqual(grants, {
      anon: false,
      authenticated: false,
      service: true,
      anon_private: false,
      authenticated_private: false,
    });
    const after =
      await require("../lib/adle/ed-sounds/readiness-loader").loadEdSoundsRelease(
        { client: db, environmentKey: "staging" },
      );
    a.deepEqual(
      after.revisions.map((r) => r.id),
      initial.revisions.map((r) => r.id),
    );
    fs.writeFileSync(
      out + "/publication-boundary-regression.json",
      JSON.stringify(
        {
          passed: true,
          repaired,
          grants,
          allLessonChangesRolledBack: true,
          at: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    console.log({ passed: true, repaired, grants });
  } finally {
    await sql.end();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
