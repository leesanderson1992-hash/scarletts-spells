import {yToIEdTeachingPages} from "@/lib/adle/ing/y-to-i-ed-teaching";
import {doublingEdTeachingPages} from "@/lib/adle/ing/doubling-ed-teaching";
import {dropEEdTeachingPages} from "@/lib/adle/ing/drop-e-ed-teaching";
import {childAllowlistActivationReport} from "@/lib/adle/route-activation-scope";
import {ED_Y_TO_I_SKILL, ED_DOUBLING_SKILL, ED_DROP_E_SKILL,isEdEndingSkill} from "@/lib/adle/ing/contracts";
import {regularEdTeachingPages} from "@/lib/adle/ing/regular-ed-teaching";
import "server-only";
import { sharedIngIntroduction } from "@/lib/adle/ing/shared-teaching";
import { groupIngReviewWords } from "./ing-review-scope";
import { loadRegularIngTeachingExamples } from "./ing-teaching-examples";
import { regularIngTeachingPages, type RegularIngTeachingV2 } from "@/lib/adle/ing/regular-teaching";
import { doublingIngTeachingPages, reviewedDoublingTeaching } from "@/lib/adle/ing/doubling-teaching";

import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { usesCanonicalIngFacts, type IngDictionaryWordV1 } from "@/lib/adle/ing/contracts";
import { buildIngReleasePackage } from "@/lib/adle/ing/release";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import { canUpdateIngLesson, ingReviewEnvironment } from "./ing-staging-scope";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

import { loadApprovedIngWordsForIds, loadRouteWordStatuses } from "./route-word-status-service";
import { attachIngCanonicalFacts } from "./ing-canonical-facts";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";

export const STAGING_ING_LESSONS = {
  D4_INF_PAST_TENSE_ED_Y_TO_I: "Change final y to i before -ed",
  D4_INF_PAST_TENSE_ED_DOUBLE_FINAL_CONSONANT: "Double the final consonant before -ed",
  D4_INF_PAST_TENSE_ED_REGULAR: "Regular -ed",
  D4_INF_PAST_TENSE_ED_DROP_E: "Drop final e before -ed",
  D4_INF_ING_ENDINGS_REGULAR: "Regular -ing",
  D4_INF_ING_ENDINGS_DROP_E: "Final-e dropping",
  D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT: "Final consonant doubling",
  D4_INF_ING_ENDINGS_IE_TO_Y: "Change ie to y",
} as const;
type StagingIngSkill = keyof typeof STAGING_ING_LESSONS;

export function isStagingIngSkill(value: unknown): value is StagingIngSkill {
  return typeof value === "string" && Object.hasOwn(STAGING_ING_LESSONS, value);
}

const ING_ROUTE = "ing_endings_word_lab";

export { canUpdateIngLesson };

