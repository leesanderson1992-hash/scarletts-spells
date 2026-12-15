/* eslint-disable @typescript-eslint/no-require-imports -- CLI proof intercepts server module imports using CommonJS. */
/* Real staging application functions with disposable synthetic approvals, rolled back. */
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  Module = require("node:module"),
  { Client } = require("pg");
assert(process.env.SUPABASE_STAGING_DB_URL?.includes("qkpjbajicacbrphthibk"));
assert.equal(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://qkpjbajicacbrphthibk.supabase.co",
);
Object.assign(process.env, {
  ADLE_ROUTE_ACTIVATION_ENVIRONMENT: "staging",
  ADLE_CANONICAL_LESSON_REVALIDATION: "enabled",
});
const skill = "D4_INF_COMPARATIVE_SUPERLATIVE_REGULAR";
fs.mkdirSync(".tmp", { recursive: true });
(async () => {
  const sql = new Client({
    connectionString: process.env.SUPABASE_STAGING_DB_URL,
  });
  await sql.connect();
  try {
    await sql.query("begin");
    const installed = (
      await sql.query(
        "select pg_get_functiondef('public.publish_adle_comparative_package_v1(jsonb,text,text)'::regprocedure) body",
      )
    ).rows[0].body;
    if (!installed.includes("not between 2 and 200"))
      await sql.query(
        fs
          .readFileSync(
            "supabase/migrations/20261215165204_comparative_canonical_families.sql",
            "utf8",
          )
          .replace(/^begin;/, "")
          .replace(/commit;\s*$/, ""),
      );
    const db =
        require("./helpers/completed-dictionary-staging/adapter.cjs").adapter(
          sql,
        ),
      actor = process.env.STAGING_ADMIN_USER_ID;
    assert(actor);
    const original = Module._load;
    Module._load = function (n, ...a) {
      if (n === "@/lib/supabase/server")
        return { createClient: async () => db.userClient };
      if (n === "@/lib/supabase/service-role")
        return { createServiceRoleClient: () => db };
      if (n === "@/lib/admin/access")
        return { requireAdminUser: async () => ({ id: actor }) };
      if (n === "next/cache")
        return {
          unstable_cache: (f) => f,
          cacheTag() {},
          cacheLife() {},
          revalidateTag() {},
          updateTag() {},
          revalidatePath() {},
        };
      if (n === "next/navigation")
        return {
          redirect: (url) => {
            throw Object.assign(new Error("redirect"), {
              fixtureRedirect: url,
            });
          },
        };
      if (n === "next/server") return { after() {} };
      return original.call(this, n, ...a);
    };
    const {
        buildReviewWorkbook,
      } = require("../lib/teaching-dictionary-manager/review-workbook"),
      {
        importReviewedMultiSenseCsv,
      } = require("../app/(authenticated)/admin/teaching-dictionary/multi-sense-actions"),
      Excel = require("exceljs");
    const bases = ["clever", "loud"];
    const existing = (
      await sql.query(
        "select id,normalised_word from canonical_teaching_dictionary_words where dialect_code='en-GB' and normalised_word=any($1)",
        [bases.flatMap((b) => [b, b + "er", b + "est"])],
      )
    ).rows;
    const bundles = [],
      facts = new Map(),
      notes = new Map();
    for (const base of bases)
      for (let i = 0; i < 3; i++) {
        const word = base + (i === 1 ? "er" : i === 2 ? "est" : ""),
          id = existing.find((w) => w.normalised_word === word)?.id ?? "",
          senseId = "synthetic-comparison:shared";
        const meaning =
          base === "loud"
            ? "Making a lot of noise."
            : "Able to learn and solve problems.";
        const sentence =
          i === 0
            ? `The ${base} character appeared.`
            : i === 1
              ? `This character is ${word} than that one.`
              : `This character is the ${word} of the three.`;
        const count = base === "clever" ? (i ? 3 : 2) : i ? 2 : 1,
          parts = [
            {
              id: "base",
              kind: "base",
              sourceText: base,
              surfaceText: base,
              gloss: meaning,
              displayRange: { start: 0, end: base.length },
            },
            ...(i
              ? [
                  {
                    id: "ending",
                    kind: "suffix",
                    sourceText: i === 1 ? "er" : "est",
                    surfaceText: i === 1 ? "er" : "est",
                    gloss:
                      i === 1
                        ? "more of the quality"
                        : "the most of the quality",
                    displayRange: { start: base.length, end: word.length },
                  },
                ]
              : []),
          ];
        bundles.push({
          wordId: id,
          displayWord: word,
          sourceSenseReviewedAt: "",
          senseSet: {
            senses: [
              {
                id: senseId,
                definition:
                  i === 0
                    ? meaning
                    : i === 1
                      ? `More ${base} than another.`
                      : `The most ${base} in a group.`,
                partOfSpeech: "adjective",
                pronunciationId: "synthetic-pronunciation",
                dictationSentence: sentence,
                dictationTargetTokenIndex: i === 0 ? 1 : i === 1 ? 3 : 4,
              },
            ],
            pronunciations: [
              {
                id: "synthetic-pronunciation",
                ipa: "/test/",
                spokenSyllableCount: count,
                stressPattern: [
                  "primary",
                  ...Array(count - 1).fill("unstressed"),
                ].join("-"),
              },
            ],
          },
          analyses: [
            {
              senseId,
              parts,
              joins: i
                ? [
                    {
                      afterPartId: "base",
                      beforePartId: "ending",
                      joinType: "none",
                    },
                  ]
                : [],
              transformations: [],
              wordSum: `${base}${i ? " + " + (i === 1 ? "er" : "est") : ""} → ${word}`,
              familyKey: "",
              componentPartId: "base",
              relationshipKind: i ? "regular_inflection" : "free_base",
              requestedSkillKeys: [],
            },
          ],
        });
        facts.set(id || word, {
          comparison_base: base,
          comparison_base_sense: "synthetic-comparison:shared",
          comparison_eligibility:
            "Reviewed gradable adjective accepting -er/-est",
          comparison_paired_sentence: `This character is ${base}er than that one, but this is the ${base}est of the three.`,
          comparison_paired_sentence_est_first: `This character is the ${base}est of the three, and that one is ${base}er than the other.`,
        });
        notes.set(
          id || word,
          "DISPOSABLE SYNTHETIC STAGING APPROVAL — transaction rollback",
        );
      }
    // Existing staging fixture meanings must survive this rollback-only proof.
    // All six new meanings deliberately reuse one local ID, as real exports do.
    const retained = await require("../lib/teaching-dictionary-manager/multi-sense-export").loadReviewedMeaningBundles(db, existing.map(w => w.id));
    for (const bundle of bundles) {
      const prior = retained.find(b => b.wordId === bundle.wordId);
      if (!prior) continue;
      for (const sense of prior.senseSet.senses) if (!bundle.senseSet.senses.some(s => s.id === sense.id)) {
        bundle.senseSet.senses.push(sense);
        const pronunciation = prior.senseSet.pronunciations.find(p => p.id === sense.pronunciationId);
        if (pronunciation && !bundle.senseSet.pronunciations.some(p => p.id === pronunciation.id)) bundle.senseSet.pronunciations.push(pronunciation);
        const analysis = prior.analyses.find(a => a.senseId === sense.id);
        if (analysis) bundle.analyses.push(analysis);
      }
    }
    const bytes = await buildReviewWorkbook({
      skill,
      title: "Disposable canonical comparison proof",
      bundles,
      notes,
      families: new Map(),
    });
    const book = new Excel.Workbook();
    await book.xlsx.load(bytes);
    const sheet = book.getWorksheet("Words to review"),
      headers = sheet.getRow(3).values;
    for (let i = 4; i <= sheet.rowCount; i++) {
      const row = sheet.getRow(i),
        word = row.getCell(headers.indexOf("Word")).text;
      if (!word) continue;
      const base = bases.find(
          (b) => word === b || word === b + "er" || word === b + "est",
        ),
        f = facts.get(
          existing.find((w) => w.normalised_word === word)?.id || word,
        );
      if (row.getCell(headers.indexOf("Sense id")).text !== "synthetic-comparison:shared") {
        row.getCell(headers.indexOf("Use in lesson")).value = "No";
        continue;
      }
      const values = {
        "Use in lesson": "Yes",
        "Word family": "Needs family review",
        "Complete adjective base": base,
        "Base meaning ID (only if ambiguous)": f.comparison_base_sense,
        "Adjective eligibility": f.comparison_eligibility,
        "Paired comparison dictation sentence": f.comparison_paired_sentence,
        "Paired dictation context (-est first)":
          f.comparison_paired_sentence_est_first,
        "Dictionary spoken syllable divisions":
          base === "clever"
            ? "clev·er" + (word === base ? "" : "·" + word.slice(base.length))
            : base + (word === base ? "" : "·" + word.slice(base.length)),
        "Age band": "middle_primary",
        "Frequency band": "high",
        "Complexity band": "low",
        "Has schwa": "No",
      };
      for (const [name, value] of Object.entries(values))
        row.getCell(headers.indexOf(name)).value = value;
    }
    const file = await book.xlsx.writeBuffer(),
      form = new FormData();
    form.set("workbook_skill", skill);
    form.set(
      "review_workbook",
      new File([file], "disposable-canonical-comparison.xlsx"),
    );
    console.log("Starting actual staged workbook upload");
    for (const offset of [0, 3]) {
      form.set("workbook_batch_size", "3");
      form.set("workbook_batch_offset", String(offset));
      let imported = await importReviewedMultiSenseCsv({}, form);
      assert(
        !imported.error && !imported.issues?.length,
        JSON.stringify(imported),
      );
      if (imported.familyTasks?.length) {
        const decisions = [];
        for (const task of imported.familyTasks) {
          const options =
            await require("../lib/teaching-dictionary-manager/workbook-family-resolution").loadWorkbookFamilyChoices(
              db,
              task.base,
              false,
              "adjective",
            );
          const selected = options.bases.find(
            (b) => b.senseId === "synthetic-comparison:shared",
          );
          assert(selected, JSON.stringify({ base: task.base, options }));
          decisions.push({ row: task.row, createSenseId: selected.senseId });
        }
        form.set("family_decisions", JSON.stringify(decisions));
        imported = await importReviewedMultiSenseCsv({}, form);
        assert(
          !imported.error &&
            !imported.issues?.length &&
            !imported.familyTasks?.length,
          JSON.stringify(imported),
        );
      }
    }
    form.delete("workbook_batch_size");
    form.delete("workbook_batch_offset");
    const retry = await importReviewedMultiSenseCsv({}, form);
    assert(!retry.error && !retry.issues?.length, JSON.stringify(retry));
    console.log("Workbook and family resolution passed");
    const review =
      await require("../lib/teaching-dictionary-manager/comparative-review").loadComparativeReview(
        db,
        skill,
      );
    for (const base of bases) {
      const row = review.families.find((r) => r.family.words[0].word === base);
      assert(row && !row.blockers.length, JSON.stringify(row?.blockers));
    }
    const publish =
      require("../lib/teaching-dictionary-manager/comparative-publication").publishCanonicalComparativeFamily;
    const {
      loadReviewedMeaningBundles,
    } = require("../lib/teaching-dictionary-manager/multi-sense-export");
    const {
      loadComparativeDrafts,
      stageComparativeWorkbookDraft,
    } = require("../lib/teaching-dictionary-manager/comparative-drafts");
    const loudBase = review.families
      .find((r) => r.family.words[0].word === "loud")
      .selected.find((w) => w.payload.displayWord === "loud");
    const [loudBundle] = await loadReviewedMeaningBundles(db, [loudBase.id]);
    const loudDraft = (await loadComparativeDrafts(db, skill)).find(
      (d) => d.canonical_word_id === loudBase.id,
    );
    const loudChoices = loudDraft.payload.routeContents[0].content.comparison;
    await stageComparativeWorkbookDraft(
      db,
      actor,
      loudBundle,
      skill,
      loudBase.senseId,
      { ...loudChoices, comparison_eligibility: "Review" },
    );
    const blockedReview =
      await require("../lib/teaching-dictionary-manager/comparative-review").loadComparativeReview(
        db,
        skill,
      );
    assert(
      blockedReview.families.find((r) => r.family.words[0].word === "loud")
        .blockers.length > 0,
    );
    const publications = [];
    for (const base of bases) {
      if (base === "loud")
        await stageComparativeWorkbookDraft(
          db,
          actor,
          loudBundle,
          skill,
          loudBase.senseId,
          loudChoices,
        );
      publications.push(await publish(db, actor, skill, base));
      console.log("Published disposable family " + base);
    }
    for (const base of bases)
      assert(
        (await publish(db, actor, skill, base)).alreadyPublished,
        "retry must be a no-op",
      );
    const retainedBefore = await loadReviewedMeaningBundles(
      db,
      review.families
        .filter((r) => bases.includes(r.family.words[0].word))
        .flatMap((r) => r.selected.map((w) => w.id)),
    );
    const activeRetry = await importReviewedMultiSenseCsv({}, form);
    assert(
      !activeRetry.error && !activeRetry.issues?.length,
      JSON.stringify(activeRetry),
    );
    const retainedAfter = await loadReviewedMeaningBundles(
      db,
      retainedBefore.map((w) => w.wordId),
    );
    assert.deepEqual(
      retainedAfter.map((w) => [w.wordId, w.sourceSenseReviewedAt]).sort(),
      retainedBefore.map((w) => [w.wordId, w.sourceSenseReviewedAt]).sort(),
      "Unchanged Active import must reuse shared approvals",
    );
    for (const base of bases)
      assert((await publish(db, actor, skill, base)).alreadyPublished);
    for (const base of bases) {
      const item = review.families.find((r) => r.family.words[0].word === base)
        .selected[0];
      const [bundle] = await loadReviewedMeaningBundles(db, [item.id]);
      const prior = (await loadComparativeDrafts(db, skill)).find(
        (d) => d.canonical_word_id === item.id,
      );
      const legacyChoices = {
        ...prior.payload.routeContents[0].content.comparison,
      };
      delete legacyChoices.comparison_paired_sentence_est_first;
      assert.equal(
        await stageComparativeWorkbookDraft(
          db,
          actor,
          bundle,
          skill,
          item.senseId,
          legacyChoices,
          {
            age_band: prior.payload.ageBand,
            frequency_band: prior.payload.frequencyBand,
            complexity_band: prior.payload.complexityBand,
            has_schwa: prior.payload.metadata.has_schwa ? "Yes" : "No",
          },
        ),
        prior.id,
        "Old workbook choices must retain the approved reverse context and draft identity",
      );
    }
    const rolledBack = await db.rpc("rollback_teaching_dictionary_launch_v2", {
      p_launch: publications[1].launchId,
      p_actor: actor,
      p_reason: "Disposable rollback/republish proof",
    });
    assert(!rolledBack.error, JSON.stringify(rolledBack.error));
    await publish(db, actor, skill, "loud");
    assert((await publish(db, actor, skill, "loud")).alreadyPublished);
    const pool =
      await require("../lib/adle/inflection/readiness-loader").loadComparativeSelectionPool(
        { client: db, environmentKey: "staging", microSkillKey: skill },
      );
    assert.equal(pool.status, "ready");
    assert.equal(pool.selectableFamilies.length, 2);
    assert(pool.selectableFamilies.every((f) => f.words.every((w) => w.facts)));
    const clever = pool.selectableFamilies.find(
      (f) => f.words[0].word === "clever",
    );
    assert.equal(clever.lexicalVerification.oneSyllable, false);
    console.log(
      "Publication, retry and canonical pool passed; starting Finish",
    );
    const finish =
      await require("./helpers/completed-dictionary-staging/finish.cjs").finish(
        {
          db,
          sql,
          actor,
          skill,
          wordIds: [
            clever.words[1].canonicalWordId,
            clever.words[2].canonicalWordId,
          ],
          targetLimit: 2,
        },
      );
    const report = {
      passed: true,
      actualWorkbook: true,
      partialUploadResume: true,
      sameLocalSenseIdAcrossWords: true,
      blockedOtherFamilyRetained: true,
      unchangedActiveImport: true,
      oldWorkbookRetainsReverseContext: true,
      originalFileRetry: true,
      rollbackRepublish: true,
      actualImporter: true,
      newFamilyPublication: true,
      canonicalTargetAndPractice: true,
      multisyllable: true,
      sameFamilyTwoTargets: true,
      publishRetry: true,
      finish,
      transactionRolledBack: true,
    };
    fs.mkdirSync("outputs/comparative-canonical-20261215", { recursive: true });
    fs.writeFileSync(
      "outputs/comparative-canonical-20261215/staging-proof.json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report));
  } finally {
    await sql.query("rollback");
    await sql.end();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
