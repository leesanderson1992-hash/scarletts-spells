import { selectableLearningItems, type LearningItemFact } from "../learning-items";
import { selectPartTwoSkill, type SkillSelectionFacts } from "../composer-skill-selection";
import { ED_SOUND_SKILLS, ED_SOUNDS_CLUSTER, ED_SOUNDS_ROUTE, ED_SOUNDS_WORD_COUNT, edSoundWordIssues, isEdSoundSkill,
  type EdSoundWord, type EdSoundsLesson } from "./contracts";

/** Group only ranking inputs. Original learning-item and resolver identities are immutable. */
export function selectWithEdSoundsGroup(facts: SkillSelectionFacts) {
  const sounds = selectableLearningItems(facts.learningItems).filter(item => isEdSoundSkill(item.microSkillKey) && item.sourceKind !== "stretch_selection");
  if (!sounds.length) return { ...selectPartTwoSkill(facts), sharedRouteId: null, sharedWordBackup:false };
  const representative = sounds[0].microSkillKey;
  const seen = new Set<string>();
  const rankingItems = [...facts.learningItems.filter(item => !isEdSoundSkill(item.microSkillKey)), ...sounds].flatMap(item => {
    if (!isEdSoundSkill(item.microSkillKey)) return [item];
    if (item.sourceKind === "stretch_selection") return [];
    // One word must not manufacture two eligible pending targets.
    if (seen.has(item.canonicalWordId)) return [];
    seen.add(item.canonicalWordId);
    return [{ ...item, microSkillKey: representative }];
  });
  const prerequisites = new Map([...facts.prerequisiteKeysBySkill].map(([skill, keys]) => [
    skill, [...new Set(keys.map(key => isEdSoundSkill(key) ? representative : key))],
  ]));
  prerequisites.set(representative, [...new Set(ED_SOUND_SKILLS.flatMap(skill => facts.prerequisiteKeysBySkill.get(skill) ?? []))]
    .filter(key => !isEdSoundSkill(key)));
  const notYetSecure = new Set(facts.notYetSecureSkillKeys);
  if (ED_SOUND_SKILLS.some(skill => notYetSecure.has(skill))) notYetSecure.add(representative);
  const selected = selectPartTwoSkill({ ...facts, learningItems: rankingItems,
    prerequisiteKeysBySkill: prerequisites, notYetSecureSkillKeys: notYetSecure });
  return { ...selected, sharedRouteId: selected.microSkillKey === representative ? ED_SOUNDS_ROUTE : null, sharedWordBackup:selected.microSkillKey===representative&&seen.size===1 };
}

export function selectEdSoundsLesson(input: {
  childId: string; assignmentKey: string; pool: readonly EdSoundWord[];
  learningItems: readonly LearningItemFact[]; allowOneWordBackup: boolean;
}): { ok: true; lesson: EdSoundsLesson } | { ok: false; blockers: string[] } {
  const queue = selectableLearningItems(input.learningItems).filter(item => item.childId === input.childId
    && isEdSoundSkill(item.microSkillKey) && item.sourceKind !== "stretch_selection");
  const byId = new Map(input.pool.map(word => [word.canonicalWordId, word]));
  if (byId.size !== input.pool.length || new Set(input.pool.map(word => word.word)).size !== input.pool.length)
    return { ok: false, blockers: ["duplicate_pool_word"] };
  if (input.pool.some(word => edSoundWordIssues(word).length)) return { ok: false, blockers: ["reviewed_pool_facts_incomplete"] };
  const valid: LearningItemFact[] = [], blocked: string[] = [], selectedWords = new Set<string>();
  for (const item of queue) {
    const word = byId.get(item.canonicalWordId);
    if (!word || word.microSkillKey !== item.microSkillKey) { blocked.push(item.learningItemId); continue; }
    if (selectedWords.has(item.canonicalWordId)) { blocked.push(item.learningItemId); continue; }
    selectedWords.add(item.canonicalWordId); valid.push(item);
  }
  if (valid.length < (input.allowOneWordBackup ? 1 : 2))
    return { ok: false, blockers: ["insufficient_distinct_published_targets", ...blocked.map(id => `blocked_target:${id}`)] };
  const chosen: LearningItemFact[] = [];
  // Sound contrasts belong to the separate published balloon pool. Four
  // pending words of the same sound must remain eligible together.
  chosen.push(...valid.slice(0, ED_SOUNDS_WORD_COUNT));
  const targets = chosen.map(item => ({ canonicalWordId: item.canonicalWordId,
    senseId: byId.get(item.canonicalWordId)!.senseId, microSkillKey: item.microSkillKey as typeof ED_SOUND_SKILLS[number], learningItemId: item.learningItemId }));
  const words = targets.map(target => byId.get(target.canonicalWordId)!);
  const remaining = input.pool.filter(word => !words.some(selected => selected.canonicalWordId === word.canonicalWordId))
    .sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.canonicalWordId.localeCompare(b.canonicalWordId));
  while (words.length < ED_SOUNDS_WORD_COUNT && remaining.length) {
    const counts = ED_SOUND_SKILLS.map(skill => ({ skill, count: words.filter(word => word.microSkillKey === skill).length }));
    counts.sort((a, b) => a.count - b.count);
    const next = remaining.findIndex(word => word.microSkillKey === counts.find(entry => remaining.some(word => word.microSkillKey === entry.skill))!.skill);
    words.push(remaining.splice(next, 1)[0]);
  }
  if (words.length !== ED_SOUNDS_WORD_COUNT)
    return { ok: false, blockers: ["four_published_words_required"] };
  return { ok: true, lesson: { schemaVersion: 1, routeId: ED_SOUNDS_ROUTE, clusterKey: ED_SOUNDS_CLUSTER,
    assignmentKey: input.assignmentKey, words, targets, microSkillKeys: ED_SOUND_SKILLS.filter(skill => targets.some(target => target.microSkillKey === skill)),
    deferredLearningItemIds: [...blocked, ...valid.filter(item => !chosen.includes(item)).map(item => item.learningItemId)] } };
}
