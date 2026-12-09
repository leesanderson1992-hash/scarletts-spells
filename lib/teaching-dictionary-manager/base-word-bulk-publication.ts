import "server-only";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";

import { BASE_PUBLISH_BATCH_SIZE, type BasePublishChoice } from "./base-word-publication-contract";
export type { BasePublishChoice } from "./base-word-publication-contract";
export type BasePublishResult = {
  publishedWordIds: string[];
  alreadyActiveWordIds: string[];
  blocked: { id: string; reason: string }[];
  error?: string;
};
type Review = {
  current: readonly { canonicalWordId: string }[];
  rows: readonly { id: string; note: string; choices: readonly { id: string }[] }[];
};
type Ports = {
  load: () => Promise<Review>;
  save: (choices: BasePublishChoice[]) => Promise<{ ok: boolean; error?: string; blocked: { id: string; reason: string }[] }>;
};

/** Reuses the native lesson-binding publisher; never approves word facts.
 * Each request is bounded and a lost response can retry the original IDs. */
export async function publishReadyBaseWords(input: unknown, ports: Ports): Promise<BasePublishResult> {
  const result: BasePublishResult = { publishedWordIds: [], alreadyActiveWordIds: [], blocked: [] };
  if (!Array.isArray(input) || !input.length || input.length > BASE_PUBLISH_BATCH_SIZE ||
    input.some(item => !item || typeof item !== "object" || !isUuid(item.wordId) ||
      typeof item.senseId !== "string" || item.senseId.length > 200) ||
    new Set(input.map(item => item.wordId)).size !== input.length)
    return { ...result, error: "Select between 1 and 25 distinct ready words." };
  const choices = input as BasePublishChoice[];
  const before = await ports.load(), active = new Set(before.current.map(word => word.canonicalWordId));
  const ready: BasePublishChoice[] = [];
  for (const choice of choices) {
    if (active.has(choice.wordId)) { result.alreadyActiveWordIds.push(choice.wordId); continue; }
    const row = before.rows.find(row => row.id === choice.wordId);
    const senseId = choice.senseId || (row?.choices.length === 1 ? row.choices[0].id : "");
    if (!row?.choices.some(sense => sense.id === senseId)) {
      result.blocked.push({ id: choice.wordId, reason: row?.choices.length
        ? "Choose a current teaching meaning before publishing." : row?.note ?? "This word is no longer ready for this lesson." });
    } else ready.push({ wordId: choice.wordId, senseId });
  }
  if (!ready.length) return result;
  let pending = ready;
  const failures = new Map<string, string>();
  let interrupted: string | undefined;
  while (pending.length) {
    let saved: Awaited<ReturnType<Ports["save"]>>;
    try { saved = await ports.save(pending); }
    catch { interrupted = "Publishing was interrupted. Resume to check the remaining words."; break; }
    if (saved.ok) break;
    const rejected = saved.blocked.filter(row => pending.some(choice => choice.wordId === row.id));
    if (!rejected.length) { interrupted = saved.error ?? "The batch could not be confirmed. Resume to retry."; break; }
    for (const row of rejected) failures.set(row.id, row.reason);
    // A changed word must not hold up unrelated current choices. If the
    // previous call committed partially, the native publisher reuses its receipt.
    pending = pending.filter(choice => !failures.has(choice.wordId));
  }
  // Even an unsuccessful response may follow a committed publication.
  const after = await ports.load(), verified = new Set(after.current.map(word => word.canonicalWordId));
  for (const choice of ready) {
    if (verified.has(choice.wordId)) result.publishedWordIds.push(choice.wordId);
    else result.blocked.push({ id: choice.wordId, reason: failures.get(choice.wordId) ?? interrupted
      ?? "The word is still waiting for the lesson checks. Refresh its review details." });
  }
  if (interrupted && ready.some(choice => !verified.has(choice.wordId) && !failures.has(choice.wordId))) result.error = interrupted;
  return result;
}
