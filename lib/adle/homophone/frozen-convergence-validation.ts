import {fingerprintSnapshotValue} from "../composable-lesson/canonical-fingerprint-browser";
import {guidedSnapshotIssues} from "./guided-snapshot-validation";
import type {FrozenConvergenceAssignment} from "./convergence-assignment";

export function validateFrozenConvergenceAssignment(value: unknown): value is FrozenConvergenceAssignment {
  if (!value || typeof value !== "object") return false;
  const candidate = value as FrozenConvergenceAssignment;
  try {
    if (candidate.schemaVersion !== 1 || candidate.snapshotSchemaVersion !== 3
      || candidate.route?.routeId !== "homophone_contextual_choice"
      || candidate.route.routeVersion !== "v1" || !candidate.microSkillKey
      || candidate.recipe?.recipeKey !== "homophone_contextual_choice" || candidate.recipe.recipeVersion !== "v1"
      || candidate.payload?.kind !== "homophone_contextual_lesson_v1" || candidate.payload.version !== 1
      || candidate.assignment?.generationSource !== "adle_composer_v1"
      || candidate.assignment.itemCount !== candidate.contextCheck?.questions.length
      || candidate.contextCheck?.microSkillKey !== candidate.microSkillKey
      || candidate.guidedLesson?.microSkillKey !== candidate.microSkillKey
      || !Array.isArray(candidate.selectedSetKeys) || candidate.selectedSetKeys.length < 1
      || candidate.selectedSetKeys.length > 3 || new Set(candidate.selectedSetKeys).size !== candidate.selectedSetKeys.length
      || candidate.selectedSetKeys.join("\u0000") !== candidate.contextCheck.selectedSets.map(set => set.setKey).join("\u0000")
      || candidate.selectedSets.length !== candidate.contextCheck.selectedSets.length
      || candidate.selectedSets.some((set, index) => set.setKey !== candidate.contextCheck.selectedSets[index].setKey
        || set.revision !== candidate.contextCheck.selectedSets[index].revision
        || set.semanticFingerprint !== candidate.contextCheck.selectedSets[index].semanticFingerprint)
      || candidate.provenance?.sourceFingerprint !== candidate.sourceFingerprint) return false;
    const guided = candidate.guidedLesson;
    if (guidedSnapshotIssues(guided, true).length) return false;
    const selected = candidate.contextCheck.selectedSets;
    const guidedSets = guided.lesson.contrastSets ?? [];
    if (guidedSets.length !== selected.length || guidedSets.some((set, index) => set.setKey !== selected[index].setKey
      || set.members.join("\u0000") !== selected[index].members.map(member => member.word).join("\u0000"))) return false;
    const selectedIds = new Set(selected.map(set => set.setId));
    const questions = candidate.contextCheck.questions;
    if (!questions.length || new Set(questions.map(question => question.questionId)).size !== questions.length
      || questions.some(question => !selectedIds.has(question.setId) || question.evidenceMode !== "independent_sentence"
        || question.optionWordIds.join("\u0000") !== selected.find(set => set.setId === question.setId)?.members.map(member => member.canonicalWordId).join("\u0000")
        || !question.optionWordIds.includes(question.correctWordId))) return false;
    for (const set of selected) {
      if (!set.setId || !set.setKey || set.revision < 1 || !/^[a-f0-9]{64}$/.test(set.semanticFingerprint)
        || set.members.length < 2 || set.members.length > 3 || new Set(set.members.map(member => member.canonicalWordId)).size !== set.members.length
        || set.members.some(member => !member.intendedSense || !member.grammaticalRole || !member.teachingSentence)) return false;
      const tested = new Set(questions.filter(question => question.setId === set.setId).map(question => question.correctWordId));
      if (set.members.some(member => !tested.has(member.canonicalWordId))) return false;
    }
    const { sourceFingerprint: _ignored, provenance: _ignoredProvenance, ...body } = candidate;
    void _ignored;
    void _ignoredProvenance;
    return fingerprintSnapshotValue(body) === candidate.sourceFingerprint;
  } catch { return false; }
}

