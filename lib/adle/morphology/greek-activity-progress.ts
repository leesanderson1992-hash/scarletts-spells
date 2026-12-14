import type { LatinRootPartRole } from "@/lib/adle/morphology/latin-root-morphology";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";

/** Structural match for the isolated Greek progress proposal, without importing
 * an unregistered route. Caller supplies the frozen snapshot IDs. */
export interface GreekForgePiece { id: string; text: string; role: LatinRootPartRole; gloss: string }
export function greekForgeBank(tiles: readonly GreekForgePiece[], parts: readonly Omit<GreekForgePiece, "id">[]): GreekForgePiece[] {
  const bankParts = [...parts, { text: "tele", role: "root" as const, gloss: "far" }, { text: "micro", role: "root" as const, gloss: "small" }];
  const alternatives = bankParts.filter((part, at) => !tiles.some(tile => tile.text === part.text) && bankParts.findIndex(other => other.text === part.text) === at).map((part, at) => ({ ...part, id: `distractor-${at}` }));
  return [...tiles, ...alternatives].sort((left, right) => left.text.localeCompare(right.text));
}
export interface GreekForgeProgress {
  placedIds: (string | null)[]; placementSignature: string;
  weldedJoinIndices: number[]; completed: boolean;
  /** Prefix Forge keeps the explanation visible until the retry resets the rail. */
  retryPending?: boolean;
}
export interface UntimedRoundProgress {
  phase: "ready" | "active" | "complete"; roundOrder: string[]; roundIndex: number;
  answers: Record<string, { selectedChoiceId: string; correct: boolean }>;
}
export interface UntimedRoundPrompt {
  id: string; answer: string;
  choices: readonly { id: string; text: string }[];
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const only = (v: unknown, names: string[]): v is Record<string, unknown> => record(v) && Object.keys(v).every(k => names.includes(k));
const unique = (v: readonly unknown[]) => new Set(v).size === v.length;
export const forgeSignature = (ids: readonly (string | null)[]) => semanticJson(ids);
export function emptyForgeProgress(count: number): GreekForgeProgress {
  const placedIds = Array<string | null>(count).fill(null);
  return { placedIds, placementSignature: forgeSignature(placedIds), weldedJoinIndices: [], completed: false };
}
export function forgeProgressValid(value: unknown, expected: readonly string[], bank: readonly string[], options: { allowRetryPending?: boolean } = {}): value is GreekForgeProgress {
  if (!only(value, ["placedIds", "placementSignature", "weldedJoinIndices", "completed", ...(options.allowRetryPending ? ["retryPending"] : [])])) return false;
  const p = value as unknown as GreekForgeProgress;
  return expected.length >= 1 && unique(expected) && expected.every(id => bank.includes(id)) && unique(bank) &&
    Array.isArray(p.placedIds) && p.placedIds.length === expected.length && p.placedIds.every(id => id === null || typeof id === "string" && bank.includes(id)) && unique(p.placedIds.filter(id => id !== null)) &&
    p.placementSignature === forgeSignature(p.placedIds) && Array.isArray(p.weldedJoinIndices) && unique(p.weldedJoinIndices) &&
    p.weldedJoinIndices.every(i => Number.isInteger(i) && i >= 0 && i < expected.length - 1 && p.placedIds[i] !== null && p.placedIds[i + 1] !== null) && typeof p.completed === "boolean" &&
    (p.retryPending === undefined || typeof p.retryPending === "boolean") &&
    (!p.retryPending || !p.completed && !p.weldedJoinIndices.length && p.placedIds.every(id => id !== null) && semanticJson(p.placedIds) !== semanticJson(expected)) &&
    (!p.completed || semanticJson(p.placedIds) === semanticJson(expected) && p.weldedJoinIndices.length === expected.length - 1);
}
export function forgeWithRail(previous: GreekForgeProgress, rail: { placedIds: (string | null)[]; completed: boolean }, options: { allowRetryEdit?: boolean } = {}): GreekForgeProgress {
  if (previous.completed || previous.retryPending && (!options.allowRetryEdit || previous.placementSignature === forgeSignature(rail.placedIds))) return previous;
  const same = previous.placementSignature === forgeSignature(rail.placedIds);
  return { placedIds: [...rail.placedIds], placementSignature: forgeSignature(rail.placedIds), weldedJoinIndices: same ? [...previous.weldedJoinIndices] : [], completed: rail.completed };
}
export function forgeWithWeld(previous: GreekForgeProgress, index: number): GreekForgeProgress {
  if (previous.completed || !Number.isInteger(index) || index < 0 || index >= previous.placedIds.length - 1 || previous.placedIds[index] === null || previous.placedIds[index + 1] === null || previous.weldedJoinIndices.includes(index)) return previous;
  return { ...previous, weldedJoinIndices: [...previous.weldedJoinIndices, index] };
}
export const emptyUntimedProgress = (): UntimedRoundProgress => ({ phase: "ready", roundOrder: [], roundIndex: 0, answers: {} });
export function untimedPromptIdsValid(prompts: readonly UntimedRoundPrompt[]) {
  return prompts.length > 0 && unique(prompts.map(p => p.id)) && prompts.every(p => !!p.id && p.choices.length >= 2 && unique(p.choices.map(c => c.id)) && unique(p.choices.map(c => c.text)) && p.choices.every(c => !!c.id && !!c.text) && p.choices.filter(c => c.text === p.answer).length === 1);
}
export function untimedProgressValid(value: unknown, prompts: readonly UntimedRoundPrompt[]): value is UntimedRoundProgress {
  if (!untimedPromptIdsValid(prompts) || !only(value, ["phase", "roundOrder", "roundIndex", "answers"])) return false;
  const p = value as unknown as UntimedRoundProgress, ids = prompts.map(p => p.id);
  if (!Array.isArray(p.roundOrder) || !unique(p.roundOrder) || p.roundOrder.some(id => !ids.includes(id)) || !Number.isInteger(p.roundIndex) || p.roundIndex < 0 || p.roundIndex > ids.length || !only(p.answers, ids)) return false;
  if (p.phase === "ready") return p.roundIndex === 0 && !p.roundOrder.length && !Object.keys(p.answers).length;
  if (!["active", "complete"].includes(p.phase) || p.roundOrder.length !== ids.length || Object.keys(p.answers).length !== p.roundIndex || (p.phase === "complete") !== (p.roundIndex === ids.length)) return false;
  return p.roundOrder.slice(0, p.roundIndex).every(id => {
    const a = p.answers[id], prompt = prompts.find(p => p.id === id)!;
    return only(a, ["selectedChoiceId", "correct"]) && prompt.choices.some(c => c.id === a.selectedChoiceId && a.correct === (c.text === prompt.answer));
  });
}
export function startUntimedRounds(prompts: readonly UntimedRoundPrompt[], order: readonly string[]): UntimedRoundProgress {
  const p: UntimedRoundProgress = { phase: "active", roundOrder: [...order], roundIndex: 0, answers: {} };
  if (!untimedProgressValid(p, prompts)) throw new Error("untimed_round_order_invalid");
  return p;
}
export function recordUntimedChoice(previous: UntimedRoundProgress, prompts: readonly UntimedRoundPrompt[], promptId: string, choiceId: string): UntimedRoundProgress {
  if (!untimedProgressValid(previous, prompts)) throw new Error("untimed_progress_invalid");
  if (previous.phase !== "active" || previous.roundOrder[previous.roundIndex] !== promptId || Object.hasOwn(previous.answers, promptId)) return previous;
  const prompt = prompts.find(p => p.id === promptId)!, choice = prompt.choices.find(c => c.id === choiceId);
  if (!choice) return previous;
  const roundIndex = previous.roundIndex + 1;
  return { ...previous, roundIndex, phase: roundIndex === prompts.length ? "complete" : "active", answers: { ...previous.answers, [promptId]: { selectedChoiceId: choiceId, correct: choice.text === prompt.answer } } };
}

/** An in-flight save may finish after unmount, but cannot update UI or advance.
 * One disabled interaction surface prevents overlapping UI writes; retries send
 * the same immutable logical snapshot. No audio promise participates. */
export function createActivityCheckpointGate() {
  let active = true, generation = 0;
  return {
    run<T>(value: T, save: ((value: T) => void | Promise<void>) | undefined, success: () => void, failure: (error: unknown) => void) {
      const ticket = ++generation;
      if (!save) { if (active) success(); return; }
      void Promise.resolve().then(() => save(value)).then(() => { if (active && ticket === generation) success(); }, error => { if (active && ticket === generation) failure(error); });
    },
    dispose() { active = false; generation += 1; },
  };
}
export function scheduleActivityAdvance(options: { restored: boolean; completed: boolean; delayMs: number; advance: () => void; schedule: (callback: () => void, delay: number) => unknown; clear: (id: unknown) => void }): () => void {
  if (options.restored || !options.completed) return () => undefined;
  let active = true;
  const timer = options.schedule(() => { if (active) options.advance(); }, options.delayMs);
  return () => { active = false; options.clear(timer); };
}
