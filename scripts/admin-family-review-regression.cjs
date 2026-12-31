// Installed staging proof; all fixtures and review writes roll back.
const fs = require("fs"),
  a = require("assert/strict"),
  { randomUUID, createHash } = require("crypto"),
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
const pg = new Client({
    connectionString: process.env.SUPABASE_STAGING_DB_URL,
    statement_timeout: 60000,
  }),
  q = async (sql, args) => (await pg.query(sql, args)).rows,
  actor = process.env.STAGING_ADMIN_USER_ID,
  D = process.argv[2];
a(
  actor && D,
  "Supply an output directory and existing staging admin environment",
);
async function rejected(work, code) {
  await q("savepoint negative");
  let message;
  try {
    await work();
  } catch (e) {
    message = e.message;
  }
  await q("rollback to negative");
  a(message?.includes(code), JSON.stringify({ expected: code, message }));
}
(async () => {
  await pg.connect();
  try {
    await q("begin");
    await q("set local jit=off");
    if (
      process.env.ADMIN_FAMILY_REVIEW_REHEARSE === "enabled" &&
      !(
        await q(
          "select to_regclass('public.teaching_dictionary_family_admin_reviews') present",
        )
      )[0].present
    )
      await q(
        fs
          .readFileSync(
            "supabase/migrations/20261231182125_admin_family_core_review_controls.sql",
            "utf8",
          )
          .replace(/^begin;\s*/i, "")
          .replace(/commit;\s*$/i, ""),
      );
    if (process.env.ADMIN_FAMILY_REVIEW_REHEARSE === "enabled")
      await q(
        fs
          .readFileSync(
            "supabase/migrations/20261231184927_protect_reviewed_base_meanings_in_family_controls.sql",
            "utf8",
          )
          .replace(/^begin;\s*/i, "")
          .replace(/commit;\s*$/i, ""),
      );
    const before =
        await require("./helpers/admin-family-review/state.cjs").capture(q),
      fixture =
        await require("./helpers/admin-family-review/fixtures.cjs").seed(
          q,
          actor,
        ),
      c = JSON.parse(
        fs.readFileSync(
          "outputs/adle-family-alignment/core-meaning-staging-20261231/staging-apply.json",
        ),
      ).cases.find((c) => c.word === "apply"),
      p = {
        coreMeaning: c.summary,
        primarySense: c.primarySense,
        senseIds: c.senses,
      },
      preview = async (key, action, payload) =>
        (
          await q(
            "select preview_admin_family_review_v1($1,$2,$3,'staging') value",
            [key, action, JSON.stringify(payload)],
          )
        )[0].value,
      save = async (key, action, payload, check, request = randomUUID()) =>
        (
          await q(
            "select save_admin_family_review_v1($1,$2,$3,$4,$5,$6,$7,'staging') value",
            [
              request,
              key,
              action,
              JSON.stringify(payload),
              check.fingerprint,
              actor,
              "Owner-authorised staging control integration proof",
            ],
          )
        )[0].value;
    const first = await preview(c.familyKey, "keep", p),
      request = randomUUID(),
      kept = await save(c.familyKey, "keep", p, first, request);
    a.deepEqual(await save(c.familyKey, "keep", p, first, request), kept);
    await rejected(
      () => save(c.familyKey, "keep", p, first),
      "FAMILY_REVIEW_PREVIEW_CHANGED",
    );
    await rejected(
      () =>
        save(
          c.familyKey,
          "keep",
          { ...p, coreMeaning: "A different request payload." },
          first,
          request,
        ),
      "FAMILY_REVIEW_REQUEST_REUSED",
    );
    const missing = { ...p, senseIds: [c.primarySense] },
      missingCheck = await preview(c.familyKey, "keep", missing);
    await rejected(
      () => save(c.familyKey, "keep", missing, missingCheck),
      "FAMILY_REVIEW_BLOCKED",
    );
    // The legacy fixture has approved base links but no reviewed shared core.
    const baseMeanings = await q(
      "select distinct sense_id from teaching_dictionary_reviewed_family_relationships_v1(array[$1::uuid]) where family_key=$2 and spelling_projection_member and relationship_kind='free_base'",
      [fixture.baseWordId, fixture.mergeKey],
    );
    a(baseMeanings.length > 0);
    const omittedBase = await preview(fixture.mergeKey, "keep", {
      ...p,
      primarySense: "y-ed-base:apply:verb:2",
      senseIds: [],
    });
    a(omittedBase.blocked.length > 0);
    const bad = await preview(fixture.mergeKey, "merge", {
      ...p,
      targetFamilyKey: "cream_noun_base_family",
    });
    a(bad.blocked.length > 0);
    await rejected(
      () =>
        save(
          fixture.mergeKey,
          "merge",
          { ...p, targetFamilyKey: "cream_noun_base_family" },
          bad,
        ),
      "FAMILY_REVIEW_BLOCKED",
    );
    const mergePayload = {
        ...p,
        targetFamilyKey: c.familyKey,
        targetPrimarySense: c.primarySense,
      },
      mergeCheck = await preview(fixture.mergeKey, "merge", mergePayload);
    a.equal(mergeCheck.blocked.length, 0);
    a(mergeCheck.impact.approvalEvents > 0);
    const originalLinks = await q(
      "select id from teaching_dictionary_current_sense_family_memberships where family_key=$1",
      [fixture.mergeKey],
    );
    await save(fixture.mergeKey, "merge", mergePayload, mergeCheck);
    a.equal(
      (
        await q("select reviewed_core_family_alias_valid_v1($1) valid", [
          fixture.mergeKey,
        ])
      )[0].valid,
      true,
    );
    for (const link of originalLinks)
      a.equal(
        (
          await q(
            "select family_key from teaching_dictionary_current_sense_family_memberships where id=$1",
            [link.id],
          )
        )[0].family_key,
        c.familyKey,
      );
    const blockedRetire = await preview(c.familyKey, "retire", {});
    a(blockedRetire.blocked.length > 0);
    const empty = await preview(fixture.retireKey, "retire", {});
    a.equal(empty.blocked.length, 0);
    await save(fixture.retireKey, "retire", {}, empty);
    a.equal(
      (
        await q(
          "select is_current_family from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1",
          [fixture.retireKey],
        )
      )[0].is_current_family,
      false,
    );
    const member = {
        wordId: fixture.wordId,
        senseId: fixture.senseId,
        morphologyId: fixture.morphologyId,
        componentPartId: fixture.partId,
        relationshipKind: "derived",
      },
      memberCheck = await preview("cream_noun_base_family", "member", member),
      memberRequest = randomUUID();
    await save(
      "cream_noun_base_family",
      "member",
      member,
      memberCheck,
      memberRequest,
    );
    await save(
      "cream_noun_base_family",
      "member",
      member,
      memberCheck,
      memberRequest,
    );
    a.equal(
      (
        await q(
          "select count(*)::int n from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1 and family_key='cream_noun_base_family'",
          [fixture.wordId],
        )
      )[0].n,
      1,
    );
    const access = (
      await q(
        "select has_table_privilege('anon','teaching_dictionary_family_admin_reviews','select') a,has_function_privilege('authenticated','save_admin_family_review_v1(uuid,text,text,jsonb,text,uuid,text,text)','execute') b",
      )
    )[0];
    a(!access.a && !access.b);
    const after =
        await require("./helpers/admin-family-review/state.cjs").capture(q),
      preservation =
        require("./helpers/admin-family-review/state.cjs").preserve(
          before,
          after,
        );
    for (const key of c.sourceKeys) {
      a(
        (
          await q(
            "select * from teaching_dictionary_spelling_family_memberships_v1(null,$1)",
            [[key]],
          )
        ).length > 0,
      );
    }
    await q("rollback");
    const result = {
      passed: true,
      stagingOnly: true,
      rolledBack: true,
      keepAndRetry: true,
      stalePreviewRejected: true,
      requestReuseRejected: true,
      existingMeaningsProtected: true,
      crossBaseMergeBlocked: true,
      mergePreservedSourceApprovalIds: originalLinks.length,
      olderKeysUsable: true,
      referencedRetirementBlocked: true,
      unusedRetirement: true,
      memberAddedAndRetry: true,
      anonymousAndNonAdminDatabaseAccessDenied: true,
      preservation,
      approvedBaseMeaningsProtectedBeforeCoreReview: true,
      migrationSha256: createHash("sha256")
        .update(
          fs.readFileSync(
            "supabase/migrations/20261231182125_admin_family_core_review_controls.sql",
          ),
        )
        .digest("hex"),
    };
    fs.writeFileSync(
      D + "integration-rehearsal.json",
      JSON.stringify(result, null, 2),
    );
    console.log(result);
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 2500));
  process.exitCode = 1;
});
