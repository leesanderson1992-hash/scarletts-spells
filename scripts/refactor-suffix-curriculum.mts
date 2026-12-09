/** Default is a complete staging rollback proof. Production requires an explicit
 * exact-candidate authority manifest and --apply. Never
 * rewrites issued lessons, attempts, word facts, approvals or reward ledgers. */
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { SUFFIX_CURRICULUM, SUFFIX_CURRICULUM_VERSION as VERSION, SUFFIX_SKILL_SUCCESSORS } from "../lib/adle/morphology/suffix-curriculum";
import { LEGACY_SUFFIX_PROFILE_KEYS } from "../lib/adle/morphology/dynamic-suffix-profile-keys";
import { fingerprintSnapshotValue } from "../lib/adle/composable-lesson/canonical-fingerprint";
import { mergeSuffixLevelInputs } from "../lib/adle/morphology/suffix-skill-levels";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- versioned database rows are copied without discarding fields.
type Row = Record<string, any>; // Database schema is audited before mutations.
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const apply = process.argv.includes("--apply");
const proofFixtures = process.argv.includes("--proof-fixtures");
assert(!apply || !proofFixtures, "Synthetic migration fixtures must always roll back");
const production = process.argv.includes("--production");
const environment = production ? "production" : "staging";
const option = (name: string) => process.argv.find(arg => arg.startsWith(name + "="))?.slice(name.length + 1);
const bootstrapOnly = process.argv.includes("--bootstrap-only");
const requestedKeys = option("--skills")?.split(",").filter(Boolean);
assert(!bootstrapOnly || !requestedKeys, "Review bootstrap cannot activate lessons");
assert(!requestedKeys || requestedKeys.every(key => SUFFIX_CURRICULUM.some(skill => skill.key === key)), "Unknown activation skill");
const curriculum = SUFFIX_CURRICULUM.filter(skill => !requestedKeys || requestedKeys.includes(skill.key));
if (!bootstrapOnly) process.env.ADLE_SUFFIX_CURRICULUM_ACTIVE_SKILLS = curriculum.map(skill => skill.key).join(",");
const sourceSha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (production) {
  assert(apply && !proofFixtures, "Production is never a rollback test; explicit --apply authority is required");
  const manifestPath = option("--authority-manifest");
  assert(manifestPath, "Production requires a task-specific authority manifest");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.kind, "owner-authorised-production-suffix-curriculum");
  assert.equal(manifest.candidateSha, sourceSha, "Authority must match this exact isolated candidate");
  assert.equal(manifest.projectRef, "wwohrqtunajrbwxyssjf");
  assert.equal(manifest.curriculumVersion, VERSION);
  assert.equal(manifest.productionDataMigrationApproved, true);
  assert.equal(manifest.rolloutStage, bootstrapOnly ? "review-bootstrap" : "lesson-activation");
  if (!bootstrapOnly) {
    assert(requestedKeys?.length, "Production activation must name its reviewed lessons");
    assert.deepEqual([...manifest.skills].sort(), [...requestedKeys].sort());
  }
  assert(typeof manifest.ownerApprovalReference === "string" && manifest.ownerApprovalReference.trim());
  assert.equal(execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim(), "", "Production migration source must be clean");
}
const url = production ? process.env.SUPABASE_PRODUCTION_DB_URL_POOLER_SHARED : process.env.SUPABASE_STAGING_DB_URL;
const projectRef = production ? "wwohrqtunajrbwxyssjf" : "qkpjbajicacbrphthibk";
assert(url && new URL(url).username.includes(projectRef), "Explicit matching migration database required");
const migrationActor = production ? process.env.SUFFIX_MIGRATION_PRODUCTION_ACTOR_ID : process.env.STAGING_ADMIN_USER_ID;
if (production) assert(migrationActor && /^[0-9a-f-]{36}$/.test(migrationActor), "Production migration requires its authorised admin actor");
const directory = option("--output") ?? "outputs/suffix-curriculum-20261205";
assert(/^outputs\/[a-zA-Z0-9_/-]+$/.test(directory) && !directory.includes(".."));
const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10000, statement_timeout: 20000 });
const counts: Record<string, number> = {};
const newKeys = curriculum.map(skill => skill.key);
const oldKeys = Object.keys(SUFFIX_SKILL_SUCCESSORS).filter(key => newKeys.includes(SUFFIX_SKILL_SUCCESSORS[key]));

