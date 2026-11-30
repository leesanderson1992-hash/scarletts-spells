import { applyCanonicalGuidedFacts } from "./canonical-guided-facts";
import { fingerprintSnapshotValue } from "../composable-lesson/canonical-fingerprint";
import { buildConvergenceLessonForSets } from "./convergence-preview";
import { validateFrozenConvergenceAssignment } from "./frozen-convergence-validation";
export { validateFrozenConvergenceAssignment } from "./frozen-convergence-validation";
import { compileContextualChoiceSnapshot, evaluateContextualChoice, validateContextualChoiceContent,
  type ContextualChoiceContent, type ContextualChoiceResponse, type FrozenContextualChoiceSnapshot } from "./contextual-choice-contract";
import type { QueuedContrastItem } from "./contrast-set-selection";
import type { HomophoneLessonSnapshotV1 } from "./lesson";

/** One immutable selection owns both the guided lesson and independent context check. */
export type FrozenConvergenceAssignment = {
  schemaVersion: 1;
  snapshotSchemaVersion: 3;
  route: { routeId: "homophone_contextual_choice"; routeVersion: "v1" };
  recipe: { recipeKey: "homophone_contextual_choice"; recipeVersion: "v1" };
  payload: { kind: "homophone_contextual_lesson_v1"; version: 1 };
  assignment: { generationSource: "adle_composer_v1"; itemCount: number };
  microSkillKey: string;
  guidedLesson: HomophoneLessonSnapshotV1;
  contextCheck: FrozenContextualChoiceSnapshot;
  selectedSetKeys: string[];
  selectedSets: Array<{ setKey: string; revision: number; semanticFingerprint: string }>;
  sourceFingerprint: string;
  provenance: { sourceFingerprint: string };
};

export function compileConvergenceAssignment(input: {
  content: ContextualChoiceContent;
  queuedItems: readonly QueuedContrastItem[];
  masteredWordIds: ReadonlySet<string>;
  rotationIndex: number;
}): FrozenConvergenceAssignment | null {
  validateContextualChoiceContent(input.content);
  const contextCheck = compileContextualChoiceSnapshot(input);
  if (!contextCheck) return null;
  const selectedSetKeys = contextCheck.selectedSets.map(set => set.setKey);
  const guidedLesson = applyCanonicalGuidedFacts(buildConvergenceLessonForSets(input.content.microSkillKey, selectedSetKeys).snapshot, input.content);
  const guidedSets = guidedLesson.lesson.contrastSets ?? [];
  if (guidedSets.length !== contextCheck.selectedSets.length || guidedSets.some((set, index) =>
    set.setKey !== contextCheck.selectedSets[index].setKey
      || set.members.join("\u0000") !== contextCheck.selectedSets[index].members.map(member => member.word).join("\u0000"))) {
    throw new Error("homophone_convergence_guided_context_set_mismatch");
  }
  const body = { schemaVersion: 1 as const, snapshotSchemaVersion: 3 as const,
    route: { routeId: "homophone_contextual_choice" as const, routeVersion: "v1" as const },
    recipe: { recipeKey: "homophone_contextual_choice" as const, recipeVersion: "v1" as const },
    payload: { kind: "homophone_contextual_lesson_v1" as const, version: 1 as const },
    assignment: { generationSource: "adle_composer_v1" as const, itemCount: contextCheck.questions.length },
    microSkillKey: input.content.microSkillKey, guidedLesson, contextCheck, selectedSetKeys,
    selectedSets: contextCheck.selectedSets.map(set => ({ setKey: set.setKey, revision: set.revision,
      semanticFingerprint: set.semanticFingerprint })) };
  // JSONB snapshots omit optional undefined display fields; fingerprint the
  // exact serialised value that will be persisted and replayed.
  const frozen = JSON.parse(JSON.stringify(body)) as typeof body;
  const sourceFingerprint = fingerprintSnapshotValue(frozen);
  return { ...frozen, sourceFingerprint, provenance: { sourceFingerprint } };
}

/** The completion boundary consumes only the frozen independent sentences. */
export function evaluateFrozenConvergenceAssignment(input: {
  assignment: unknown;
  responses: readonly ContextualChoiceResponse[];
}) {
  if (!validateFrozenConvergenceAssignment(input.assignment))
    throw new Error("homophone_convergence_assignment_invalid");
  return evaluateContextualChoice({ snapshot: input.assignment.contextCheck, responses: input.responses });
}