export async function loadActiveIngRelease(db: ReturnType<typeof createServiceRoleClient>, skill: StagingIngSkill, detail: "full" | "pool" = "full") {
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("This lesson update is unavailable.");
  const skills=isEdEndingSkill(skill)?[skill]:Object.keys(STAGING_ING_LESSONS).filter(s=>!isEdEndingSkill(s));
  const heads = await db.from("adle_route_activation_heads").select("current_revision_id,micro_skill_key")
    .eq("route_id", ING_ROUTE).eq("route_version", "v1").eq("environment_key", environment).in("micro_skill_key",skills);
  if(!heads.error&&isEdEndingSkill(skill)&&!heads.data.length){
    if(environment!=="staging")throw Error("Regular -ed requires a separately authorised Production activation.");
    const childIds=(process.env.ADLE_ED_ENDINGS_STAGING_CHILD_IDS??process.env.ADLE_REGULAR_ED_STAGING_CHILD_IDS??'').split(',').filter(id=>/^[0-9a-f-]{36}$/i.test(id));
    if(!childIds.length)throw Error("Configure the disposable Regular -ed staging learner scope first.");
    const report=childAllowlistActivationReport(childIds);
    return {revision:{id:null,release_manifest_id:null,incomplete_assignment_policy:"allow_existing",readiness_report:report,micro_skill_key:skill},childIds,released:[] as IngDictionaryWordV1[],environment,projections:new Map(),heads:[] as string[]};
  }
  if (heads.error || heads.data.length !== skills.length)
    throw new Error("Could not read the active -ing lessons.");
  const revisions = await db.from("adle_route_activation_revisions").select("*")
    .in("id", heads.data.map(head => head.current_revision_id));
  const revision = revisions.data?.find(row => row.micro_skill_key === skill);
  if (revisions.error || !revision || revision.activation_status !== "enabled")
    throw new Error("The selected lesson is not enabled.");
  const scope = revision.readiness_report?.scope;
  const childIds = environment === "staging" && scope?.kind === "child_allowlist" && Array.isArray(scope.childIds)
    ? scope.childIds as string[] : [];
  const releases = new Map(revisions.data.map(row => [row.micro_skill_key, row.release_manifest_id]));
  const dependencies = await db.from("adle_curriculum_release_dependencies")
    .select("authority_id,micro_skill_key,release_manifest_id,authority_type")
    .in("release_manifest_id", [...new Set(releases.values())]);
  if (dependencies.error) throw new Error("Could not read the active lesson pools.");
  const bindings = dependencies.data.filter(row => releases.get(row.micro_skill_key) === row.release_manifest_id);
  if (bindings.length !== skills.length*3) throw new Error("Could not read the released lesson content.");
  // Review exports also need this lesson's published example identities, so
  // supporting content is not mistaken for an unapproved practice target.
  const requestedBindings = detail === "pool" ? bindings.filter(row => row.authority_type === "ing_word_members"
    || row.micro_skill_key === skill && row.authority_type === "teaching_content") : bindings;
  const authorities = await db.from("adle_curriculum_dependency_authorities").select("id,semantic_projection")
    .in("id", requestedBindings.map(row => row.authority_id));
  if (authorities.error || authorities.data.length !== requestedBindings.length)
    throw new Error("Could not read the released lesson content.");
  const projections = new Map(requestedBindings.map(binding => [
    `${binding.micro_skill_key}:${binding.authority_type}`,
    authorities.data.find(row => row.id === binding.authority_id)!.semantic_projection,
  ]));
  const released: IngDictionaryWordV1[] = [];
  for (const lessonSkill of skills) {
    const pool = projections.get(`${lessonSkill}:ing_word_members`)?.words;
    if (!Array.isArray(pool) || pool.some(word => word.microSkillKey !== lessonSkill))
      throw new Error("Could not read the released words.");
    released.push(...pool);
  }
  return { revision, childIds, released, environment, projections,
    heads: heads.data.map(row => row.current_revision_id).sort() };
}

function releasedIngWordsById(words: IngDictionaryWordV1[], skill: StagingIngSkill) {
  return new Map(words.filter(word => word.microSkillKey === skill).map(word => [word.canonicalWordId, word]));
}

function matchesReleasedWord(word: IngDictionaryWordV1, releasedById: Map<string, IngDictionaryWordV1>) {
  return semanticJson(word) === semanticJson(releasedById.get(word.canonicalWordId) ?? null);
}

export async function loadStagingIngWordReleaseStatuses(
  db: ReturnType<typeof createServiceRoleClient>, skill: StagingIngSkill, wordIds: readonly string[],
) {
  if (!wordIds.length) return new Map<string, string>();
  const [{ released }, approved] = await Promise.all([
    loadActiveIngRelease(db, skill), loadApprovedIngWordsForIds(db, skill, wordIds),
  ]);
  const releasedById = releasedIngWordsById(released, skill);
  return new Map(approved.map(word => [word.canonicalWordId,
    matchesReleasedWord(word, releasedById) ? "In active lesson pool" : "Ready to publish"] as const));
}

