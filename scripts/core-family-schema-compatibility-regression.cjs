const fs = require("fs"),
  a = require("assert/strict"),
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
const dir = process.argv[2],
  D = process.argv[3],
  actor = process.env.STAGING_ADMIN_USER_ID;
a(
  dir && D && actor,
  "Supply prepared staging and release evidence directories",
);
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
    const source = fs.readFileSync(
        "supabase/migrations/20261231150004_reviewed_core_family_meanings.sql",
        "utf8",
      ),
      start = source.indexOf(
        " select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'",
      ),
      end = source.indexOf(
        " select pg_get_functiondef('public.review_teaching_dictionary_sense_family_membership",
        start,
      ),
      patch =
        "do $patch$ declare body text; needle text; replacement text; begin\n" +
        source.slice(start, end) +
        "end $patch$;";
    a(start > 0 && end > start);
    const stageBefore = (
      await q(
        "select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) body",
      )
    )[0].body;
    await q(
      fs.readFileSync(
        "supabase/migrations/20261231172937_core_family_succession_schema_compatibility.sql",
        "utf8",
      ),
    );
    const stageAfter = (
      await q(
        "select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) body",
      )
    )[0].body;
    a.equal(
      stageAfter,
      stageBefore.replace(
        "or new.classification_review is not null or new.reclassification_reason is not null",
        "or nullif(to_jsonb(new)->'classification_review','null'::jsonb) is not null or new.reclassification_reason is not null",
      ),
    );
    const original = fs.readFileSync(
      D +
        "production-validate_teaching_dictionary_lexical_family_succession.sql",
      "utf8",
    );
    await q(original + ";");
    await q(patch);
    const installed = (
      await q(
        "select pg_get_functiondef('public.validate_teaching_dictionary_lexical_family_succession()'::regprocedure) body",
      )
    )[0].body;
    a(
      !installed.includes(
        "then raise exception 'FAMILY_CLASSIFICATION_REVIEW_REQUIRED'",
      ),
    );
    a(
      installed.includes(
        "raise exception 'FAMILY_RECLASSIFICATION_REVIEW_REQUIRED'",
      ),
    );
    a(
      installed.includes(
        "raise exception 'FAMILY_EQUIVALENCE_REVIEW_REQUIRED'",
      ),
    );
    a(
      installed.includes(
        "raise exception 'FAMILY_SUCCESSION_IDENTITY_MISMATCH'",
      ),
    );
    await q(
      "create temp table core_succession_compat_test (like teaching_dictionary_lexical_family_successions including defaults) on commit drop",
    );
    await q(
      "alter table core_succession_compat_test drop column classification_review",
    );
    await q(
      "create trigger compatibility_review before insert on core_succession_compat_test for each row execute function validate_teaching_dictionary_lexical_family_succession()",
    );
    const cases = JSON.parse(fs.readFileSync(dir + "staging-apply.json")).cases,
      checks = [];
    for (const c of cases.filter((c) => c.sourceKeys.length > 1)) {
      const current = (
          await q(
            "select id from teaching_dictionary_current_core_families where family_key=$1",
            [c.familyKey],
          )
        )[0].id,
        ref = "Owner-authorised disposable schema compatibility test",
        review = (
          await q(
            "select review_teaching_dictionary_core_family_v1($1,$2,$3,$4,$5,$6,$7) id",
            [c.familyKey, c.revision, c.summary, c.senses, actor, ref, current],
          )
        )[0].id;
      for (const key of c.sourceKeys.filter((k) => k !== c.familyKey)) {
        const row = (
          await q(
            "select * from teaching_dictionary_lexical_family_successions where old_family_key=$1",
            [key],
          )
        )[0];
        row.equivalence_review.coreReviewId = review;
        row.source_reference = ref;
        row.reviewed_by = actor;
        delete row.classification_review;
        await q(
          "insert into core_succession_compat_test select * from jsonb_populate_record(null::core_succession_compat_test,$1)",
          [JSON.stringify(row)],
        );
        checks.push({ key, missingClassificationColumnAccepted: true });
      }
    }
    await q(
      "alter table core_succession_compat_test add column classification_review jsonb",
    );
    const invalid = (
      await q(
        "select to_jsonb(t) record from core_succession_compat_test t limit 1",
      )
    )[0].record;
    invalid.classification_review = { unreviewed: true };
    await q("savepoint rejected_classification");
    let rejected = false;
    try {
      await q(
        "insert into core_succession_compat_test select * from jsonb_populate_record(null::core_succession_compat_test,$1)",
        [JSON.stringify(invalid)],
      );
    } catch (e) {
      a.equal(e.message, "CORE_FAMILY_SUCCESSION_REVIEW_REQUIRED");
      rejected = true;
    }
    await q("rollback to savepoint rejected_classification");
    a(rejected);
    await q("rollback");
    const result = {
      passed: true,
      stagingOnly: true,
      rolledBack: true,
      productionPreimageExercised: true,
      noUnreleasedClassificationFeatureInstalled: true,
      existingStageClassificationGuardPreserved: true,
      existingProductionEquivalenceAndReclassificationGuardsPreserved: true,
      unreviewedClassificationRejected: true,
      migrationSha256: require("crypto")
        .createHash("sha256")
        .update(
          fs.readFileSync(
            "supabase/migrations/20261231150004_reviewed_core_family_meanings.sql",
          ),
        )
        .digest("hex"),
      compatibilitySha256: require("crypto")
        .createHash("sha256")
        .update(
          fs.readFileSync(
            "supabase/migrations/20261231172937_core_family_succession_schema_compatibility.sql",
          ),
        )
        .digest("hex"),
      checks,
    };
    fs.writeFileSync(
      D + "staging-schema-compatibility.json",
      JSON.stringify(result, null, 2),
    );
    console.log(result);
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
