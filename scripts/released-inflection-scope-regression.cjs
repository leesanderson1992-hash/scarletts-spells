// Read-only parity checks for the installed staging projection, plus bounded
// transactional rehearsal when a migration path is supplied as the third arg.
const fs = require("fs"),
  assert = require("assert/strict"),
  { isDeepStrictEqual } = require("util"),
  { Client } = require("pg");
if (fs.existsSync(".env.staging.local"))
  Object.assign(
    process.env,
    require("util").parseEnv(fs.readFileSync(".env.staging.local", "utf8")),
  );
assert.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
assert(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
const output = process.argv[2],
  migration = process.argv[3];
assert(output, "Supply a JSON report path");
const pg = new Client({
  connectionString: process.env.SUPABASE_STAGING_DB_URL,
  statement_timeout: 60000,
});
const q = async (sql, args) => (await pg.query(sql, args)).rows;
const norm = (rows) =>
  rows.sort((a, b) => a.provenance_id.localeCompare(b.provenance_id));
(async () => {
  await pg.connect();
  try {
    await q("begin");
    await q("set local jit=off");
    const baseline = {},
      timings = [];
    for (const version of [1, 2]) {
      const start = Date.now();
      baseline[version] = norm(
        await q(
          "select * from adle_released_inflection_memberships_v" +
            version +
            "('staging',null" +
            (version === 2 ? ",null" : "") +
            ")",
        ),
      );
      timings.push({
        version,
        unscopedMs: Date.now() - start,
        rows: baseline[version].length,
      });
    }
    if (migration) await q(fs.readFileSync(migration, "utf8"));
    const ids = [...new Set(baseline[1].map((r) => r.canonical_word_id))];
    let comparedScopes = 0;
    for (const version of [1, 2]) {
      const name = "adle_released_inflection_memberships_v" + version;
      const all = norm(
        await q(
          "select * from " +
            name +
            "('staging',null" +
            (version === 2 ? ",null" : "") +
            ")",
        ),
      );
      assert(
        isDeepStrictEqual(all, baseline[version]),
        "Full projection changed",
      );
      for (const scope of [
        [],
        ["00000000-0000-0000-0000-000000000000"],
        ...Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) =>
          ids.slice(i * 100, i * 100 + 100),
        ),
      ]) {
        const rows = norm(
          await q(
            "select * from " +
              name +
              "('staging',$1::uuid[]" +
              (version === 2 ? ",null" : "") +
              ")",
            [scope],
          ),
        );
        assert(
          isDeepStrictEqual(
            rows,
            baseline[version].filter((r) =>
              scope.includes(r.canonical_word_id),
            ),
          ),
          "Word scope changed",
        );
        comparedScopes++;
      }
      assert.equal(
        (
          await q(
            "select * from " +
              name +
              "('invalid',null" +
              (version === 2 ? ",null" : "") +
              ")",
          )
        ).length,
        0,
      );
      if (version === 2)
        for (const skill of new Set(
          baseline[version].map((r) => r.micro_skill_key),
        )) {
          const rows = norm(
            await q(
              "select * from adle_released_inflection_memberships_v2('staging',null,$1)",
              [skill],
            ),
          );
          assert(
            isDeepStrictEqual(
              rows,
              baseline[version].filter((r) => r.micro_skill_key === skill),
            ),
            "Skill scope changed",
          );
          comparedScopes++;
        }
    }
    await q("rollback");
    const result = {
      passed: true,
      stagingOnly: true,
      rolledBack: true,
      migrationRehearsed: !!migration,
      allReleasedMembersScopedParity: true,
      invalidEnvironmentRejected: true,
      comparedScopes,
      timings,
    };
    fs.writeFileSync(output, JSON.stringify(result, null, 2));
    console.log({ passed: true, comparedScopes });
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