export async function loadStagingIngUpdate(db: ReturnType<typeof createServiceRoleClient>, skill: StagingIngSkill,
  detail: "full" | "pool" = "full") {
  if (!canUpdateIngLesson()) throw new Error("This lesson update is unavailable.");
  const [{ revision, childIds, released, environment, projections, heads }, statuses] = await Promise.all([
    loadActiveIngRelease(db, skill, detail),
    loadRouteWordStatuses({ routeId: ING_ROUTE, microSkillKey: skill,
      purpose: detail === "pool" ? "ing_review_export" : undefined }),
  ]);
  const releasedById = releasedIngWordsById(released, skill);
  const otherPoolIds = new Set(released.filter(word => word.microSkillKey !== skill)
    .map(word => word.canonicalWordId));
  const generated = skill === "D4_INF_ING_ENDINGS_IE_TO_Y" ? await loadApprovedIngWordsForIds(db,skill,statuses.words.map(row=>row.wordId)) : statuses.words.flatMap(row =>
    row.approvedIngWord && (releasedById.has(row.wordId) || !otherPoolIds.has(row.wordId))
      ? [row.approvedIngWord] : []);
  const canonical = isEdEndingSkill(skill) ? {words:generated,blocked:[]} : usesCanonicalIngFacts(skill) ? await attachIngCanonicalFacts(db,generated) : {words:generated,blocked:[]};
  const approved = canonical.words;
  if(skill==="D4_INF_ING_ENDINGS_IE_TO_Y")for(const word of approved){const row=statuses.words.find(r=>r.wordId===word.canonicalWordId);if(row&&word.senseId&&word.pronunciationId&&word.pronunciationIpa){row.approvedIngWord=word;row.generatedIng={status:"ready",word:{...word,senseId:word.senseId,pronunciationId:word.pronunciationId,pronunciationIpa:word.pronunciationIpa},issues:[]};}}
  for(const block of canonical.blocked){const row=statuses.words.find(r=>r.wordId===block.wordId);if(row){row.approvedIngWord=null;row.generatedIng={status:"needs_facts",word:null,issues:[{code:"CANONICAL_BASE_FACTS",message:block.reason,href:`/admin/teaching-dictionary/${block.wordId}`} ]};}}
  const vetoes=await loadCurrentPairDeassignments({client:db,environmentKey:environment,pairs:[...releasedById.keys()].map(canonicalWordId=>({canonicalWordId,microSkillKey:skill}))});
  const byId = new Map(approved.map(word => [word.canonicalWordId, word]));
  const currentIds = new Set(approved.filter(word => matchesReleasedWord(word, releasedById)).map(word => word.canonicalWordId));
  const dictionaryOnly = environment === "staging" && process.env.ADLE_ING_DICTIONARY_ONLY === "enabled";
  const current = [...releasedById.values()].filter(word => !dictionaryOnly || currentIds.has(word.canonicalWordId));
  const changes = approved.filter(word => !currentIds.has(word.canonicalWordId));
  const retired = [...releasedById.values()].filter(word => environment === "staging" && (vetoes.has(canonicalPairKey(word.canonicalWordId,skill)) || (word.senseId !== undefined || word.pronunciationId !== undefined)
    && !byId.has(word.canonicalWordId)));
  const removed = new Set(retired.map(word => word.canonicalWordId));
  const words = [...released.filter(word => word.microSkillKey !== skill
    || (!byId.has(word.canonicalWordId) && !removed.has(word.canonicalWordId))), ...approved]
    .sort((a, b) => a.canonicalWordId.localeCompare(b.canonicalWordId));
  const proposedTeaching = skill === "D4_INF_ING_ENDINGS_REGULAR" && detail === "full"
    ? await loadRegularIngTeachingExamples(db, approved) : {regularTeaching: undefined, teachingBlockers: [] as string[]};
  const activeTeaching = projections.get(`${skill}:teaching_content`);
  const regularTeaching = proposedTeaching.regularTeaching ?? activeTeaching?.regularTeaching as RegularIngTeachingV2 | undefined;
  const regularTeachingChanged = Boolean(proposedTeaching.regularTeaching && (
    semanticJson(proposedTeaching.regularTeaching) !== semanticJson(activeTeaching?.regularTeaching)
    || semanticJson(regularIngTeachingPages(proposedTeaching.regularTeaching).map((page, index) => index === 0 && activeTeaching?.teachingPagesVersion === 3 ? sharedIngIntroduction() : page)) !== semanticJson([activeTeaching?.sharedPage, activeTeaching?.rulePage, ...(activeTeaching?.teachingPagesVersion === 3 ? activeTeaching.additionalRulePages : [activeTeaching?.additionalRulePage])])));
  const doublingMembers = words.filter(word => word.microSkillKey === skill);
  const doublingTeaching = skill === "D4_INF_ING_ENDINGS_DOUBLE_FINAL_CONSONANT" && detail === "full"
    && activeTeaching?.teachingPagesVersion === 3 && doublingMembers.every(word => word.facts && word.baseFacts)
    && ["hopping", "admitting", "travelling"].every(spelling => doublingMembers.some(word => word.word === spelling))
    ? reviewedDoublingTeaching(doublingMembers) : null;
  const doublingPages = doublingTeaching ? doublingIngTeachingPages(doublingTeaching) : null;
  const doublingTeachingChanged = Boolean(doublingTeaching && (
    semanticJson(doublingTeaching) !== semanticJson(activeTeaching?.doublingTeaching)
    || semanticJson(doublingPages) !== semanticJson([
      activeTeaching?.sharedPage, activeTeaching?.rulePage, ...(activeTeaching?.additionalRulePages ?? []),
    ])));
  const regularEdPages = isEdEndingSkill(skill) ? (skill===ED_Y_TO_I_SKILL?yToIEdTeachingPages():skill===ED_DOUBLING_SKILL?doublingEdTeachingPages():skill===ED_DROP_E_SKILL?dropEEdTeachingPages():regularEdTeachingPages()) : undefined;
  const regularEdTeachingChanged = Boolean(regularEdPages && (activeTeaching?.teachingPagesVersion !== 3
    || semanticJson(regularEdPages) !== semanticJson([activeTeaching?.sharedPage, activeTeaching?.rulePage, ...(activeTeaching?.additionalRulePages ?? [])])));
  const sixWordPracticeVersion = (skill === ED_DOUBLING_SKILL || skill === ED_Y_TO_I_SKILL) ? 2 : skill === ED_DROP_E_SKILL ? 1 : undefined;
  const practiceChanged = sixWordPracticeVersion !== undefined && activeTeaching?.sixWordPracticeVersion !== sixWordPracticeVersion;
  const yToIQuestionVersion=skill===ED_Y_TO_I_SKILL?1:undefined;
  const questionChanged=!!yToIQuestionVersion&&activeTeaching?.yToIQuestionVersion!==yToIQuestionVersion;
  const teachingChanged = questionChanged || regularTeachingChanged || doublingTeachingChanged || regularEdTeachingChanged || practiceChanged;
  const meaningChoices = statuses.words.filter(row => row.multipleSenseChoices?.length).map(row => ({
    wordId: row.wordId, word: row.displayWord, options: row.multipleSenseChoices!,
    selectedSenseId: row.selectedSenseId, selectedMeaningReady: Boolean(row.approvedIngWord),
    includedMeanings: row.approvedIngWord?.meaningVariants?.length ? [row.approvedIngWord.meaning,...row.approvedIngWord.meaningVariants.map(w=>w.meaning)] : [],
    activeMeaning: releasedById.get(row.wordId)?.meaning ?? null,
  }));
  const excludedIds = new Set<string>();
  const reviewIds = [...new Set(statuses.words.map(row => row.wordId))];
  for (let offset = 0; offset < reviewIds.length; offset += 100) {
    const exclusions = await db.from("teaching_dictionary_bulk_review_exclusions").select("canonical_word_id")
      .eq("environment_key", environment).eq("micro_skill_key", skill)
      .in("canonical_word_id", reviewIds.slice(offset, offset + 100));
    if (exclusions.error) throw new Error("Could not read the saved Doesn't Apply choices.");
    for (const row of exclusions.data) excludedIds.add(row.canonical_word_id);
  }
  const reviewScope = groupIngReviewWords({
    rows: statuses.words.filter(row => (!row.approvedIngWord || !currentIds.has(row.wordId)) && (row.reviewRequested || releasedById.has(row.wordId) || !otherPoolIds.has(row.wordId))),
    targets: [...releasedById.values(), ...changes], examples: regularTeaching?.examples ?? [], excludedIds,
  });
  return { revision, childIds, environment, projections, current, changes, retired, words, meaningChoices,
    reviewWords: [...reviewScope.targets, ...reviewScope.outsideRoster],
    outsideRosterWords: reviewScope.outsideRoster, supportingWords: reviewScope.supporting,
    skill, regularTeaching, teachingChanged, teachingBlockers: proposedTeaching.teachingBlockers, fingerprint: fingerprintSnapshotValue({ heads, words, ...(yToIQuestionVersion?{yToIQuestionVersion}:{}), ...(sixWordPracticeVersion ? {sixWordPracticeVersion} : {}), ...(regularEdPages ? {regularEdPages, teachingPagesVersion:3} : {}), ...(regularTeaching ? {regularTeaching} : {}), ...(doublingTeaching ? {doublingTeaching, doublingPages} : {}) }) };
}

