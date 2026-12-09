/* eslint-disable @typescript-eslint/no-require-imports -- rollback-only proof of native publisher and completion actions. */
const assert = require("node:assert/strict");

exports.prove = async ({ db, sql, actor, skill, profile, assignmentId, form, wordIds, importReviewedMultiSenseCsv }) => {
  // Finish deliberately installs authenticated learner claims in this shared
  // SQL transaction. Admin publication/rollback uses the service client in the
  // application, so restore that caller before exercising its guarded RPC.
  await sql.query("select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','service_role',true),set_config('request.jwt.claims',$1,true)",
    [JSON.stringify({ role: "service_role" })]);
  const before = (await sql.query("select status,compiled_lesson_snapshot from daily_assignments where id=$1", [assignmentId])).rows[0];
  const launches = (await sql.query("select id from teaching_dictionary_lesson_launches where micro_skill_key=$1 and published_profile_id=$2", [skill, profile.governance.profileId])).rows;
  assert.equal(launches.length, 1);
  const rollback = await db.rpc("rollback_teaching_dictionary_launch_v2", {
    p_launch: launches[0].id, p_actor: actor, p_reason: "Disposable suffix curriculum rollback and republish proof",
  });
  assert(!rollback.error, JSON.stringify(rollback.error));
  const { loadDynamicSuffixProfiles } = require("../../../lib/adle/morphology/dynamic-suffix-profile-loader");
  const afterRollback = await loadDynamicSuffixProfiles(db, "00000000-0000-4000-8000-000000000001", { microSkillKeys: [skill], allowStagingProfiles: true });
  assert(!afterRollback.profiles[0] || wordIds.every(id => !afterRollback.profiles[0].wordsByCanonicalId.has(id)), "Rolled-back words must leave the selectable pool");
  const imported = await importReviewedMultiSenseCsv({}, form);
  assert(!imported.error && !imported.issues?.length, JSON.stringify(imported));
  const { loadAbleIbleReview } = require("../../../lib/teaching-dictionary-manager/able-ible-review");
  const review = await loadAbleIbleReview(db, skill);
  assert.equal(review.lesson.status, "ready_to_launch", JSON.stringify(review.lesson.blockers));
  const publish = new FormData();
  publish.set("skill", skill);
  publish.set("fingerprint", review.lesson.preflightFingerprint);
  try {
    await require("../../../app/(authenticated)/admin/teaching-dictionary/lesson-updates/able-ible-actions").publishAbleIbleLesson(publish);
    assert.fail("Publish must redirect");
  } catch (error) { assert(error.fixtureRedirect?.includes("published=1"), error.fixtureRedirect ?? error.stack); }
  const active = await loadDynamicSuffixProfiles(db, "00000000-0000-4000-8000-000000000001", { microSkillKeys: [skill], allowStagingProfiles: true });
  assert(wordIds.every(id => active.profiles[0]?.wordsByCanonicalId.has(id)), "Republished words must return to the selectable pool");
  assert.deepEqual((await sql.query("select status,compiled_lesson_snapshot from daily_assignments where id=$1", [assignmentId])).rows[0], before, "Rollback/republish must not change an already generated lesson");
  const finish = await require("./finish.cjs").finish({ db, sql, actor, skill, wordIds });
  return { actualRollbackRpc: true, restoredPreviousPool: true, actualRepublishAction: true,
    historicalSnapshotUnchanged: true, republishedFinishRetryReload: finish };
};
