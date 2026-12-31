const fs = require("fs"),
  a = require("assert/strict"),
  { randomUUID } = require("crypto");
module.exports = async function checkCoreFamilies({
  q,
  db,
  actor,
  dir,
  reports,
}) {
  const plain = (x) => JSON.parse(JSON.stringify(x));
  const originalEvents = plain(
    await q(
      "select * from teaching_dictionary_sense_family_membership_events order by id",
    ),
  );
  async function rejected(sql, params, code) {
    await q("savepoint negative");
    let error;
    try {
      await q(sql, params);
    } catch (e) {
      error = e.message;
    }
    await q("rollback to negative");
    a(error?.includes(code), JSON.stringify({ expected: code, error }));
  }
  const {
      approvedWorkbookFamily,
      createWorkbookFamily,
    } = require("../../../lib/teaching-dictionary-manager/workbook-family-resolution"),
    {
      createSenseFreeBaseFamily,
    } = require("../../../app/(authenticated)/admin/teaching-dictionary/sense-morphology-actions"),
    {
      loadManagedFamilyIndex,
      loadManagedFamilyDetail,
    } = require("../../../lib/teaching-dictionary-manager/family-management");
  process.env.ADLE_FAMILY_MANAGEMENT = "enabled";
  const saves = [];
  for (const c of reports) {
    for (const key of c.sourceKeys) {
      const family = await approvedWorkbookFamily(db, key);
      a.equal(family.key, c.familyKey);
      a.equal(family.coreMeaning, c.summary);
    }
    const families = (await loadManagedFamilyIndex(db)).filter(
      (f) => f.base_lemma === c.word && f.is_current_family,
    );
    a.equal(families.length, 1);
    a.equal(families[0].core_meaning, c.summary);
    const detail = await loadManagedFamilyDetail(db, "staging", c.familyKey);
    a(detail.members.length > 0);
    for (const sense of c.senses) {
      a.equal(
        (
          await q(
            "select resolve_reviewed_family_identity_v1($1,$2,'free_base') family",
            [c.wordId, sense],
          )
        )[0].family,
        c.familyKey,
      );
      await q("savepoint saved");
      const row = (
          await q(
            "select * from teaching_dictionary_current_sense_morphology where canonical_word_id=$1 and sense_id=$2",
            [c.wordId, sense],
          )
        )[0],
        part = row.morphology_parts.find(
          (p) => p.kind === "base" && p.sourceText === c.word,
        );
      const r = await createSenseFreeBaseFamily({
        wordId: c.wordId,
        senseId: sense,
        componentPartId: part.id,
      });
      a(r.ok, JSON.stringify(r));
      const w = await createWorkbookFamily(
        db,
        actor,
        c.word,
        sense,
        c.word === "cream" ? null : "verb",
      );
      a.equal(w.key, c.familyKey);
      a.equal(
        (
          await q(
            "select count(distinct family_key)::int n from teaching_dictionary_families_with_current_meaning where canonical_base_word_id=$1 and is_current_family",
            [c.wordId],
          )
        )[0].n,
        1,
      );
      await q("rollback to saved");
      saves.push({
        word: c.word,
        sense,
        individualSave: true,
        workbookCreateAndRetry: true,
        family: c.familyKey,
      });
    }
  }
  const apply = reports.find((c) => c.word === "apply");
  await rejected(
    "select resolve_reviewed_family_identity_v1($1,$2,'bound_root')",
    [apply.wordId, apply.senses[0]],
    "FAMILY_IDENTITY_KIND_CONFLICT",
  );
  await q("savepoint changed");
  const [set] = await q(
    "select * from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1",
    [apply.wordId],
  );
  const changed = plain(set.sense_set);
  changed.senses.find((s) => s.id === apply.senses[0]).definition +=
    " QA changed facts.";
  await q(
    "update teaching_dictionary_reviewed_sense_sets set sense_set=$2 where canonical_word_id=$1",
    [apply.wordId, JSON.stringify(changed)],
  );
  await rejected(
    "select resolve_reviewed_family_identity_v1($1,$2,'free_base')",
    [apply.wordId, apply.senses[0]],
    "CORE_FAMILY_MEANING_REVIEW_REQUIRED",
  );
  await q("rollback to changed");
  await q("savepoint unrelated");
  const unrelated = plain(set.sense_set);
  const novel = {
    ...unrelated.senses[0],
    id: "qa-unrelated-homonym",
    definition: "An unrelated homonym, used only to test the review boundary.",
  };
  unrelated.senses.push(novel);
  await q(
    "update teaching_dictionary_reviewed_sense_sets set sense_set=$2 where canonical_word_id=$1",
    [apply.wordId, JSON.stringify(unrelated)],
  );
  await rejected(
    "select resolve_reviewed_family_identity_v1($1,$2,'free_base')",
    [apply.wordId, novel.id],
    "CORE_FAMILY_MEANING_REVIEW_REQUIRED",
  );
  const independentKey = "apply_verb_qa_unrelated_homonym_base_family";
  await q(
    `insert into canonical_teaching_dictionary_lexical_base_families select(jsonb_populate_record(null::canonical_teaching_dictionary_lexical_base_families,to_jsonb(f)||jsonb_build_object('family_key',$2::text,'revision',1,'canonical_base_sense_id',$3::text,'base_meaning',$4::text,'source_reference','Disposable independent-homonym guard proof'))).* from canonical_teaching_dictionary_lexical_base_families f where f.family_key=$1 and f.revision=$5`,
    [
      apply.familyKey,
      independentKey,
      novel.id,
      novel.definition,
      apply.revision,
    ],
  );
  a.equal(
    (
      await q(
        "select resolve_reviewed_family_identity_v1($1,$2,'free_base') family",
        [apply.wordId, novel.id],
      )
    )[0].family,
    independentKey,
    "An approved independent homonym was captured by the core",
  );

  await q("rollback to unrelated");

  await q("savepoint related");
  const prod = JSON.parse(
      fs.readFileSync(dir + "production-inventory.private.json"),
    ),
    sourceWord = prod.words.find((w) => w.normalised_word === "apply"),
    sourceSet = prod.sets.find(
      (s) => s.canonical_word_id === sourceWord.id,
    ).sense_set,
    extra = sourceSet.senses.find((s) => s.id === "review"),
    sourceMorph = prod.morph.find(
      (m) => m.canonical_word_id === sourceWord.id && m.sense_id === extra.id,
    ),
    expanded = plain(set.sense_set);
  a(!expanded.senses.some((s) => s.id === extra.id));
  expanded.senses.push(extra);
  const pronunciation = sourceSet.pronunciations.find(
    (p) => p.id === extra.pronunciationId,
  );
  if (!expanded.pronunciations.some((p) => p.id === pronunciation.id))
    expanded.pronunciations.push(pronunciation);
  await q(
    "select review_teaching_dictionary_multi_sense_csv($1,$2,$3,$4,$5,$6,$7)",
    [
      randomUUID(),
      apply.wordId,
      (
        await q(
          "select reviewed_at::text token from teaching_dictionary_reviewed_sense_sets where canonical_word_id=$1",
          [apply.wordId],
        )
      )[0].token,
      JSON.stringify(expanded),
      JSON.stringify([
        {
          senseId: extra.id,
          parts: sourceMorph.morphology_parts,
          joins: sourceMorph.morphology_joins,
          transformations: sourceMorph.morphology_transformations,
          wordSum: sourceMorph.word_sum,
          requestedSkillKeys: [],
        },
      ]),
      actor,
      "QA mirror of the existing approved Production Apply review meaning; rolled back",
    ],
  );
  const oldCore = (
    await q(
      "select * from teaching_dictionary_current_core_families where family_key=$1",
      [apply.familyKey],
    )
  )[0];
  await q(
    "select review_teaching_dictionary_core_family_v1($1,$2,$3,$4,$5,$6,$7)",
    [
      apply.familyKey,
      apply.revision,
      apply.summary,
      [...apply.senses, extra.id],
      actor,
      "Explicit related-meaning review proof; rolled back",
      oldCore.id,
    ],
  );
  a.equal(
    (await createWorkbookFamily(db, actor, "apply", extra.id, "verb")).key,
    apply.familyKey,
  );
  for (const key of apply.sourceKeys)
    a.equal((await approvedWorkbookFamily(db, key)).key, apply.familyKey);
  saves.push({
    word: "apply",
    sense: extra.id,
    explicitAdditionalRelatedReview: true,
    family: apply.familyKey,
  });
  await q("rollback to related");

  const removable = (
    await q(
      "select r.* from teaching_dictionary_reviewed_family_relationships_v1(array(select id from canonical_teaching_dictionary_words where normalised_word='operation')) r where r.relationship_kind='derived' and r.family_key<>r.canonical_family_key order by r.id limit 1",
    )
  )[0];
  a(removable);
  await q("savepoint remove");
  const {
      removeManagedFamilyMemberAsActor,
    } = require("../../../lib/teaching-dictionary-manager/family-management-removal"),
    request = randomUUID(),
    removed = await removeManagedFamilyMemberAsActor(db, actor, {
      wordId: removable.canonical_word_id,
      membershipId: removable.id,
      requestId: request,
    });
  a(removed.ok, JSON.stringify(removed));
  a(
    (
      await removeManagedFamilyMemberAsActor(db, actor, {
        wordId: removable.canonical_word_id,
        membershipId: removable.id,
        requestId: request,
      })
    ).ok,
  );
  const remaining = await q(
    "select * from teaching_dictionary_reviewed_family_relationships_v1($1)",
    [[removable.canonical_word_id]],
  );
  a(!remaining.some((l) => l.id === removable.id));
  a(remaining.some((l) => l.sense_id !== removable.sense_id));
  await q("rollback to remove");
  await q("savepoint workbook");
  const {
      loadReviewedMeaningBundles,
    } = require("../../../lib/teaching-dictionary-manager/multi-sense-export"),
    {
      buildReviewWorkbook,
    } = require("../../../lib/teaching-dictionary-manager/review-workbook"),
    {
      importReviewedMultiSenseAsActor,
    } = require("../../../lib/teaching-dictionary-manager/multi-sense-import-service"),
    wordIds = (
      await q(
        "select id from canonical_teaching_dictionary_words where normalised_word=any($1) and row_status='active' and dialect_code='en-GB'",
        [
          [
            "apply",
            "applied",
            "applicable",
            "operate",
            "operation",
            "co-operate",
            "cream",
            "ice cream",
          ],
        ],
      )
    ).map((w) => w.id),
    bundles = await loadReviewedMeaningBundles(db, wordIds),
    families = new Map(
      reports.map((c) => [c.word, [c.word + " | " + c.familyKey]]),
    ),
    skill = "D4_MOR_BASE_WORDS_IDENTIFY_BASE",
    bytes = await buildReviewWorkbook({
      skill,
      title: "Shared core families: complete Dictionary support batch",
      bundles,
      supportingWordKeys: new Set(wordIds),
      notes: new Map(),
      families,
    });
  fs.mkdirSync(dir + "workbooks", { recursive: true });
  fs.writeFileSync(dir + "workbooks/core-families-full-support.xlsx", bytes);
  const form = new FormData();
  form.set("workbook_skill", skill);
  form.set(
    "review_workbook",
    new File([bytes], "core-families-full-support.xlsx"),
  );
  const uploads = [];
  for (let n = 0; n < 2; n++) {
    const r = await importReviewedMultiSenseAsActor(actor, form);
    a(!r.error, JSON.stringify(r));
    for (const key of ["issues", "conflicts", "familyTasks"])
      a.equal(r[key]?.length ?? 0, 0, JSON.stringify(r));
    uploads.push({ words: r.words, meanings: r.workbookSummary.meaningRows });
  }
  a.deepEqual(
    plain(
      await q(
        "select * from teaching_dictionary_sense_family_membership_events order by id",
      ),
    ),
    originalEvents,
    "Workbook reimport created redundant approvals",
  );
  await q("rollback to workbook");

  a.deepEqual(
    plain(
      await q(
        "select * from teaching_dictionary_sense_family_membership_events order by id",
      ),
    ),
    originalEvents,
  );
  for (const c of reports) {
    const view = await q(
        "select * from teaching_dictionary_current_sense_family_memberships where canonical_word_id=any($1) order by id",
        [[c.wordId]],
      ),
      rpc = await q(
        "select * from teaching_dictionary_spelling_family_memberships_v1($1,null) order by id",
        [[c.wordId]],
      );
    a.deepEqual(
      plain(rpc),
      plain(view),
      "Shared projection diverged from SQL view",
    );
  }
  const ice = (
      await q(
        "select id from canonical_teaching_dictionary_words where normalised_word='ice cream' and row_status='active' and dialect_code='en-GB'",
      )
    )[0],
    iceLinks = await q(
      "select * from teaching_dictionary_current_sense_family_memberships where canonical_word_id=$1",
      [ice.id],
    );
  a(iceLinks.some((l) => l.family_key === "cream_noun_base_family"));
  a(iceLinks.some((l) => l.family_key.startsWith("ice_noun_")));
  return {
    saves,
    historyKeys: reports.map((c) => ({
      word: c.word,
      keys: c.sourceKeys,
      canonical: c.familyKey,
    })),
    originalApprovalEventsUnchanged: true,
    unrelatedHomonymAndRootBlocked: true,
    changedFactsRequireReview: true,
    separateIceComponentPreserved: true,
    exactRemovalAndRetryPreservedOtherMeanings: true,
    fullWorkbookImports: uploads,
  };
};
