// Read-only comparison against a frozen pre-change staging inventory.
// Every compared skill must use nonempty fixed synthetic learner evidence.
const fs = require("fs"),
  a = require("assert/strict"),
  { Client } = require("pg"),
  { createHash } = require("crypto");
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
const baselinePath = process.argv[2],
  outputPath = process.argv[3],
  environment = "staging";
a(
  baselinePath && outputPath,
  "Supply a frozen baseline inventory and a JSON report path",
);
const pg = new Client({
    connectionString: process.env.SUPABASE_STAGING_DB_URL,
    options: "-c default_transaction_read_only=on",
  }),
  q = async (sql) => (await pg.query(sql)).rows,
  hash = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
require("tsx/cjs");
(async () => {
  await pg.connect();
  try {
    await q("begin isolation level repeatable read read only");
    const input = {
        words: await q(
          "select id,normalised_word,source_sheet from canonical_teaching_dictionary_words where row_status='active' order by id",
        ),
        canonicalFamilies: await q(
          "select id,decision_status,canonical_base_word_id from canonical_teaching_dictionary_base_family_registry order by id",
        ),
        canonicalMembers: await q(
          "select canonical_family_id,canonical_word_id,source_family_keys from canonical_teaching_dictionary_base_family_registry_members order by canonical_family_id,canonical_word_id",
        ),
        legacyFamilies: await q(
          "select base_family_key,micro_skill_key,row_status,review_status from canonical_teaching_dictionary_base_word_families order by id",
        ),
        compoundFacts: await q(
          "select canonical_word_id,micro_skill_key,first_word,second_word,assignment_eligible,row_status,review_status from canonical_teaching_dictionary_compound_facts order by id",
        ),
        morphology: await q(
          "select canonical_word_id,morphology_parts,analysis_status,row_status,review_status from canonical_teaching_dictionary_word_morphology order by id",
        ),
      },
      skills = (
        await q(
          "select distinct micro_skill_key from teaching_dictionary_effective_lesson_sense_bindings order by micro_skill_key",
        )
      ).map((r) => r.micro_skill_key);
    await q("rollback");
    const { deriveV2WordGroups, dictionaryWordForV2Groups } = require("../lib/adle/proficiency/v2-groups"),
      { calculateProficiencyV2 } = require("../lib/adle/proficiency/v2");
    input.words = input.words.map(word => dictionaryWordForV2Groups(word, environment));
    const current = deriveV2WordGroups(input);
    const prior = JSON.parse(fs.readFileSync(baselinePath)),
      before = deriveV2WordGroups(prior.input),
      diff = [];
    a.deepEqual(skills, prior.skills);
    for (const skill of skills)
      for (const w of prior.input.words) {
        const old = before.forSkill(w.id, skill),
          now = current.forSkill(w.id, skill);
        if (JSON.stringify(old) !== JSON.stringify(now))
          diff.push({ word: w.normalisedWord, skill, before: old, after: now });
      }
    const bindings = await q(
      "select canonical_word_id,micro_skill_key,environment_key from teaching_dictionary_effective_lesson_sense_bindings where environment_key='staging'",
    );
    const comparisons = [];
    for (const skill of skills) {
      const bound = bindings
          .filter(
            (b) =>
              b.environment_key === environment && b.micro_skill_key === skill,
          )
          .map((b) => b.canonical_word_id)
          .filter((id) => prior.input.words.some((w) => w.id === id)),
        ids = new Set(
          (bound.length ? bound : prior.input.words.map((w) => w.id)).slice(
            0,
            6,
          ),
        );
      a(ids.size > 0, "No representative evidence words for " + skill);
      const assess = (groups) => {
        const evidence = [...ids].flatMap((id) =>
          ["2026-11-01", "2026-11-15", "2026-12-15"].map((date, i) => ({
            eventId: skill + ":" + id + ":" + date,
            wordId: id,
            groupKey: groups.forSkill(id, skill).key,
            occurredOn: date,
            polarity: "positive",
            environment: [
              "CONTROLLED_LESSON",
              "ISOLATED_RETRIEVAL",
              "CONTEXTUAL_TRANSFER",
            ][i],
            challengeKey: "unchanged-evidence",
            sourceKind: "controlled_fixture",
          })),
        );
        return calculateProficiencyV2({
          learnerId: "read-only-comparison",
          skillKey: skill,
          familyKey: skill.startsWith("D4_INF") ? "D4_INF" : "D4_MOR",
          asOf: "2026-12-31",
          requiredGroupKeys: [...new Set(evidence.map((e) => e.groupKey))],
          evidence,
          unscoredCount: 0,
          unresolvedGroupCount: 0,
          relationshipFingerprint: "same-frozen-evidence",
          evidenceFingerprint: hash(evidence),
          groupFingerprint: "same-checked-original-groups",
        });
      };
      a.deepEqual(assess(current), assess(before));
      comparisons.push({
        skill,
        unchanged: true,
        representativeWords: ids.size,
        evidenceEvents: ids.size * 3,
        evidenceSource: bound.length
          ? "Existing staged lesson words; fixed synthetic evidence"
          : "Existing dictionary words; fixed synthetic evidence",
      });
    }
    const receipt = {
      passed: diff.length === 0,
      environment,
      originalWordSkillGroups: prior.input.words.length * skills.length,
      newWords: input.words.length - prior.input.words.length,
      changedGroups: diff,
      comparisons,
    };
    fs.writeFileSync(outputPath, JSON.stringify(receipt, null, 2));
    a.deepEqual(diff, [], "Existing levelling group changed");
    console.log({ ...receipt, changedGroups: diff.length });
  } finally {
    await pg.end();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