/** Reuse the live pool and the lesson's selected approved sense for one word. */
export async function loadSingleStagingIngUpdate(db: StagingDb, skill: StagingIngSkill, wordId: string) {
  if (!canUpdateIngLesson()) throw new Error("Single word publishing is unavailable.");
  const [live, [approved]] = await Promise.all([
    loadActiveIngRelease(db, skill),
    loadApprovedIngWordsForIds(db, skill, [wordId]),
  ]);
  const current = live.released.filter(word => word.microSkillKey === skill);
  const member = current.find(word => word.canonicalWordId === wordId);
  const collision = approved && live.released.some(word => word.word === approved.word &&
    (word.canonicalWordId !== wordId || word.microSkillKey !== skill));
  if (!approved || collision) return { activeSenseId: member?.senseId, update: null };
  if (matchesReleasedWord(approved, releasedIngWordsById(current, skill)))
    return { activeSenseId: approved.senseId, update: null };
  const words = [...live.released.filter(word => word.canonicalWordId !== wordId), approved]
    .sort((a, b) => a.canonicalWordId.localeCompare(b.canonicalWordId));
  return { activeSenseId: member?.senseId, update: {
    ...live, skill, current, words, changes: [approved], retired: [], meaningChoices: [],
    regularTeaching: live.projections.get(`${skill}:teaching_content`)?.regularTeaching as RegularIngTeachingV2 | undefined, teachingChanged: false, teachingBlockers: [],
    reviewWords: [], outsideRosterWords: [], supportingWords: [], fingerprint: fingerprintSnapshotValue({ heads: live.heads, words }),
  } };
}

