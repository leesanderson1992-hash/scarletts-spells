import { canonicalSnapshotJson, fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { SPECIALIST_SNAPSHOT_V3_COMPILER_VERSION, SPECIALIST_SNAPSHOT_V3_VALIDATOR_VERSION, SPECIALIST_SNAPSHOT_V3_REGISTRY_VERSION } from "@/lib/adle/composable-lesson/specialist-snapshot-v3-contracts";
import { GREEK_ROOT_ROUTE, GREEK_ROOT_SKILL, greekUuid, greekHash, validateCanonicalGreekRootLesson, type GreekRootCanonicalLessonV1 } from "./greek-root-canonical";
import { greekTeachingAuthority } from "./greek-root-teaching";

export interface GreekReleaseBinding { activationRevisionId: string; releaseManifestId: string; releaseKey: string; releaseManifestSha256: string; dependencyFingerprint: string }
export interface GreekAssignmentIdentity { childId: string; parentUserId: string; date: string }
export interface GreekAssignmentItem {
  childId: string; parentUserId: string; domainModule: "spelling"; itemType: string;
  sourceType: "adle_composer"; sourceEntityId: string; templateKey: string; targetWord: string | null; position: number; status: "ready";
  promptData: { greekRootActivityId: string; canonical: { concept: string; contractVersion: 1 } };
  metadata: { planDate: string; sectionKey: string; provenance: "authentic_target" | "generated_dictionary_practice" | "lesson_intro"; microSkillKey: typeof GREEK_ROOT_SKILL; canonicalWordId: string | null; expectedEvidenceKind: "controlled_word" | null; adleLearningItemRef: string | null; composerPolicyVersion: "greek_root_five_v1"; schedulePolicyVersion: "review_policy_v1_2026-07-04" };
}
export type GreekSnapshotValidation = { ok: true; snapshot: CompiledGreekRootSnapshotV3 } | { ok: false; reason: string };
export function greekReleaseBindingValid(r: GreekReleaseBinding): boolean { return !!r && Object.keys(r).length === 5 && greekUuid(r.activationRevisionId) && greekUuid(r.releaseManifestId) && typeof r.releaseKey === "string" && !!r.releaseKey.trim() && greekHash(r.releaseManifestSha256) && greekHash(r.dependencyFingerprint); }
function identityValid(a: GreekAssignmentIdentity) { return !!a && Object.keys(a).length === 3 && greekUuid(a.childId) && greekUuid(a.parentUserId) && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && new Date(`${a.date}T00:00:00Z`).toISOString().slice(0,10) === a.date; }
function itemSpecs(lesson: GreekRootCanonicalLessonV1) {
  const perWord = (activityId: string, sectionKey: string, templateKey: string) => lesson.facts.words.map(w => ({ activityId, sectionKey, templateKey, word: w, line: lesson.lineage.find(l => l.canonicalWordId === w.canonicalWordId)! }));
  return [{ activityId: "oracle", sectionKey: "lesson_intro", templateKey: "MICRO_READ_ONLY_INTRO", word: null, line: null },
    ...perWord("tree","guided_practice","MOR_BUILD_WORD"), ...perWord("javelin","guided_practice","MOR_STRIP_BUILD"), ...perWord("discus","guided_practice","MOR_MEANING_MATCH"),
    ...perWord("forge","guided_practice","MOR_BUILD_WORD"), ...perWord("archery","guided_practice","MOR_SPELLING_RECOGNITION"), ...perWord("cover","lesson_production","CONTROLLED_SPELLING"), ...perWord("dictation","lesson_dictation","DICTATION_NO_IMAGE")];
}
export function greekAssignmentItems(lesson: GreekRootCanonicalLessonV1, a: GreekAssignmentIdentity): GreekAssignmentItem[] {
  return itemSpecs(lesson).map((s, i) => ({ childId: a.childId, parentUserId: a.parentUserId, domainModule: "spelling", itemType: `adle_${s.sectionKey}`, sourceType: "adle_composer", sourceEntityId: `adle:${a.childId}:${a.date}:greek:${i + 1}`, templateKey: s.templateKey, targetWord: s.word?.spelling ?? null, position: i + 1, status: "ready",
    promptData: { greekRootActivityId: s.activityId, canonical: { concept: s.templateKey, contractVersion: 1 } },
    metadata: { planDate: a.date, sectionKey: s.sectionKey, provenance: s.word ? s.line?.learningItemId ? "authentic_target" : "generated_dictionary_practice" : "lesson_intro", microSkillKey: GREEK_ROOT_SKILL, canonicalWordId: s.word?.canonicalWordId ?? null, expectedEvidenceKind: ["lesson_production","lesson_dictation"].includes(s.sectionKey) ? "controlled_word" : null, adleLearningItemRef: s.line?.learningItemId ?? null, composerPolicyVersion: "greek_root_five_v1", schedulePolicyVersion: "review_policy_v1_2026-07-04" } }));
}
function snapshotCore(lesson: GreekRootCanonicalLessonV1, assignment: GreekAssignmentIdentity, release: GreekReleaseBinding) {
  const teaching = greekTeachingAuthority(lesson), items = greekAssignmentItems(lesson, assignment);
  const declarations = [ ["oracle","Oracle","lesson_intro","INTRODUCTION","teaching_page"], ["tree","Olive Tree","guided_practice","WORD_BUILD","root_family_tree"], ["javelin","Javelin","guided_practice","CLEAVER","root_isolation"], ["discus","Discus","guided_practice","MEANING_MATCH","component_to_whole"], ["forge","Forge","guided_practice","WORD_BUILD","forge"], ["archery","Archery","guided_practice","GUIDED_PROMPT","untimed_spelling_recognition"], ["cover","Trial recall","lesson_production","COVER_CHECK","whole_word"], ["dictation","Trial dictation","lesson_dictation","DICTATION","whole_sentence"], ["reflection","Reflection","lesson_reflection","LESSON_REFLECTION","standard_lesson_reflection"] ];
  const words = lesson.facts.words.map((w,i) => ({ wordSnapshotId: w.canonicalWordId, order: i + 1, canonicalWordId: w.canonicalWordId, displayWord: w.spelling, learningItemId: lesson.lineage[i].learningItemId, lineageKind: lesson.lineage[i].learningItemId ? "authentic_target" : "transfer" }));
  const activities = declarations.map(([id,label,sectionKey,concept,mode],i) => ({ contractVersion: 3, activityId: id, label, order: i + 1, sectionKey, canonical: { concept, mode, contractVersion: 1 }, payload: { teachingFingerprint: fingerprintSnapshotValue(teaching), wordIds: words.map(w => w.canonicalWordId) }, wordSnapshotIds: words.map(w => w.canonicalWordId), ownership: id === "reflection" ? "route_owned" : "assignment_items", itemBindings: items.filter(item => item.promptData.greekRootActivityId === id).map(item => ({ sourceEntityId: item.sourceEntityId, position: item.position, inputSource: "assignment_items.prompt_data" })) }));
  return { snapshotSchemaVersion: 3 as const, compilerVersion: SPECIALIST_SNAPSHOT_V3_COMPILER_VERSION, validatorVersion: SPECIALIST_SNAPSHOT_V3_VALIDATOR_VERSION, canonicalContractRegistryVersion: SPECIALIST_SNAPSHOT_V3_REGISTRY_VERSION,
    route: { routeId: GREEK_ROOT_ROUTE, routeVersion: "v1" as const }, recipe: { recipeKey: GREEK_ROOT_ROUTE, recipeVersion: "v1" as const }, payload: { kind: "greek_root_lesson_v1" as const, version: 1 as const, resolvedLesson: lesson, teaching },
    runtime: { adapterKey: "greek_root_v1" as const, rendererKey: "greek_root_guided" as const, sourceClass: lesson.sourceClass }, assignment: { ...assignment, assignmentKey: lesson.assignmentKey, generationSource: "adle_composer_v1", itemCount: items.length }, taxonomy: { microSkillKey: GREEK_ROOT_SKILL },
    words, activities, segments: [{ segmentId: "lesson", wordSnapshotIds: words.map(w => w.canonicalWordId), activityIds: activities.map(a => a.activityId) }],
    contentVersions: [{ authorityType: "release_manifest", authorityId: release.releaseManifestId, version: "2", sourceHash: release.releaseManifestSha256 }, { authorityType: "activation_revision", authorityId: release.activationRevisionId, version: "2", sourceHash: fingerprintSnapshotValue(release) }, { authorityType: "dependency_set", authorityId: release.releaseManifestId, version: "2", sourceHash: release.dependencyFingerprint }, ...lesson.facts.words.map(w => ({ authorityType: "teaching_content", authorityId: `${w.canonicalWordId}:${w.senseId}`, version: "1", sourceHash: w.sourceFingerprint }))], release,
    provenance: { sourceKind: "compiled_specialist_assignment" as const, fingerprintAlgorithm: "sha256" as const, fingerprintVersion: 1 as const } };
}
export type CompiledGreekRootSnapshotV3 = ReturnType<typeof snapshotCore> & { provenance: ReturnType<typeof snapshotCore>["provenance"] & { sourceFingerprint: string } };
export function compileGreekRootSnapshotV3(input: { lesson: GreekRootCanonicalLessonV1; assignment: GreekAssignmentIdentity; release: GreekReleaseBinding }, options: { allowSynthetic?: boolean } = {}) {
  if (!validateCanonicalGreekRootLesson(input.lesson, options) || !identityValid(input.assignment) || input.assignment.childId !== input.lesson.childId || !greekReleaseBindingValid(input.release)) throw new Error("greek_snapshot_input_invalid");
  const core = snapshotCore(structuredClone(input.lesson), structuredClone(input.assignment), structuredClone(input.release));
  const snapshot: CompiledGreekRootSnapshotV3 = { ...core, provenance: { ...core.provenance, sourceFingerprint: fingerprintSnapshotValue(core) } };
  const lessonRouteMetadata = { metadataSchemaVersion: 2 as const, route: snapshot.route, recipe: snapshot.recipe, payload: { kind: snapshot.payload.kind, version: 1 }, curriculumRelease: structuredClone(input.release) };
  return { snapshot, items: greekAssignmentItems(input.lesson,input.assignment), lessonRouteMetadata };
}
export function validateGreekRootSnapshotV3(value: unknown, context: { allowSynthetic?: boolean; lessonRouteMetadata?: unknown; items?: readonly GreekAssignmentItem[]; assignment?: GreekAssignmentIdentity; expectedRelease?: GreekReleaseBinding } = {}): GreekSnapshotValidation {
  try {
    const snapshot = value as CompiledGreekRootSnapshotV3;
    if (!snapshot || !validateCanonicalGreekRootLesson(snapshot.payload?.resolvedLesson, context) || !greekReleaseBindingValid(snapshot.release)) return { ok: false, reason: "greek_snapshot_payload_invalid" };
    const assignment: GreekAssignmentIdentity = { childId: snapshot.assignment.childId, parentUserId: snapshot.assignment.parentUserId, date: snapshot.assignment.date };
    const expected = compileGreekRootSnapshotV3({ lesson: snapshot.payload.resolvedLesson, assignment, release: snapshot.release }, context);
    if (canonicalSnapshotJson(snapshot) !== canonicalSnapshotJson(expected.snapshot)) return { ok: false, reason: "greek_snapshot_semantics_or_hash_mismatch" };
    if (context.lessonRouteMetadata !== undefined && canonicalSnapshotJson(context.lessonRouteMetadata) !== canonicalSnapshotJson(expected.lessonRouteMetadata)) return { ok: false, reason: "greek_snapshot_metadata_mismatch" };
    if (context.items !== undefined && canonicalSnapshotJson(context.items) !== canonicalSnapshotJson(expected.items)) return { ok: false, reason: "greek_snapshot_item_binding_mismatch" };
    if (context.assignment && canonicalSnapshotJson(assignment) !== canonicalSnapshotJson(context.assignment) || context.expectedRelease && canonicalSnapshotJson(snapshot.release) !== canonicalSnapshotJson(context.expectedRelease)) return { ok: false, reason: "greek_snapshot_external_authority_mismatch" };
    return { ok: true, snapshot };
  } catch { return { ok: false, reason: "greek_snapshot_malformed" }; }
}
