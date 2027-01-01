const a = require("assert/strict"),
  plain = (x) => JSON.parse(JSON.stringify(x));
const protectedTables = [
  "canonical_teaching_dictionary_base_family_registry",
  "canonical_teaching_dictionary_base_family_registry_members",
  "canonical_teaching_dictionary_base_family_registry_aliases",
  "canonical_teaching_dictionary_word_support",
  "canonical_teaching_dictionary_prefix_members",
  "canonical_teaching_dictionary_suffix_members",
  "canonical_teaching_dictionary_base_word_families",
  "canonical_teaching_dictionary_compound_facts",
  "teaching_dictionary_effective_lesson_sense_bindings",
  "teaching_dictionary_current_candidate_decisions",
  "teaching_dictionary_manager_drafts",
  "teaching_dictionary_route_content_versions",
  "teaching_dictionary_grammatical_family_links",
  "teaching_dictionary_pair_latest_decisions",
];
async function capture(q) {
  const protectedData = {};
  for (const table of protectedTables)
    protectedData[table] = (
      await q(
        `select count(*)::int count,md5(coalesce(string_agg(row_to_json(t)::text,'' order by row_to_json(t)::text),'')) hash from ${table} t`,
      )
    )[0];
  const learner = {};
  for (const table of [
    "adle_assignment_attempt_events",
    "adle_assignment_attempt_event_routes",
    "adle_learning_items",
    "adle_taught_word_history",
    "adle_review_schedule_words",
    "adle_child_learning_reflections",
    "child_word_treasure_events",
  ])
    learner[table] = (
      await q(
        `select count(*)::int count,md5(coalesce(string_agg(row_to_json(t)::text,'' order by row_to_json(t)::text),'')) hash from ${table} t`,
      )
    )[0];
  const facts = {};
  for (const table of [
    "canonical_teaching_dictionary_words",
    "canonical_teaching_dictionary_word_metadata",
    "canonical_teaching_dictionary_word_morphology",
    "canonical_teaching_dictionary_dictation_sentences",
    "canonical_teaching_dictionary_lexical_base_families",
    "canonical_teaching_dictionary_lexical_base_family_members",
    "teaching_dictionary_reviewed_sense_sets",
    "teaching_dictionary_current_sense_morphology",
    "teaching_dictionary_current_sense_family_memberships",
    "teaching_dictionary_sense_family_membership_events",
  ])
    facts[table] = await q("select * from " + table);
  return plain({
    protectedData,
    learner,
    facts,
    heads: await q(
      "select h.*,adle_route_activation_revision_is_current_v2(r.id,r.release_manifest_id,r.release_manifest_sha256,r.dependency_fingerprint) current from adle_route_activation_heads h join adle_route_activation_revisions r on r.id=h.current_revision_id where h.environment_key='production' order by h.route_id,h.route_version,h.micro_skill_key",
    ),
    snapshots: await q(
      "select id,md5(coalesce(compiled_lesson_snapshot::text,'')) hash from daily_assignments order by id",
    ),
  });
}
function identity(table, r) {
  if (table === "canonical_teaching_dictionary_lexical_base_families")
    return r.family_key + "@" + r.revision;
  if (table === "canonical_teaching_dictionary_lexical_base_family_members")
    return r.family_key + "@" + r.revision + ":" + r.canonical_word_id;
  if (table === "teaching_dictionary_reviewed_sense_sets")
    return r.canonical_word_id;
  return r.id;
}
function preserve(before, after, cases = []) {
  for (const key of ["protectedData", "learner", "heads", "snapshots"])
    a.deepEqual(after[key], before[key], key + " changed");
  const mappings = new Map(
    cases.flatMap((c) => c.sourceKeys.map((k) => [k, c])),
  );
  for (const [table, rows] of Object.entries(before.facts)) {
    const now = new Map(after.facts[table].map((r) => [identity(table, r), r]));
    for (const old of rows) {
      const expected = plain(old);
      if (
        table === "teaching_dictionary_current_sense_family_memberships" &&
        mappings.has(old.family_key)
      ) {
        const c = mappings.get(old.family_key);
        expected.family_key = c.familyKey;
        expected.current_family_revision = c.revision;
      }
      a.deepEqual(
        now.get(identity(table, old)),
        expected,
        "Existing " + table + " record " + identity(table, old) + " changed",
      );
    }
  }
  return {
    allExistingFactsAndApprovalIdsPreserved: true,
    wordSkillAndGroupMappingsPreserved: true,
    learnerEvidencePreserved: true,
    existingReleaseCurrentnessPreserved: true,
    savedSnapshots: after.snapshots.length,
    releaseHeads: after.heads.length,
  };
}
module.exports = { capture, preserve };