export async function chooseStagingIngLessonMeaning(db: ReturnType<typeof createServiceRoleClient>,
  skill: StagingIngSkill, wordId: string, senseId: string, actorId: string) {
  if (!canUpdateIngLesson()) throw new Error("Lesson meaning choices are unavailable.");
  const [candidate] = await loadApprovedIngWordsForIds(db, skill, [wordId], new Map([[wordId, senseId]]));
  if (candidate?.senseId !== senseId) throw new Error("This meaning needs a current lesson approval before it can be selected.");
  const saved = await db.from("teaching_dictionary_staging_ing_meaning_choices").upsert({
    canonical_word_id: wordId, micro_skill_key: skill, sense_id: senseId,
    selected_by: actorId, selected_at: new Date().toISOString(),
  });
  if (saved.error) throw new Error("Could not save the lesson meaning.");
}

type StagingIngUpdate = Awaited<ReturnType<typeof loadStagingIngUpdate>>;
type StagingDb = ReturnType<typeof createServiceRoleClient>;

function stagingIngReleaseKey(skill: StagingIngSkill, fingerprint: string) {
  return `${ingReviewEnvironment()}:ing:${skill}:${fingerprint}`;
}

export async function findPreparedStagingIngRelease(db: StagingDb, skill: StagingIngSkill, fingerprint: string) {
  if (!canUpdateIngLesson()) throw new Error("This lesson update is unavailable.");
  const release = await db.from("adle_curriculum_release_manifests").select("id,release_manifest_sha256")
    .eq("route_id", ING_ROUTE).eq("route_version", "v1")
    .eq("release_key", stagingIngReleaseKey(skill, fingerprint)).maybeSingle();
  if (release.error) throw new Error("Could not check for a prepared lesson release.");
  return release.data;
}

