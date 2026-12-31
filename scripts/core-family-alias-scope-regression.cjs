// Compare every existing staged word relationship and each named workbook key.
// Optional migration rehearsal is transactional and always rolled back.
const fs = require("fs"),
  a = require("assert/strict"),
  eq = require("util").isDeepStrictEqual,
  { Client } = require("pg");
if (fs.existsSync(".env.staging.local"))
  Object.assign(
    process.env,
    require("util").parseEnv(fs.readFileSync(".env.staging.local", "utf8")),
  );
a.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
a(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
const manifest = process.argv[2],
  output = process.argv[3],
  migration = process.argv[4];
a(manifest && output, "Supply a prepared staging manifest and report path");
const pg = new Client({
    connectionString: process.env.SUPABASE_STAGING_DB_URL,
    statement_timeout: 60000,
  }),
  q = async (sql, args) => (await pg.query(sql, args)).rows;
(async () => {
  await pg.connect();
  try {
    await q("begin");
    await q("set local jit=off");
    const ids = (
        await q(
          "select distinct canonical_word_id from teaching_dictionary_sense_family_membership_events order by canonical_word_id",
        )
      ).map((r) => r.canonical_word_id),
      keys = JSON.parse(fs.readFileSync(manifest)).cases.flatMap(
        (c) => c.sourceKeys,
      ),
      baseline = [],
      work = [],
      scopes = [];
    for (let offset = 0; offset < ids.length; offset += 500)
      for (const name of [
        "teaching_dictionary_reviewed_family_relationships_v1",
        "teaching_dictionary_spelling_family_memberships_v1",
      ])
        work.push({
          name,
          args: [ids.slice(offset, offset + 500)],
          sql: "select * from " + name + "($1) order by id",
        });
    for (const key of keys)
      work.push({
        name: "family-key",
        args: [null, [key]],
        sql: "select * from teaching_dictionary_spelling_family_memberships_v1($1,$2) order by id",
      });
    for (const c of work) baseline.push(await q(c.sql, c.args));
    if (migration) await q(fs.readFileSync(migration, "utf8"));
    for (let i = 0; i < work.length; i++) {
      const c = work[i],
        start = Date.now(),
        rows = await q(c.sql, c.args);
      a(eq(rows, baseline[i]), "Relationship parity changed in scope " + i);
      scopes.push({ name: c.name, rows: rows.length, ms: Date.now() - start });
    }
    await q("rollback");
    const result = {
      passed: true,
      stagingOnly: true,
      rolledBack: true,
      migrationRehearsed: !!migration,
      allExistingWordRelationshipsCompared: ids.length,
      workbookKeys: keys.length,
      scopes,
    };
    fs.writeFileSync(output, JSON.stringify(result, null, 2));
    console.log({ passed: true, words: ids.length, keys: keys.length });
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
