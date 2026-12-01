import type { OrderedBuildSnapshot } from "@/components/adle/activities/shared/ordered-build-engine";
import { LESSON_REFLECTION_MAX_RESPONSE_LENGTH } from "@/lib/adle/lesson-reflection";
import type { LatinRootLessonContent } from "@/lib/adle/morphology/latin-root-lesson";
import { latinRootTreeBuildModel } from "@/lib/adle/morphology/latin-root-tree-build";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";

/** Proposed, unregistered progress contract. Context must first pass the future
 * canonical/snapshot validator; this module grants no curriculum authority. */
export interface GreekRootProgressContext {
  content: LatinRootLessonContent;
  oraclePageCount: number;
  words: readonly {
    id: string;
    rootRange: { start: number; end: number };
    forgeBankPieceIds: readonly string[];
    expectedForgePieceIds: readonly string[];
    /** Derived from the validated primary analysis when tree parts expose ancestry. */
    canonicalForgePartCount?: number;
    archeryChoices: readonly { id: string; correct: boolean }[];
  }[];
}
export const GREEK_ROOT_STAGES = ["oracle", "tree", "javelin", "discus", "forge", "archery", "trial"] as const;
export type GreekRootStage = typeof GREEK_ROOT_STAGES[number];
type Misses = Record<string, number>;
export interface GreekRootProgressV1 {
  schemaVersion: 1; contentId: string; stage: GreekRootStage; frontier: GreekRootStage;
  oracle: { pageIndex: number; complete: boolean };
  tree: { familyId: string; activeWordByFamily: Record<string, string>; familyProgress: Record<string, OrderedBuildSnapshot> };
  javelin: { activeWordId: string; cutsByWord: Record<string, number[]>; missesByWord: Misses };
  discus: { connectedWordIds: string[]; missesByWord: Misses };
  forge: { activeWordId: string; progressByWord: Record<string, { placedIds: (string | null)[]; placementSignature: string; weldedJoinIndices: number[]; completed: boolean }> };
  archery: { phase: "ready" | "active" | "complete"; roundOrder: string[]; roundIndex: number; answers: Record<string, { selectedChoiceId: string; correct: boolean }> };
  trial: { phase: "cover" | "dictate" | "reflect"; activeWordId: string; coverStates: Record<string, { state: "look" | "cover" | "write" | "check"; attempt: string }>; coverAttempts: Record<string, string>; sentenceDrafts: Record<string, string>; sentenceAttempts: Record<string, string>; reflection: string; finished: boolean };
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const integer = (v: unknown, max: number) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= max;
const keys = (v: unknown, allowed: readonly string[]): v is Record<string, unknown> => record(v) && Object.keys(v).every(k => allowed.includes(k));
const unique = (values: readonly unknown[]) => new Set(values).size === values.length;
const idList = (v: unknown, ids: readonly string[]): v is string[] => Array.isArray(v) && unique(v) && v.every(id => typeof id === "string" && ids.includes(id));
const same = (a: unknown, b: unknown) => semanticJson(a) === semanticJson(b);
export const greekForgePlacementSignature = (placedIds: readonly (string | null)[]) => semanticJson(placedIds);

function validContext(c: GreekRootProgressContext): boolean {
  const words = c.content.families.flatMap(f => f.words);
  const ids = words.map(w => w.id);
  const wordById = new Map(words.map(w => [w.id, w]));
  return !!c.content.id && ids.length === 5 && unique(ids) && c.content.families.length >= 1 && c.content.families.length <= 2 && unique(c.content.families.map(f => f.id)) &&
    c.content.families.every(f => f.origin === "Greek" && f.words.length >= 1) && integer(c.oraclePageCount, 100) && c.oraclePageCount > 0 &&
    c.words.length === ids.length && unique(c.words.map(w => w.id)) && c.words.every(w => {
      // Family presentation order can differ from the immutable lesson roster.
      // Match the canonical word by identity without changing activity order.
      const word = wordById.get(w.id);
      return !!word && integer(w.rootRange.start, word.word.length) &&
      integer(w.rootRange.end, word.word.length) && w.rootRange.start < w.rootRange.end && (w.rootRange.start > 0 || w.rootRange.end < word.word.length || word.parts.length === 1) &&
      w.expectedForgePieceIds.length >= 1 && (w.canonicalForgePartCount===undefined||integer(w.canonicalForgePartCount,word.word.length)&&w.canonicalForgePartCount>0) && w.expectedForgePieceIds.length === (w.canonicalForgePartCount??word.parts.length) && unique(w.expectedForgePieceIds) &&
      unique(w.forgeBankPieceIds) && w.forgeBankPieceIds.every(id => typeof id === "string" && !!id) && w.expectedForgePieceIds.every(id => w.forgeBankPieceIds.includes(id)) &&
      w.archeryChoices.length >= 2 && unique(w.archeryChoices.map(a => a.id)) && w.archeryChoices.every(a => !!a.id && typeof a.correct === "boolean") && w.archeryChoices.filter(a => a.correct).length === 1;
    });
}
export function initialGreekRootProgress(c: GreekRootProgressContext): GreekRootProgressV1 {
  if (!validContext(c)) throw new Error("greek_progress_context_invalid");
  const first = c.words[0].id;
  return { schemaVersion: 1, contentId: c.content.id, stage: "oracle", frontier: "oracle", oracle: { pageIndex: 0, complete: false },
    tree: { familyId: c.content.families[0].id, activeWordByFamily: {}, familyProgress: {} },
    javelin: { activeWordId: first, cutsByWord: {}, missesByWord: {} }, discus: { connectedWordIds: [], missesByWord: {} },
    forge: { activeWordId: first, progressByWord: {} }, archery: { phase: "ready", roundOrder: [], roundIndex: 0, answers: {} },
    trial: { phase: "cover", activeWordId: first, coverStates: {}, coverAttempts: {}, sentenceDrafts: {}, sentenceAttempts: {}, reflection: "", finished: false } };
}
function treesValid(p: GreekRootProgressV1, c: GreekRootProgressContext): boolean {
  const ids = c.content.families.map(f => f.id);
  if (!ids.includes(p.tree.familyId) || !keys(p.tree.activeWordByFamily, ids) || !keys(p.tree.familyProgress, ids)) return false;
  if (Object.entries(p.tree.activeWordByFamily).some(([id, word]) => !c.content.families.find(f => f.id === id)!.words.some(w => w.id === word))) return false;
  return Object.entries(p.tree.familyProgress).every(([id, s]) => {
    const model = latinRootTreeBuildModel(c.content.families.find(f => f.id === id)!);
    if (!keys(s, ["placements", "completedTargetIds"]) || !keys(s.placements, model.targets.map(t => t.id)) || !idList(s.completedTargetIds, model.targets.map(t => t.id))) return false;
    const used = new Set<string>();
    if (Object.entries(s.placements).some(([targetId, placement]) => {
      const t = model.targets.find(t => t.id === targetId)!;
      return !Array.isArray(placement) || placement.length !== t.expectedPieceIds.length || placement.some(piece => {
        if (piece === null) return false;
        if (typeof piece !== "string" || used.has(piece) || !model.pieces.some(p => p.id === piece)) return true;
        used.add(piece); return false;
      });
    })) return false;
    // Validate the actual shared model's accepted pieces, not a completion flag.
    return s.completedTargetIds.every(id => { const t = model.targets.find(t => t.id === id)!; const a = s.placements[id];
      return Array.isArray(a) && a.length === t.expectedPieceIds.length && a.every((piece, i) => piece !== null && (piece === t.expectedPieceIds[i] || t.acceptedPieceIdsBySlot?.[i]?.includes(piece))); });
  });
}
function treesComplete(p: GreekRootProgressV1, c: GreekRootProgressContext) { return c.content.families.every(f => p.tree.familyProgress[f.id]?.completedTargetIds.length === f.words.length); }
function rootCuts(c: GreekRootProgressContext, id: string) { const w = c.words.find(w => w.id === id)!; const text = c.content.families.flatMap(f => f.words).find(w => w.id === id)!.word;
  return [w.rootRange.start, w.rootRange.end].filter(n => n > 0 && n < text.length); }
function javelinComplete(p: GreekRootProgressV1, c: GreekRootProgressContext) { return c.words.every(w => Object.hasOwn(p.javelin.cutsByWord,w.id) && rootCuts(c, w.id).every(n => p.javelin.cutsByWord[w.id]?.includes(n))); }
function forgeValid(p: GreekRootProgressV1, c: GreekRootProgressContext): boolean {
  if (!keys(p.forge.progressByWord, c.words.map(w => w.id))) return false;
  return Object.entries(p.forge.progressByWord).every(([id, f]) => {
    const w = c.words.find(w => w.id === id)!;
    if (!keys(f, ["placedIds", "placementSignature", "weldedJoinIndices", "completed"]) || !Array.isArray(f.placedIds) || f.placedIds.length !== w.expectedForgePieceIds.length ||
      f.placedIds.some(id => id !== null && (typeof id !== "string" || !w.forgeBankPieceIds.includes(id))) || !unique(f.placedIds.filter(id => id !== null)) ||
      f.placementSignature !== greekForgePlacementSignature(f.placedIds) || !Array.isArray(f.weldedJoinIndices) || !unique(f.weldedJoinIndices) ||
      f.weldedJoinIndices.some(i => !integer(i, f.placedIds.length - 2) || f.placedIds[i] === null || f.placedIds[i + 1] === null) || typeof f.completed !== "boolean") return false;
    return !f.completed || (same(f.placedIds, w.expectedForgePieceIds) && f.weldedJoinIndices.length === w.expectedForgePieceIds.length - 1);
  });
}
function archeryValid(p: GreekRootProgressV1, c: GreekRootProgressContext): boolean {
  const a = p.archery, ids = c.words.map(w => w.id);
  if (!["ready", "active", "complete"].includes(a.phase) || !idList(a.roundOrder, ids) || !integer(a.roundIndex, ids.length) || !keys(a.answers, ids)) return false;
  if (a.phase === "ready") return a.roundOrder.length === 0 && a.roundIndex === 0 && Object.keys(a.answers).length === 0;
  if (a.roundOrder.length !== ids.length || Object.keys(a.answers).length !== a.roundIndex || (a.phase === "complete") !== (a.roundIndex === ids.length)) return false;
  return a.roundOrder.slice(0, a.roundIndex).every(id => {
    const answer = a.answers[id], w = c.words.find(w => w.id === id)!;
    return keys(answer, ["selectedChoiceId", "correct"]) && typeof answer.selectedChoiceId === "string" && typeof answer.correct === "boolean" &&
      w.archeryChoices.some(choice => choice.id === answer.selectedChoiceId && choice.correct === answer.correct);
  });
}
export function greekRootProgressValid(value: unknown, c: GreekRootProgressContext): value is GreekRootProgressV1 {
  try {
    if (!validContext(c) || !keys(value, ["schemaVersion", "contentId", "stage", "frontier", "oracle", "tree", "javelin", "discus", "forge", "archery", "trial"])) return false;
    const p = value as unknown as GreekRootProgressV1, ids = c.words.map(w => w.id);
    const misses = (v: unknown) => keys(v, ids) && Object.values(v).every(n => integer(n, Number.MAX_SAFE_INTEGER));
    const answers = (v: unknown, max: number) => keys(v, ids) && Object.values(v).every(s => typeof s === "string" && s.length <= max);
    if (p.schemaVersion !== 1 || p.contentId !== c.content.id || !GREEK_ROOT_STAGES.includes(p.stage) || !GREEK_ROOT_STAGES.includes(p.frontier) || GREEK_ROOT_STAGES.indexOf(p.stage) > GREEK_ROOT_STAGES.indexOf(p.frontier) ||
      !keys(p.oracle, ["pageIndex", "complete"]) || !integer(p.oracle.pageIndex, c.oraclePageCount - 1) || typeof p.oracle.complete !== "boolean" ||
      !keys(p.tree, ["familyId", "activeWordByFamily", "familyProgress"]) || !treesValid(p, c) ||
      !keys(p.javelin, ["activeWordId", "cutsByWord", "missesByWord"]) || !ids.includes(p.javelin.activeWordId) || !keys(p.javelin.cutsByWord, ids) || !misses(p.javelin.missesByWord) ||
      Object.entries(p.javelin.cutsByWord).some(([id, cuts]) => !Array.isArray(cuts) || !unique(cuts) || cuts.some(n => !rootCuts(c, id).includes(n))) ||
      !keys(p.discus, ["connectedWordIds", "missesByWord"]) || !idList(p.discus.connectedWordIds, ids) || !misses(p.discus.missesByWord) ||
      !keys(p.forge, ["activeWordId", "progressByWord"]) || !ids.includes(p.forge.activeWordId) || !forgeValid(p, c) ||
      !keys(p.archery, ["phase", "roundOrder", "roundIndex", "answers"]) || !archeryValid(p, c) ||
      !keys(p.trial, ["phase", "activeWordId", "coverStates", "coverAttempts", "sentenceDrafts", "sentenceAttempts", "reflection", "finished"]) ||
      !["cover", "dictate", "reflect"].includes(p.trial.phase) || !ids.includes(p.trial.activeWordId) || !keys(p.trial.coverStates, ids) ||
      Object.entries(p.trial.coverStates).some(([id, s]) => !keys(s, ["state", "attempt"]) || !["look", "cover", "write", "check"].includes(s.state) || typeof s.attempt !== "string" || s.attempt.length > 200 ||
        (s.state === "check" ? !Object.hasOwn(p.trial.coverAttempts, id) || p.trial.coverAttempts[id] !== s.attempt : Object.hasOwn(p.trial.coverAttempts, id))) ||
      !answers(p.trial.coverAttempts, 200) || !answers(p.trial.sentenceDrafts, 1000) || !answers(p.trial.sentenceAttempts, 1000) ||
      Object.values(p.trial.coverAttempts).some(a => !a.trim()) || Object.values(p.trial.sentenceAttempts).some(a => !a.trim()) ||
      typeof p.trial.reflection !== "string" || p.trial.reflection.length > LESSON_REFLECTION_MAX_RESPONSE_LENGTH || typeof p.trial.finished !== "boolean") return false;
    const step = GREEK_ROOT_STAGES.indexOf(p.frontier);
    if ((step >= 1 && !p.oracle.complete) || (step >= 2 && !treesComplete(p, c)) || (step >= 3 && !javelinComplete(p, c)) ||
      (step >= 4 && p.discus.connectedWordIds.length !== ids.length) || (step >= 5 && !ids.every(id => p.forge.progressByWord[id]?.completed)) ||
      (step >= 6 && p.archery.phase !== "complete")) return false;
    if (p.trial.phase !== "cover" && !ids.every(id => Object.hasOwn(p.trial.coverAttempts, id))) return false;
    if (p.trial.phase === "reflect" && !ids.every(id => Object.hasOwn(p.trial.sentenceAttempts, id))) return false;
    const active = ids.indexOf(p.trial.activeWordId);
    if (p.trial.phase === "cover" && (Object.keys(p.trial.sentenceDrafts).length || Object.keys(p.trial.sentenceAttempts).length || p.trial.reflection)) return false;
    if (p.trial.phase === "dictate" && p.trial.reflection) return false;
    for (const id of Object.keys(p.trial.coverAttempts)) if (p.trial.coverStates[id]?.state !== "check" || p.trial.coverStates[id]?.attempt !== p.trial.coverAttempts[id]) return false;
    for (const id of Object.keys(p.trial.sentenceAttempts)) if (p.trial.sentenceDrafts[id] !== p.trial.sentenceAttempts[id]) return false;
    if (p.trial.phase !== "reflect") {
      const attempts = p.trial.phase === "cover" ? p.trial.coverAttempts : p.trial.sentenceAttempts;
      if (ids.slice(0, active).some(id => !Object.hasOwn(attempts, id)) || ids.slice(active + 1).some(id => Object.hasOwn(attempts, id) || Object.hasOwn(p.trial.phase === "cover" ? p.trial.coverStates : p.trial.sentenceDrafts, id))) return false;
    }
    const blank = initialGreekRootProgress(c);
    for (const owner of GREEK_ROOT_STAGES.slice(GREEK_ROOT_STAGES.indexOf(p.frontier) + 1)) if (!same(p[owner], blank[owner])) return false;
    return !p.trial.finished || ready(p, c);
  } catch { return false; }
}
function ready(p: GreekRootProgressV1, c: GreekRootProgressContext) { return p.stage === "trial" && p.trial.phase === "reflect" && p.oracle.complete && treesComplete(p, c) && javelinComplete(p, c) &&
  p.discus.connectedWordIds.length === c.words.length && c.words.every(w => p.forge.progressByWord[w.id]?.completed && Object.hasOwn(p.trial.coverAttempts, w.id) && Object.hasOwn(p.trial.sentenceAttempts, w.id)) &&
  p.archery.phase === "complete" && !!p.trial.reflection.trim(); }
export function greekRootReadyToFinish(p: unknown, c: GreekRootProgressContext): p is GreekRootProgressV1 { return greekRootProgressValid(p, c) && ready(p, c); }

export function greekRootProgressTransitionValid(previous: unknown, next: unknown, c: GreekRootProgressContext): boolean {
  if (!greekRootProgressValid(next, c) || next.trial.finished) return false;
  if (previous == null) return same(next, initialGreekRootProgress(c));
  if (!greekRootProgressValid(previous, c) || previous.trial.finished) return false;
  const p = previous, n = next;
  const frontier = GREEK_ROOT_STAGES.indexOf(p.frontier);
  if (GREEK_ROOT_STAGES.indexOf(n.frontier) !== Math.max(frontier, GREEK_ROOT_STAGES.indexOf(n.stage))) return false;
  // Only the activity that owned the previous checkpoint may add facts.
  // Navigation itself never authorises edits to the destination or a future stage.
  for (const owner of GREEK_ROOT_STAGES) if (!same(p[owner], n[owner]) && p.stage !== owner) return false;
  if (p.stage === "trial") {
    const allowed: Record<GreekRootProgressV1["trial"]["phase"], readonly string[]> = {
      cover: ["activeWordId", "coverStates", "coverAttempts", "phase"],
      dictate: ["activeWordId", "sentenceDrafts", "sentenceAttempts", "phase"],
      reflect: ["reflection"],
    };
    for (const key of Object.keys(p.trial) as (keyof GreekRootProgressV1["trial"])[])
      if (!same(p.trial[key], n.trial[key]) && !allowed[p.trial.phase].includes(key)) return false;
    const phases = ["cover", "dictate", "reflect"];
    if (phases.indexOf(n.trial.phase) < phases.indexOf(p.trial.phase) || phases.indexOf(n.trial.phase) > phases.indexOf(p.trial.phase) + 1) return false;
    for (const name of ["coverStates", "coverAttempts", "sentenceDrafts", "sentenceAttempts"] as const)
      for (const id of new Set([...Object.keys(p.trial[name]), ...Object.keys(n.trial[name])]))
        if (!same(p.trial[name][id], n.trial[name][id]) && id !== p.trial.activeWordId) return false;
    for (const [id] of Object.entries(n.trial.coverAttempts)) if (!Object.hasOwn(p.trial.coverAttempts, id) && p.trial.coverStates[id]?.state !== "write") return false;
    if (p.trial.activeWordId !== n.trial.activeWordId) {
      const attempts = p.trial.phase === "cover" ? n.trial.coverAttempts : n.trial.sentenceAttempts;
      if (!Object.hasOwn(attempts, p.trial.activeWordId)) return false;
    }
  }
  if (GREEK_ROOT_STAGES.indexOf(n.stage) > GREEK_ROOT_STAGES.indexOf(p.stage) + 1) return false;
  const newCover = Object.keys(n.trial.coverAttempts).some(id => !Object.hasOwn(p.trial.coverAttempts, id));
  const newSentence = Object.keys(n.trial.sentenceAttempts).some(id => !Object.hasOwn(p.trial.sentenceAttempts, id));
  if (newCover && !(p.stage === "trial" && p.trial.phase === "cover" && n.stage === "trial")) return false;
  if (newSentence && !(p.stage === "trial" && p.trial.phase === "dictate" && n.stage === "trial")) return false;
  if (p.oracle.complete && !n.oracle.complete) return false;
  if (!p.oracle.complete && n.oracle.pageIndex > p.oracle.pageIndex + 1) return false;
  if (!p.oracle.complete && n.oracle.complete && n.oracle.pageIndex !== c.oraclePageCount - 1) return false;
  for (const name of ["coverAttempts", "sentenceAttempts"] as const) for (const [id, text] of Object.entries(p.trial[name])) if (n.trial[name][id] !== text) return false;
  for (const [id, s] of Object.entries(p.tree.familyProgress)) for (const word of s.completedTargetIds)
    if (!n.tree.familyProgress[id]?.completedTargetIds.includes(word) || !same(s.placements[word], n.tree.familyProgress[id].placements[word])) return false;
  for (const w of c.words) if (Object.hasOwn(p.javelin.cutsByWord,w.id) && rootCuts(c, w.id).every(cut => p.javelin.cutsByWord[w.id]?.includes(cut)) && !same(p.javelin.cutsByWord[w.id], n.javelin.cutsByWord[w.id])) return false;
  if (p.discus.connectedWordIds.some(id => !n.discus.connectedWordIds.includes(id))) return false;
  for (const [id, f] of Object.entries(p.forge.progressByWord)) {
    const after = n.forge.progressByWord[id];
    if (f.completed && !same(f, after)) return false;
    if (after && !same(f.placedIds, after.placedIds) && after.weldedJoinIndices.length) return false;
    if (after && same(f.placedIds, after.placedIds) && f.weldedJoinIndices.some(i => !after.weldedJoinIndices.includes(i))) return false;
  }
  for (const name of ["javelin", "discus"] as const) for (const [id, count] of Object.entries(p[name].missesByWord)) if ((n[name].missesByWord[id] ?? 0) < count) return false;
  if (p.archery.phase !== "ready" && !same(p.archery.roundOrder, n.archery.roundOrder)) return false;
  for (const [id, answer] of Object.entries(p.archery.answers)) if (!same(answer, n.archery.answers[id])) return false;
  return true;
}