async function prepareStagingIngUpdate(db: StagingDb, actorId: string, update: StagingIngUpdate) {
  if (!canUpdateIngLesson()) throw new Error("This lesson update is unavailable.");
  const { skill } = update;
  const pkg = buildIngReleasePackage(update.words, stagingIngReleaseKey(skill, update.fingerprint),
    [...new Set(update.words.map(word => word.approvalRef).filter((ref): ref is string => Boolean(ref)))], update.regularTeaching, update.projections.get(`${skill}:teaching_content`)?.teachingPagesVersion);
  const changedIds = new Set([...update.changes, ...update.retired].map(word => word.canonicalWordId));
  for (const authority of pkg.authorities) {
    const lessonSkill = authority.semanticProjection.microSkillKey;
    const current = update.projections.get(`${lessonSkill}:${authority.authorityType}`);
    if (lessonSkill !== skill || authority.authorityType === "teaching_content" && !update.words.filter(w=>w.microSkillKey===skill).every(w=>w.facts&&w.baseFacts)) {
      authority.semanticProjection = current;
    } else if (authority.authorityType === "ing_word_members" && current?.dictationSets) {
      authority.semanticProjection.dictationSets = Object.fromEntries(
        Object.entries(current.dictationSets).filter(([id]) => !changedIds.has(id)),
      );
    }
  }
  async function hash(value: unknown) {
    const result = await db.rpc("adle_generic_snapshot_json_sha256_v1", { p_value: value });
    if (result.error || typeof result.data !== "string") throw new Error("Could not validate the lesson package.");
    return result.data;
  }
  const hashes = new Map(await Promise.all(pkg.authorities.map(async authority => {
    authority.semanticFingerprint = await hash(authority.semanticProjection);
    return [authority.authorityKey, authority.semanticFingerprint] as const;
  })));
  for (const skill of pkg.manifest.microSkills)
    for (const dependency of skill.dependencies)
      dependency.semanticFingerprint = hashes.get(dependency.authorityKey)!;
  pkg.packageSha256 = await hash({ schemaVersion: pkg.schemaVersion, activation: pkg.activation,
    manifest: pkg.manifest, authorities: pkg.authorities });
  const published = await db.rpc("publish_adle_ing_package_v1", {
    p_package: pkg, p_package_file_sha256: await hash(pkg), p_published_by: actorId,
  });
  if (published.error || !published.data) throw new Error("The lesson package failed publication checks.");
  const release = await findPreparedStagingIngRelease(db, skill, update.fingerprint);
  if (!release || release.id !== published.data) throw new Error("Could not confirm the published lesson package.");
  return release;
}

export async function publishStagingIngUpdate(db: StagingDb, actorId: string, update: StagingIngUpdate,
  readFingerprint: () => Promise<string | undefined> = async () => (await loadStagingIngUpdate(db, update.skill)).fingerprint,
) {
  const { skill } = update;
  // The update fingerprint covers the live head and every word in the preview.
  // A previously validated package for that exact fingerprint can be activated
  // immediately. A newly prepared package needs a fresh read before activation.
  let release = await findPreparedStagingIngRelease(db, skill, update.fingerprint);
  if (!release) {
    release = await prepareStagingIngUpdate(db, actorId, update);
  }
  if (await readFingerprint() !== update.fingerprint)
    throw new Error("The approved words changed. Review the lesson update again.");
  const active = await db.rpc("set_adle_route_activation_revision_v2", {
    p_release_manifest_sha256: release.release_manifest_sha256, p_micro_skill_key: skill,
    p_environment_key: update.environment, p_activation_status: "enabled",
    p_incomplete_assignment_policy: update.revision.incomplete_assignment_policy,
    p_readiness_report: update.revision.readiness_report, p_expected_current_revision_id: update.revision.id,
    p_changed_by: actorId, p_change_reason: `Publish reviewed ${STAGING_ING_LESSONS[skill]} dictionary words in ${update.environment}`,
  });
  if (active.error || !active.data) throw new Error("Could not activate this update. Refresh and retry.");
}
