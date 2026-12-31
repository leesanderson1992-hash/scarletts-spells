const fs = require("fs"),
  a = require("assert/strict"),
  { Client } = require("pg"),
  { randomUUID, createHash } = require("crypto"),
  env = require("util").parseEnv(fs.readFileSync(".env.staging.local", "utf8")),
  project = "qkpjbajicacbrphthibk",
  D = "outputs/adle-family-alignment/batch-cleanup-staging-20261231/",
  plan = JSON.parse(fs.readFileSync(D + "reviewed-plan.private.json")),
  source = JSON.parse(fs.readFileSync(D + "production-inventory.private.json")),
  mode = process.argv[2];
a.equal(project, "qkpjbajicacbrphthibk");
a.equal(
  env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
a(env.SUPABASE_STAGING_DB_URL.includes(project));
a(["rehearse", "apply"].includes(mode));
if (mode === "apply")
  a(
    !fs.existsSync(D + "legacy-batch-apply.json"),
    "Do not repeat an applied batch",
  );
const pg = new Client({
    connectionString: env.SUPABASE_STAGING_DB_URL,
    statement_timeout: 60000,
  }),
  q = async (s, p) => (await pg.query(s, p)).rows,
  actor = env.STAGING_ADMIN_USER_ID,
  norm = (t) =>
    String(t ?? "")
      .toLowerCase()
      .replace(/[\s.!]+/gu, " ")
      .trim(),
  relatedStage = {
    argue: "proof-base",
    nerve: "suffix-ous-source-noun",
    outrage: "suffix-ous-source-noun",
    room: "compound-component",
    space: "suffix-ous-source-noun",
    plenty: "ful-less-slide-review-noun",
    pour: "pour-bulk-proof",
  };
async function stage(e) {
  let word = (
    await q(
      "select * from canonical_teaching_dictionary_words where normalised_word=$1 and row_status='active' and dialect_code='en-GB'",
      [e.word],
    )
  )[0];
  const prodWord = source.words.find((w) => w.id === e.wordId);
  a(prodWord);
  const newWord = !word;
  if (!word) {
    const template = (
      await q(
        "select * from canonical_teaching_dictionary_words where normalised_word='actual' and row_status='active' limit 1",
      )
    )[0];
    word = {
      ...prodWord,
      import_batch_id: template.import_batch_id,
      source_id: template.source_id,
      source_sheet: "Owner-authorised family batch staging mirror",
      source_row_hash: createHash("sha256")
        .update("family-batch:" + prodWord.id)
        .digest("hex"),
      source_use_note:
        "QA mirror of existing Production facts; no lesson or learner assignment",
    };
    await q(
      "insert into canonical_teaching_dictionary_words select * from jsonb_populate_record(null::canonical_teaching_dictionary_words,$1)",
      [JSON.stringify(word)],
    );
  }
  const set = (
    await q(
      "select * from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1",
      [word.id],
    )
  )[0];
  let sense = set?.sense_set.senses.find(
    (s) => norm(s.definition) === norm(e.coreMeaning),
  );
  if (!sense && relatedStage[e.word])
    sense = set?.sense_set.senses.find((s) => s.id === relatedStage[e.word]);
  if (set && !sense)
    throw Error("Independent staged meanings retained; no overwrite");
  let family = (
    await q(
      "select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1",
      [e.familyKey],
    )
  )[0];
  if (family && !family.is_current_family)
    return {
      word: e.word,
      action: "already_in_staged_history",
      key: e.familyKey,
      newWord: false,
    };
  if (family)
    a.equal(
      family.canonical_base_word_id,
      word.id,
      "The existing staged key has a different word",
    );
  if (!family) {
    const raw = source.rawFamilies.find(
      (f) => f.family_key === e.familyKey && f.revision === e.revision,
    );
    a(raw);
    const row = {
      ...raw,
      canonical_base_word_id: word.id,
      canonical_base_sense_id: null,
      review_status: "draft",
      reviewed_by: actor,
      reviewed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      source_reference:
        "Owner-authorised staging mirror for bulk cleanup; original approved facts and source IDs recorded in the reviewed manifest",
    };
    await q(
      "insert into canonical_teaching_dictionary_lexical_base_families select * from jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,$1)",
      [JSON.stringify(row)],
    );
    await q(
      "update canonical_teaching_dictionary_lexical_base_families set review_status='approved' where family_key=$1 and revision=$2",
      [e.familyKey, e.revision],
    );
    family = (
      await q(
        "select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1",
        [e.familyKey],
      )
    )[0];
  }
  const sourceRef = JSON.stringify({
    operation:
      "Fresh owner-authorised autonomous batch review of existing approved facts in staging; not a historical reviewer attribution",
    productionWordId: e.wordId,
    productionFamilyKey: e.familyKey,
    sourceIds: e.sourceIds,
    sourceFingerprint: e.sourceFingerprint,
    legacyReviewerMissing: e.legacyReviewerMissing,
    partRepresentation: e.legacyPartFormat,
    authority:
      "Owner request: resolve the clear family cleanup cases quickly; keep Production unchanged",
  });
  if (!set) {
    const senses = structuredClone(e.senseSet),
      analyses = structuredClone(e.analyses);
    if (word.id !== e.wordId) {
      for (const s of senses.senses) s.id = s.id.replace(e.wordId, word.id);
      for (const pr of senses.pronunciations)
        pr.id = pr.id.replace(e.wordId, word.id);
      for (const s of senses.senses)
        s.pronunciationId = s.pronunciationId.replace(e.wordId, word.id);
      for (const m of analyses)
        m.senseId = m.senseId.replace(e.wordId, word.id);
    }
    await q(
      "select import_reviewed_teaching_dictionary_word($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        e.requestId,
        word.id,
        word.display_word,
        "",
        JSON.stringify(senses),
        JSON.stringify(analyses),
        actor,
        sourceRef,
      ],
    );
    sense = senses.senses[0];
  }
  a(sense);
  if (set) {
    family = (
      await q(
        "select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1",
        [e.familyKey],
      )
    )[0];
    const linked = (
      await q(
        "select id from teaching_dictionary_sense_family_membership_events where canonical_word_id=$1 and sense_id=$2 and family_key=$3 and action='approve'",
        [word.id, sense.id, e.familyKey],
      )
    ).length;
    if (!linked) {
      if (!family.canonical_base_sense_id)
        await q(
          "insert into teaching_dictionary_legacy_family_sense_anchors(family_key,canonical_word_id,sense_id,reviewed_by,source_reference) values($1,$2,$3,$4,$5)",
          [family.family_key, word.id, sense.id, actor, sourceRef],
        );
      const m = (
          await q(
            "select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2",
            [word.id, sense.id],
          )
        )[0],
        part = m?.morphology_parts.find(
          (p) =>
            p.kind === "base" &&
            p.sourceText === word.display_word &&
            p.surfaceText === word.display_word,
        );
      a(part, "Keep the independently reviewed staged internal morphology");
      await q(
        "select approve_teaching_dictionary_spelling_family_member($1,$2,$3,$4,$5,$6,'free_base',$7)",
        [e.requestId, word.id, sense.id, m.id, e.familyKey, part.id, actor],
      );
    }
  }
  family = (
    await q(
      "select * from teaching_dictionary_families_with_current_meaning where family_key=$1 order by revision desc limit 1",
      [e.familyKey],
    )
  )[0];
  const links = await q(
      "select * from teaching_dictionary_reviewed_family_relationships_v1(array[$1::uuid])",
      [word.id],
    ),
    other = (
      await q(
        "select * from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 and is_current_family and review_status='approved' and base_kind='free_base' and family_key<>$2",
        [word.id, e.familyKey],
      )
    ).filter(
      (f) =>
        f.canonical_base_sense_id === sense.id ||
        links.some(
          (l) =>
            l.canonical_family_key === f.family_key &&
            l.sense_id === sense.id &&
            l.spelling_projection_member,
        ),
    );
  a(
    other.length <= 1,
    "More than one staged destination requires a reviewed mapping",
  );
  const target = other[0] ?? family,
    core = (
      await q(
        "select * from teaching_dictionary_current_core_families where family_key=$1",
        [target.family_key],
      )
    )[0],
    ids = new Set([
      sense.id,
      ...(core?.meanings ?? []).map((m) => m.sense.id),
      ...links
        .filter(
          (l) =>
            l.spelling_projection_member &&
            l.relationship_kind === "free_base" &&
            [family.family_key, target.family_key].includes(
              l.canonical_family_key,
            ),
        )
        .map((l) => l.sense_id),
    ]);
  if (family.canonical_base_sense_id) ids.add(family.canonical_base_sense_id);
  if (target.canonical_base_sense_id) ids.add(target.canonical_base_sense_id);
  const action = other.length ? "merge" : "keep",
    payload = {
      coreMeaning:
        e.word === "outrage"
          ? "Something shocking or seriously unfair, or the strong anger it causes."
          : (core?.core_meaning ?? e.coreMeaning),
      primarySense: family.canonical_base_sense_id ?? sense.id,
      senseIds: [...ids],
      ...(other.length
        ? {
            targetFamilyKey: target.family_key,
            targetPrimarySense: target.canonical_base_sense_id ?? sense.id,
          }
        : {}),
    },
    preview = (
      await q(
        "select preview_admin_family_review_v1($1,$2,$3,'staging') value",
        [family.family_key, action, JSON.stringify(payload)],
      )
    )[0].value;
  a.deepEqual(
    preview.blocked,
    [],
    "Review preview blocked: " + JSON.stringify(preview.blocked),
  );
  await q(
    "select save_admin_family_review_v1($1,$2,$3,$4,$5,$6,$7,'staging')",
    [
      e.coreRequestId,
      family.family_key,
      action,
      JSON.stringify(payload),
      preview.fingerprint,
      actor,
      "Owner-authorised batch cleanup: current review of approved source facts; " +
        e.word +
        ". Original keys, lessons and levelling retained.",
    ],
  );
  a(
    (
      await q(
        "select id from teaching_dictionary_spelling_family_memberships_v1(null,$1)",
        [[e.familyKey]],
      )
    ).length > 0,
    "The original workbook key must remain usable",
  );
  return {
    word: e.word,
    sourceKey: e.familyKey,
    retainedKey: target.family_key,
    targetRevision: target.revision,
    targetMeaning: target.base_meaning,
    action,
    newWord,
    newDictionaryFacts: !set,
    sourceFactIds: e.sourceIds,
    sourceMetadataReviewerMissing: e.legacyReviewerMissing,
    stagingMeaningReused: sense.id,
  };
}
(async () => {
  await pg.connect();
  try {
    await q("begin");
    await q("set local jit=off");
    const before =
        await require("./helpers/admin-family-review/state.cjs").capture(q),
      results = [],
      held = [];
    if (mode === "apply")
      fs.writeFileSync(
        D + "staging-before.private.json",
        JSON.stringify(before),
        { mode: 0o600 },
      );
    for (const e of plan.entries.filter(
      (e) =>
        e.action === "fresh_review_existing_facts" &&
        (!process.env.FAMILY_BATCH_WORDS ||
          process.env.FAMILY_BATCH_WORDS.split(",").includes(e.word)),
    )) {
      await q("savepoint one_case");
      try {
        results.push(await stage(e));
        await q("release savepoint one_case");
      } catch (error) {
        await q("rollback to savepoint one_case");
        held.push({
          word: e.word,
          familyKey: e.familyKey,
          reason: error.message.slice(0, 1000),
        });
      }
      if ((results.length + held.length) % 25 === 0)
        console.log({
          processed: results.length + held.length,
          passed: results.length,
          held: held.length,
        });
    }
    const after =
        await require("./helpers/admin-family-review/state.cjs").capture(q),
      comparableBefore = structuredClone(before);
    for (const r of results.filter((r) => r.action === "merge"))
      for (const m of comparableBefore.facts
        .teaching_dictionary_current_sense_family_memberships)
        if (m.family_key === r.sourceKey) m.base_meaning = r.targetMeaning;
    const preservation =
      require("./helpers/admin-family-review/state.cjs").preserve(
        comparableBefore,
        after,
        results
          .filter((r) => r.action === "merge")
          .map((r) => ({
            sourceKeys: [r.sourceKey],
            familyKey: r.retainedKey,
            revision: r.targetRevision,
          })),
      );
    await q(mode === "apply" ? "commit" : "rollback");
    fs.writeFileSync(
      D + "legacy-batch-" + mode + ".json",
      JSON.stringify(
        {
          passed: true,
          stagingOnly: true,
          rolledBack: mode !== "apply",
          results,
          held,
          preservation,
          caseSelection: process.env.FAMILY_BATCH_WORDS ?? "all",
        },
        null,
        2,
      ),
    );
    console.log({
      passed: true,
      mode,
      clearCases: results.length,
      newWords: results.filter((r) => r.newWord).length,
      newDictionaryFacts: results.filter((r) => r.newDictionaryFacts).length,
      mergedWithExistingStagedFamily: results.filter(
        (r) => r.action === "merge",
      ).length,
      alreadyStaged: results.filter(
        (r) => r.action === "already_in_staged_history",
      ).length,
      held: held.length,
      preservation,
    });
  } finally {
    await pg.query("rollback").catch(() => {});
    await pg.end();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 3500));
  process.exitCode = 1;
});