async function receipt(table: string, before: Row, after: Row) {
  await db.query(`insert into adle_suffix_skill_merge_receipts(curriculum_version,entity_table,entity_id,before_row,after_row)
    values($1,$2,$3,$4,$5) on conflict(curriculum_version,entity_table,entity_id) do update set after_row=excluded.after_row`, [VERSION, table, after.id, before, after]);
  counts[table] = (counts[table] ?? 0) + 1;
}
async function save(table: string, before: Row, after: Row, insert = false) {
  assert(["micro_skill_catalog", "canonical_teaching_dictionary_import_batches", "canonical_teaching_dictionary_suffix_profiles",
    "canonical_teaching_dictionary_suffix_members", "spelling_canonical_mappings", "adle_learning_items",
    "adle_learning_item_sources", "learning_items", "adle_canonical_intake_candidates",
    "canonical_teaching_dictionary_skill_level_allocation"].includes(table));
  if (insert) {
    await db.query(`insert into ${table} select (jsonb_populate_record(null::${table},$1::jsonb)).*`, [after]);
  } else {
    const columns = Object.keys(after).filter(key => key !== "id" && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    if (!columns.length) return;
    assert(columns.every(key => /^[a-z_]+$/.test(key)));
    await db.query(`update ${table} set ${columns.map(key => `${key}=r.${key}`).join(",")} from jsonb_populate_record(null::${table},$1::jsonb) r where ${table}.id=r.id`, [after]);
  }
  await receipt(table, before, after);
}

await db.connect();
try {
  await db.query("begin isolation level serializable");
  await db.query("set local lock_timeout='5s'");
  await db.query("select pg_advisory_xact_lock(hashtext($1))", [VERSION]);
  const initialWordIds = (await db.query(
    "select distinct m.canonical_word_id from canonical_teaching_dictionary_suffix_members m join canonical_teaching_dictionary_suffix_profiles p on p.id=m.suffix_profile_id where p.micro_skill_key=any($1)",
    [[...oldKeys, ...newKeys]],
  )).rows.map(row => row.canonical_word_id);
  const issuedIds = (await db.query(
    "select distinct daily_assignment_id from assignment_items where metadata->>'microSkillKey'=any($1)",
    [[...oldKeys, ...newKeys]],
  )).rows.map(row => row.daily_assignment_id);
  const preservation = async () => {
    const checks: Record<string, unknown> = {};
    for (const [table, column, ids] of [
      ["daily_assignments", "id", issuedIds], ["assignment_items", "daily_assignment_id", issuedIds],
      ["adle_assignment_attempt_events", "daily_assignment_id", issuedIds],
      ["adle_child_learning_reflections", "daily_assignment_id", issuedIds],
      ["adle_specialist_stage_checkpoints", "daily_assignment_id", issuedIds],
      ["canonical_teaching_dictionary_words", "id", initialWordIds],
      ["teaching_dictionary_reviewed_sense_sets", "canonical_word_id", initialWordIds],
      ["teaching_dictionary_current_sense_morphology", "canonical_word_id", initialWordIds],
      ["teaching_dictionary_current_sense_family_memberships", "canonical_word_id", initialWordIds],
      ["canonical_teaching_dictionary_word_metadata", "canonical_word_id", initialWordIds],
      ["canonical_teaching_dictionary_word_banding", "canonical_word_id", initialWordIds],
      ["canonical_teaching_dictionary_banding_overrides", "canonical_word_id", initialWordIds],
    ] as const) {
      checks[table] = (await db.query(
        `select count(*)::int count, md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by to_jsonb(t)::text),'')) digest from ${table} t where ${column}=any($1)`, [ids],
      )).rows[0];
    }
    return checks;
  };
  const preservedBefore = await preservation();
  const reviewPreservation = async () => {
    const result: Record<string, unknown> = {};
    for (const table of ["spelling_canonical_mappings", "adle_learning_items", "adle_learning_item_sources", "learning_items", "adle_canonical_intake_candidates", "adle_canonical_intake_candidate_demands", "adle_canonical_intake_demands", "canonical_teaching_dictionary_skill_level_allocation"])
      result[table] = (await db.query(`select count(*)::int count,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' order by to_jsonb(t)::text),'')) digest from ${table} t`)).rows[0];
    return result;
  };
  const reviewBefore = bootstrapOnly ? await reviewPreservation() : undefined;
  // Prior reader installation is a prerequisite, never silently weakened.
  const prerequisite = await db.query("select to_regprocedure('public.launch_teaching_dictionary_canonical_suffix_v1(text,uuid[],uuid,text,text,uuid,jsonb,text)') present");
  if (!prerequisite.rows[0].present) await db.query(readFileSync("supabase/migrations/20261204160000_canonical_suffix_pool_launch.sql", "utf8").replace(/^begin;|commit;\s*$/g, ""));
  await db.query(readFileSync("supabase/migrations/20261205233000_suffix_curriculum_identity.sql", "utf8").replace(/^begin;|commit;\s*$/g, ""));
  await db.query(readFileSync("supabase/migrations/20261206010000_ment_meaning_choices.sql", "utf8").replace(/^begin;|commit;\s*$/g, ""));
  await db.query(readFileSync("supabase/migrations/20261209100000_ation_ion_meaning_choices.sql", "utf8").replace(/^begin;|commit;\s*$/g, ""));
  if (bootstrapOnly) {
    const pinsPath = option("--legacy-runtime-pins");
    assert(pinsPath, "Review bootstrap requires a capture of the current released native pools");
    const pins = JSON.parse(readFileSync(pinsPath, "utf8"));
    assert.equal(pins.environment, environment);
    assert(/^[0-9a-f]{40}$/.test(pins.sourceSha));
    assert.deepEqual(pins.pins.map((pin: Row) => pin.skill).sort(), [...LEGACY_SUFFIX_PROFILE_KEYS].sort());
    await db.query(readFileSync("supabase/migrations/20261208230000_suffix_review_first_runtime_pins.sql", "utf8").replace(/^begin;|commit;\s*$/g, ""));
    for (const pin of pins.pins) {
      assert.equal(fingerprintSnapshotValue(pin.profile), pin.snapshotHash);
      assert(!pin.profile || (pin.profile.microSkillKey === pin.skill && Array.isArray(pin.profile.wordsByCanonicalId)));
      assert(Array.isArray(pin.dictionaryReadyWordIds) && Array.isArray(pin.positiveWordIds));
      assert(pin.positiveWordIds.every((id: string) => pin.profile?.wordsByCanonicalId.some(([wordId]: [string,unknown]) => wordId === id)));
      const previous = (await db.query("select snapshot_hash,source_deployment_sha from adle_suffix_legacy_runtime_pins where environment_key=$1 and micro_skill_key=$2", [environment,pin.skill])).rows[0];
      if (previous) {
        assert.equal(previous.snapshot_hash, pin.snapshotHash, "An existing released pool must never be silently replaced");
        assert.equal(previous.source_deployment_sha, pins.sourceSha);
      } else await db.query(`insert into adle_suffix_legacy_runtime_pins(environment_key,micro_skill_key,source_deployment_sha,profile_snapshot,dictionary_ready_word_ids,positive_word_ids,snapshot_hash,captured_at) values($1,$2,$3,$4,$5,$6,$7,$8)`, [environment,pin.skill,pins.sourceSha, pin.profile,JSON.stringify(pin.dictionaryReadyWordIds),JSON.stringify(pin.positiveWordIds),pin.snapshotHash,pins.capturedAt]);
    }
  }
  if (production && !bootstrapOnly) {
    process.env.ADLE_SUFFIX_CURRICULUM_V2 = "enabled";
    process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT = environment;
    process.env.ADLE_CANONICAL_LESSON_REVALIDATION = "enabled";
    process.env.ADLE_CANONICAL_SUFFIX_REVALIDATION = "enabled";
    process.env.ADLE_CANONICAL_SUFFIX_REVALIDATION_SKILLS = newKeys.join(",");
    const require = createRequire(import.meta.url);
    const client = require("./helpers/completed-dictionary-staging/adapter.cjs").adapter(db);
    const {loadDynamicSuffixProfiles} = require("../lib/adle/morphology/dynamic-suffix-profile-loader");
    const prepared = await loadDynamicSuffixProfiles(client,"00000000-0000-4000-8000-000000000001",{microSkillKeys:newKeys,curriculumPreview:true});
    for (const key of newKeys) assert(prepared.profiles.some((profile: Row) => profile.microSkillKey === key && profile.productionEnabled && profile.wordsByCanonicalId.size >= 4), `Activation requires a published canonical pool and complete approved examples: ${key}`);
  }
  const template = (await db.query("select * from micro_skill_catalog where micro_skill_key='D4_MOR_SUFFIXES_MENT'")).rows[0];
  assert(template, "Missing existing suffix catalogue");
  const now = new Date().toISOString();
  for (const skill of curriculum) {
    const existing = (await db.query("select * from micro_skill_catalog where micro_skill_key=$1 for update", [skill.key])).rows[0];
    if (existing?.metadata?.suffix_curriculum_version === VERSION && existing.metadata.suffix_curriculum_hash === hash(skill)) continue;
    const next = { ...(existing ?? template), id: existing?.id ?? randomUUID(), micro_skill_key: skill.key,
      display_name: skill.goal, is_active: true, is_assignable: true, updated_at: now,
      metadata: { ...(existing?.metadata ?? {}), suffix_curriculum_version: VERSION, suffix_curriculum_hash: hash(skill),
        suggested_review_words: "suggestedWords" in skill ? skill.suggestedWords : [],
        teaching_point: skill.goal, spelling_patterns: skill.forms,
        prerequisites: "prerequisites" in skill ? skill.prerequisites : [],
        excluded_endings: skill.key === "D4_MOR_SUFFIXES_ANT_ENT" ? ["ance", "ence", "ancy", "ency"] : [] } };
    await save("micro_skill_catalog", existing ?? {}, next, !existing);
  }
  let fixture: { childId: string; wordId: string; protectedNeed: Row; mapping: Row } | undefined;
  if (proofFixtures) {
    // Reconstruct the pre-cutover catalogue only inside this rollback fixture.
    await db.query("update micro_skill_catalog set is_active=true,is_assignable=true where micro_skill_key=any($1)", [oldKeys]);
    const actor = migrationActor;
    assert(actor, "Disposable staging fixture needs its admin actor");
    const child = (await db.query("insert into children(first_name,parent_user_id) values($1,$2) returning id", ["Disposable suffix merge collision", actor])).rows[0];
    const word = (await db.query("select id from canonical_teaching_dictionary_words where normalised_word='action' and row_status='active' limit 1")).rows[0];
    assert(word, "Staging action fixture anchor missing");
    const mapping = (await db.query(`insert into spelling_canonical_mappings
      (misspelling_normalized,correct_spelling_normalized,micro_skill_key,created_by_admin_user_id,metadata)
      values($1,'action','D4_MOR_SUFFIXES_TION',$2,$3) returning *`, [`synthetic-merge-${randomUUID()}`, actor, { syntheticFixture: true }])).rows[0];
    for (const [key, status] of [["D4_MOR_SUFFIXES_TION", "pending_reteach"], ["D4_MOR_SUFFIXES_SION", "paused_parent_review"],
      ["D4_MOR_SUFFIXES_ION_NOUNS", "resolved"], ["D4_MOR_SUFFIXES_LY", "in_lesson"]]) {
      const need = (await db.query(`insert into adle_learning_items(child_id,canonical_word_id,micro_skill_key,item_status,source_kind,source_ref,intake_on)
        values($1,$2,$3,$4,'verified_misspelling',$5,'2026-12-05') returning *`, [child.id, word.id, key, status, `synthetic-merge:${randomUUID()}`])).rows[0];
      await db.query("insert into adle_learning_item_sources(learning_item_id,misspelling_normalized,correct_spelling_normalized,micro_skill_key,source_ref,canonical_mapping_id) values($1,'synthetic-merge-source','action',$2,$3,$4)", [need.id, key, need.source_ref, mapping.id]);
    }
    const protectedNeed = (await db.query("select * from adle_learning_items where child_id=$1 and item_status='in_lesson'", [child.id])).rows[0];
    fixture = { childId: child.id, wordId: word.id, protectedNeed, mapping };
  }
  for (const [source, target] of Object.entries(SUFFIX_SKILL_SUCCESSORS).filter(([,target]) => newKeys.includes(target))) {
    await db.query(`insert into adle_suffix_skill_successors(environment_key,source_micro_skill_key,target_micro_skill_key,curriculum_version)
      values($4,$1,$2,$3) on conflict(environment_key,source_micro_skill_key) do update
      set target_micro_skill_key=excluded.target_micro_skill_key,curriculum_version=excluded.curriculum_version`, [source, target, VERSION, environment]);
    const original = (await db.query("select * from micro_skill_catalog where micro_skill_key=$1 for update", [source])).rows[0];
    assert(original, "Historical suffix identity missing");
    if (bootstrapOnly) {
      if (!original.is_active || !original.is_assignable) await save("micro_skill_catalog",original,{...original,is_active:true,is_assignable:true,updated_at:now,metadata:{...original.metadata,canonical_micro_skill_key:undefined,retirement_reason:undefined}});
      continue;
    }
    if (original.metadata?.suffix_curriculum_version !== VERSION || original.is_active || original.is_assignable) await save("micro_skill_catalog", original, {
      ...original, is_active: false, is_assignable: false, updated_at: now,
      metadata: { ...original.metadata, suffix_curriculum_version: VERSION, canonical_micro_skill_key: target,
        retirement_reason: "merged_for_new_work_issued_lessons_retained" } });
  }
  let batch = (await db.query("select * from canonical_teaching_dictionary_import_batches where source_folder_path=$1 and batch_status='applied'", [VERSION])).rows[0];
  if (!batch) {
    batch = (await db.query(`insert into canonical_teaching_dictionary_import_batches(source_folder_path,source_folder_sha256,
      import_mode,batch_status,source_metadata) values($1,$2,'admin_import','applied',$3) returning *`,
    [VERSION, hash(SUFFIX_CURRICULUM), { curriculumVersion: VERSION, scope: `${environment}_structure_no_word_fact_approvals` }])).rows[0];
    await receipt("canonical_teaching_dictionary_import_batches", {}, batch);
  }
  const profiles = (await db.query("select * from canonical_teaching_dictionary_suffix_profiles where row_status='active' and micro_skill_key=any($1) order by created_at desc", [[...newKeys, ...oldKeys]])).rows;
  const profileTemplate = profiles.find(row => row.micro_skill_key === "D4_MOR_SUFFIXES_MENT");
  assert(profileTemplate, "Missing suffix profile template");
  for (const skill of curriculum) {
    if (profiles.some(row => row.micro_skill_key === skill.key)) continue;
    const bins = [{ id: "formation", label: "WORD FORMATION", description: skill.goal }];
    const profile = { ...profileTemplate, id: randomUUID(), import_batch_id: batch.id, micro_skill_key: skill.key,
      suffix_label: skill.label, suffix_text: skill.forms.join("/"), suffix_meaning: skill.goal, meaning_bins: bins,
      include_meaning_sort: false, suffix_choices: skill.forms.map(form => ({ text: form, label: `-${form}`,
        status: "target", meaning: null, outcome: null })),
      intro_content: { title: skill.goal, paragraphs: [skill.goal], spellingRules: [...skill.rules], examples: [] },
      reflection_prompt_key: `${VERSION}:${skill.key}`, reflection_prompt_text: "What helped you choose and spell the ending?",
      production_enabled: !bootstrapOnly, source_sheet: VERSION, source_row_number: newKeys.indexOf(skill.key) + 2,
      source_row_hash: hash(skill), source_metadata: { curriculumVersion: VERSION, requiresCanonicalPublication: true },
      source_category: "internal_authored", source_name: "Owner-approved suffix curriculum",
      source_url: null, source_licence: null, source_use_note: "Internal lesson structure; approved word facts are reused only through the Dictionary publisher.",
      confidence: "human_reviewed_v1", reviewed_by: "Owner-approved curriculum map, 2026-12-05", reviewed_at: now, created_at: now, updated_at: now };
    await save("canonical_teaching_dictionary_suffix_profiles", {}, profile, true);
    const predecessors = oldKeys.filter(old => SUFFIX_SKILL_SUCCESSORS[old] === skill.key);
    const profileIds = profiles.filter(row => predecessors.includes(row.micro_skill_key)).map(row => row.id);
    if (!profileIds.length) continue;
    const members = (await db.query("select * from canonical_teaching_dictionary_suffix_members where suffix_profile_id=any($1) order by (row_status='active') desc,assignment_eligible desc,created_at desc,id", [profileIds])).rows;
    const copied = new Set<string>();
    for (const member of members) {
      if (copied.has(member.canonical_word_id)) continue;
      copied.add(member.canonical_word_id);
      // Membership is retained for Bulk review; copied facts confer no new
      // canonical publication and therefore cannot leak into new lessons.
      await save("canonical_teaching_dictionary_suffix_members", {}, { ...member, id: randomUUID(),
        import_batch_id: batch.id, suffix_profile_id: profile.id, meaning_bin_key: "formation",
        source_row_hash: hash({ source: member.id, version: VERSION }),
        source_metadata: { ...member.source_metadata, contentVersionId: undefined,
          originalMemberId: member.id, curriculumVersion: VERSION, requiresCanonicalPublication: true },
        created_at: now, updated_at: now }, true);
    }
  }
  if (!bootstrapOnly) {
  // Preserve mapping IDs, visibility, evidence events and correction authority.
  for (const row of (await db.query("select * from spelling_canonical_mappings where micro_skill_key=any($1) and mapping_status='active' for update", [oldKeys])).rows) {
    await save("spelling_canonical_mappings", row, { ...row, micro_skill_key: SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key],
      metadata: { ...row.metadata, originalMicroSkillKey: row.micro_skill_key, suffixCurriculumVersion: VERSION }, updated_at: now });
  }
  const pendingIntakes = (await db.query(`select * from adle_canonical_intake_candidates
    where micro_skill_key=any($1) and learning_item_id is null and activated_at is null
      and candidate_state in ('queued','pending_mapping','pending_content','error_retryable') for update`, [oldKeys])).rows;
  for (const row of pendingIntakes) {
    const actor = migrationActor;
    assert(actor, "Staging pending-intake migration needs its admin actor");
    const target = SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key];
    await save("adle_canonical_intake_candidates", row, { ...row, micro_skill_key: target,
      candidate_state: "queued", readiness_fingerprint: "not_evaluated", lock_version: row.lock_version + 1, updated_at: now });
    await db.query(`with prior_demands as (
      update adle_canonical_intake_candidate_demands set link_status='superseded',resolved_at=now(),updated_at=now()
      where candidate_id=$1 and link_status='waiting' returning demand_id
    ) update adle_canonical_intake_demands d set lifecycle_status='superseded',
      resolution_note=$2,updated_at=now() where d.id in(select demand_id from prior_demands)
      and d.lifecycle_status in ('pending','in_review','content_ready','reconciling')
      and not exists(select 1 from adle_canonical_intake_candidate_demands link
        where link.demand_id=d.id and link.link_status='waiting' and link.candidate_id<>$1)`,
    [row.id, `Owner-approved suffix identity merge into ${target}; original source retained`]);
    await db.query(`insert into adle_canonical_intake_events(candidate_id,event_type,actor_type,actor_user_id,event_payload)
      values($1,'pending_skill_reclassified','admin',$2,$3)`, [row.id, actor,
      { curriculumVersion: VERSION, oldMicroSkillKey: row.micro_skill_key, newMicroSkillKey: target, sourceCandidateMappingId: row.source_candidate_mapping_id }]);
    await db.query("select adle_enqueue_canonical_intake_candidate($1,'retired_skill_reclassification',$2)", [row.id, VERSION]);
  }
  // Only unissued needs can change in place. Issued records keep their original
  // key so their exact snapshot and completion contract continue to agree.
  const needs = (await db.query(`select i.* from adle_learning_items i
    where micro_skill_key=any($1) and row_status='active'
    and item_status in ('pending','pending_reteach','paused_parent_review')
    and not exists(select 1 from assignment_items a where a.metadata->>'learningItemId'=i.id::text)
    order by intake_on,id for update of i`, [oldKeys])).rows;
  for (const row of needs) {
    const target = SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key];
    const survivor = (await db.query(`select * from adle_learning_items where child_id=$1 and canonical_word_id=$2
      and micro_skill_key=$3 and row_status='active' for update`, [row.child_id, row.canonical_word_id, target])).rows[0];
    if (!survivor) {
      await save("adle_learning_items", row, { ...row, micro_skill_key: target, updated_at: now });
      continue;
    }
    const protectedStatus = ["in_lesson", "awaiting_review_outcome"].includes(survivor.item_status);
    const status = protectedStatus ? survivor.item_status
      : [row.item_status, survivor.item_status].includes("paused_parent_review") ? "paused_parent_review"
      : [row.item_status, survivor.item_status].includes("pending_reteach") ? "pending_reteach" : "pending";
    await save("adle_learning_items", survivor, { ...survivor, item_status: status,
      reteach_priority: row.reteach_priority || survivor.reteach_priority,
      intake_on: row.intake_on < survivor.intake_on ? row.intake_on : survivor.intake_on, updated_at: now });
    await save("adle_learning_items", row, { ...row, row_status: "superseded", updated_at: now });
    for (const source of (await db.query("select * from adle_learning_item_sources where learning_item_id=$1", [row.id])).rows) {
      const duplicate = (await db.query("select id from adle_learning_item_sources where learning_item_id=$1 and source_ref=$2", [survivor.id, source.source_ref])).rows[0];
      if (!duplicate) await save("adle_learning_item_sources", {}, { ...source, id: randomUUID(), learning_item_id: survivor.id,
        micro_skill_key: target, created_at: now }, true);
    }
  }
  for (const row of (await db.query("select * from learning_items where micro_skill_key=any($1) for update", [oldKeys])).rows) {
    await save("learning_items", row, { ...row, micro_skill_key: SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key], updated_at: now,
      metadata: { ...row.metadata, originalMicroSkillKey: row.micro_skill_key, suffixCurriculumVersion: VERSION } });
  }
  // Reuse the actual governed relationship reader, scoped to this curriculum's
  // words. Persist its distinct-word denominators without changing complexity.
  process.env.ADLE_SUFFIX_CURRICULUM_V2 = "enabled";
  const require = createRequire(import.meta.url);
  const client = require("./helpers/completed-dictionary-staging/adapter.cjs").adapter(db);
  const { loadCanonicalWordSkillRelationshipAuthority } = require("../lib/adle/word-skill-relationships/repository");
  const { loadPublishedWritingAssociations } = require("../lib/writing-engine/whole-writing/knowledge-repository");
  const ids = (await db.query(`select distinct canonical_word_id from (
    select s.canonical_word_id from canonical_teaching_dictionary_word_support s where s.micro_skill_key=any($1)
    union select m.canonical_word_id from canonical_teaching_dictionary_suffix_members m
      join canonical_teaching_dictionary_suffix_profiles p on p.id=m.suffix_profile_id where p.micro_skill_key=any($1)
    union select p.canonical_word_id from adle_reviewed_word_skill_pairs p
      join adle_reviewed_word_skill_releases r on r.id=p.release_id and r.environment_key=$2 where p.micro_skill_key=any($1)
    union select w.id from spelling_canonical_mappings m join canonical_teaching_dictionary_words w
      on w.normalised_word=m.correct_spelling_normalized and w.dialect_code=m.dialect_code where m.micro_skill_key=any($1)
    ) scoped`, [[...newKeys, ...oldKeys], environment])).rows.map(row => row.canonical_word_id);
  const authority = await loadCanonicalWordSkillRelationshipAuthority({ client, environmentKey: environment, canonicalWordIds: ids, suffixProjection: "authoring",
    explicitReviewedAssociations: ids.length ? await loadPublishedWritingAssociations(client, environment, ids) : [] });
  const successorKeys = new Set(newKeys.filter(key => Object.values(SUFFIX_SKILL_SUCCESSORS).includes(key)));
  const inherited = authority.relationships.filter((row: Row) => successorKeys.has(row.microSkillKey));
  const inheritedKey = `${VERSION}:inherited-associations:${hash(newKeys.slice().sort()).slice(0,16)}`;
  let inheritedRelease = (await db.query("select id from adle_reviewed_word_skill_releases where release_key=$1", [inheritedKey])).rows[0];
  if (!inheritedRelease && inherited.length) {
    const actor = migrationActor;
    assert(actor, "Staging admin identity is required for inherited relationship provenance");
    inheritedRelease = (await db.query(`insert into adle_reviewed_word_skill_releases
      (release_key,environment_key,candidate_manifest,reviewed_by,review_note)
      values($1,$5,$2,$3,$4) returning *`, [inheritedKey,
      { curriculumVersion: VERSION, authorityFingerprint: authority.fingerprint ?? null,
        inherited: inherited.map((row: Row) => ({ wordId: row.canonicalWordId, skill: row.microSkillKey, sources: row.sourceProvenance })) },
      actor, "Owner-approved skill identity merge. Inherits existing governed relationships; no new word facts are approved.", environment])).rows[0];
    await receipt("adle_reviewed_word_skill_releases", {}, inheritedRelease);
    const inheritedPairs = (await db.query(`insert into adle_reviewed_word_skill_pairs
      (release_id,canonical_word_id,micro_skill_key,relationship_role,source_reference,licence_reference)
      select $1,p.word_id,p.skill,'demonstrates',p.source_reference,'Inherited reviewed source licences; see curriculum release manifest'
      from jsonb_to_recordset($2::jsonb) p(word_id uuid,skill text,source_reference text) returning *`,
    [inheritedRelease.id, JSON.stringify(inherited.map((row: Row) => ({ word_id: row.canonicalWordId, skill: row.microSkillKey,
      source_reference: `${VERSION}:inherited:${hash(row.sourceProvenance)}` })))])).rows;
    await db.query(`insert into adle_suffix_skill_merge_receipts(curriculum_version,entity_table,entity_id,before_row,after_row)
      select $1,'adle_reviewed_word_skill_pairs',(p->>'id')::uuid,'{}'::jsonb,p from jsonb_array_elements($2::jsonb) p`,
    [VERSION, JSON.stringify(inheritedPairs)]);
    counts.adle_reviewed_word_skill_pairs = inheritedPairs.length;
  }
  // Reuse only unchanged, unambiguous old meaning selections. Conflicting
  // selections remain visible in review instead of receiving a guessed sense.
  const oldBindings = (await db.query(`select b.* from teaching_dictionary_effective_lesson_sense_bindings b
    join teaching_dictionary_reviewed_sense_sets reviewed on reviewed.canonical_word_id=b.canonical_word_id
    where b.environment_key=$2 and b.micro_skill_key=any($1)
      and exists(select 1 from jsonb_array_elements(reviewed.sense_set->'senses') s where s=b.sense_snapshot)
    order by b.reviewed_at desc`, [oldKeys, environment])).rows;
  const groupedBindings = new Map<string, Row[]>();
  for (const row of oldBindings) {
    const target = SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key];
    const key = `${row.canonical_word_id}:${target}`;
    groupedBindings.set(key, [...(groupedBindings.get(key) ?? []), row]);
  }
  for (const rows of groupedBindings.values()) {
    const row = rows[0], target = SUFFIX_SKILL_SUCCESSORS[row.micro_skill_key];
    if (new Set(rows.map(binding => binding.sense_id)).size !== 1 ||
      !inherited.some((pair: Row) => pair.canonicalWordId === row.canonical_word_id && pair.microSkillKey === target)) continue;
    const inserted = await db.query(`insert into teaching_dictionary_lesson_sense_bindings
      (environment_key,canonical_word_id,micro_skill_key,sense_id,sense_snapshot,pronunciation_snapshot,reviewed_by,reviewed_at)
      select $8,$1,$2,$3,$4,$5,$6,$7
      where not exists(select 1 from teaching_dictionary_lesson_sense_bindings existing
        where existing.environment_key=$8 and existing.canonical_word_id=$1 and existing.micro_skill_key=$2)
      returning *`, [row.canonical_word_id, target, row.sense_id, row.sense_snapshot, row.pronunciation_snapshot, row.reviewed_by, row.reviewed_at, environment]);
    for (const next of inserted.rows) await receipt("teaching_dictionary_lesson_sense_bindings", {}, { ...next, id: randomUUID() });
  }
  const wordRows = await db.query(`select w.id,w.row_status,not exists(select 1 from teaching_dictionary_reviewed_sense_sets s
    where s.canonical_word_id=w.id and jsonb_array_length(s.sense_set->'senses')>0
      and not exists(select 1 from jsonb_array_elements(s.sense_set->'senses') sense where sense->>'partOfSpeech'<>'root')) ordinary_target
    from canonical_teaching_dictionary_words w where w.id=any($1)`, [ids]);
  const bandingRows = await db.query("select * from canonical_teaching_dictionary_word_banding where canonical_word_id=any($1) and row_status='active'", [ids]);
  const overrideRows = await db.query("select * from canonical_teaching_dictionary_banding_overrides where canonical_word_id=any($1) and row_status='active'", [ids]);
  const versionRows = await db.query("select * from canonical_teaching_dictionary_banding_versions where is_active");
  assert.equal(versionRows.rows.length, 1, "One active banding version is required");
  const v = versionRows.rows[0];
  const levels = mergeSuffixLevelInputs({
    words: wordRows.rows.map(row => ({ canonicalWordId: row.id, rowStatus: row.row_status, ordinaryTargetEligible: row.ordinary_target })),
    supports: authority.relationships.map((row: Row) => ({ canonicalWordId: row.canonicalWordId, microSkillKey: row.microSkillKey,
      supportRole: "support_example", rowStatus: "active", reviewStatus: "approved_for_first_exposure" })),
    bandings: bandingRows.rows.map(row => ({ canonicalWordId: row.canonical_word_id, bandingVersion: row.banding_version,
      structuralScore: row.structural_score, complexityLevel: row.complexity_level, rowStatus: row.row_status })),
    overrides: overrideRows.rows.map(row => ({ canonicalWordId: row.canonical_word_id, overrideLevel: row.override_level,
      overrideReason: row.override_reason, rowStatus: row.row_status })),
    version: { bandingVersion: v.banding_version, isActive: true, levelCount: v.level_count }, allocations: [],
  });
  const existingAllocations = (await db.query("select * from canonical_teaching_dictionary_skill_level_allocation where micro_skill_key=any($1) and row_status='active' for update", [[...oldKeys, ...newKeys]])).rows;
  for (const row of existingAllocations.filter(row => oldKeys.includes(row.micro_skill_key))) {
    await save("canonical_teaching_dictionary_skill_level_allocation", row, { ...row, row_status: "superseded", updated_at: now });
  }
  for (const cell of levels.allocations) {
    const row = existingAllocations.find(row => row.micro_skill_key === cell.microSkillKey &&
      row.complexity_level === cell.complexityLevel && row.banding_version === cell.bandingVersion);
    if (row?.allocation === cell.allocation) continue;
    const next = { id: row?.id ?? randomUUID(), micro_skill_key: cell.microSkillKey, complexity_level: cell.complexityLevel,
      allocation: cell.allocation, banding_version: cell.bandingVersion, import_batch_id: batch.id,
      row_status: "active", created_at: row?.created_at ?? now, computed_at: now, updated_at: now };
    await save("canonical_teaching_dictionary_skill_level_allocation", row ?? {}, next, !row);
  }
  }
  if (bootstrapOnly) assert.deepEqual(await reviewPreservation(), reviewBefore, "Review bootstrap changed learner/resolver/levelling records");
  const protectedOldNeeds = (await db.query("select count(*)::int n from adle_learning_items where micro_skill_key=any($1) and row_status='active'", [oldKeys])).rows[0].n;
  if (fixture) {
    const needs = (await db.query("select * from adle_learning_items where child_id=$1", [fixture.childId])).rows;
    const current = needs.filter(row => row.micro_skill_key === "D4_MOR_SUFFIXES_ION_NOUNS" && row.row_status === "active");
    assert.equal(current.length, 1, "Merged duplicate needs must have one active successor");
    assert.equal(current[0].item_status, "paused_parent_review", "A parent's hold must survive duplicate reconciliation");
    assert.equal(needs.filter(row => row.row_status === "superseded").length, 2);
    assert.deepEqual(needs.find(row => row.id === fixture.protectedNeed.id), fixture.protectedNeed, "In-flight record must stay byte-identical");
    const sources = (await db.query("select * from adle_learning_item_sources where learning_item_id=$1", [current[0].id])).rows;
    assert.equal(sources.length, 3, "All distinct source references must remain attached to the surviving need");
    const mapping = (await db.query("select * from spelling_canonical_mappings where id=$1", [fixture.mapping.id])).rows[0];
    assert.equal(mapping.micro_skill_key, "D4_MOR_SUFFIXES_ION_NOUNS");
    for (const key of ["id", "mapping_status", "resolver_visibility_status", "misspelling_normalized", "correct_spelling_normalized", "created_by_admin_user_id"])
      assert.equal(mapping[key], fixture.mapping[key], `Resolver authority field changed: ${key}`);
  }
  assert.deepEqual(await preservation(), preservedBefore, "Migration changed issued lesson/history, approved facts or word complexity");
  if (apply) await db.query("commit"); else await db.query("rollback");
  const report = { curriculumVersion: VERSION, sourceSha, environment, rolloutStage: bootstrapOnly ? "review-bootstrap" : "lesson-activation", skills: newKeys, mode: apply ? `applied_${environment}` : "rollback_proof", changedRows: counts,
    protectedOldNeeds, preservation: preservedBefore, ...(reviewBefore ? { reviewRecordPreservation: reviewBefore } : {}), collisionFixturePassed: Boolean(fixture), wordFactsApproved: 0, issuedLessonsRewritten: 0, productionWrites: production && apply ? "authorised migration committed" : 0 };
  mkdirSync(directory, { recursive: true });
  writeFileSync(`${directory}/${apply ? environment : proofFixtures ? "collision" : "rollback"}-identity.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} catch (error) { await db.query("rollback").catch(() => {}); throw error; }
finally { await db.end(); }
