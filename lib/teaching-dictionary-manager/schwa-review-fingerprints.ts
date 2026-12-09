import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export type SchwaReviewFingerprint = { word_id: string; dictionary_fingerprint: string; sense_fingerprint: string | null };

/** Fingerprint reads approve nothing. Split a failing batch so one unreadable
 * word cannot crash the page or stop checked words publishing. */
export async function loadSchwaReviewFingerprints(db: SupabaseClient, words: { wordId: string; senseId: string }[]) {
  const fingerprints = new Map<string, SchwaReviewFingerprint>();
  const unavailable = new Set<string>();
  const deadline = Date.now() + 15_000;
  let calls = 0;
  async function read(batch: typeof words, retry = false): Promise<void> {
    if (!batch.length) return;
    if (calls >= 32 || Date.now() >= deadline) { for (const word of batch) unavailable.add(word.wordId); return; }
    calls++;
    try {
      let query = db.rpc("teaching_dictionary_schwa_fingerprints", {
        p_words: batch.map(word => word.wordId), p_senses: Object.fromEntries(batch.map(word => [word.wordId, word.senseId])),
      });
      if (typeof query.abortSignal === "function") query = query.abortSignal(AbortSignal.timeout(Math.max(1, Math.min(5_000, deadline - Date.now()))));
      const result = await query;
      if (!result.error && Array.isArray(result.data)) {
        for (const row of result.data as SchwaReviewFingerprint[]) fingerprints.set(row.word_id, row);
        for (const word of batch) if (!fingerprints.has(word.wordId)) unavailable.add(word.wordId);
        return;
      }
      console.warn("Schwa fact read will recover", { code: result.error?.code ?? "invalid_response", words: batch.length });
    } catch { console.warn("Schwa fact read will recover", { code: "read_interrupted", words: batch.length }); }
    if (batch.length > 1) {
      const half = Math.ceil(batch.length / 2);
      await read(batch.slice(0, half)); await read(batch.slice(half));
    } else if (!retry) await read(batch, true);
    else unavailable.add(batch[0].wordId);
  }
  for (let at = 0; at < words.length; at += 20) await read(words.slice(at, at + 20));
  return { fingerprints, unavailable };
}
