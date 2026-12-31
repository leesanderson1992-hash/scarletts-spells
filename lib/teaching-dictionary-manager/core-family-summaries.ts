import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Display the reviewed core without replacing a word's precise saved meaning. */
export async function withCoreFamilySummaries<T extends { family_key: string }>(db: SupabaseClient, rows: readonly T[]) {
  const keys = [...new Set(rows.map(row => row.family_key))];
  const summaries = new Map<string, { core_meaning: string; core_sense_ids: string[] }>();
  for (let offset = 0; offset < keys.length; offset += 100) {
    const result = await db.from("teaching_dictionary_current_core_family_summaries")
      .select("family_key,core_meaning,core_sense_ids").in("family_key", keys.slice(offset, offset + 100));
    if (result.error) throw new Error("The reviewed family descriptions could not load. Reload and retry.");
    for (const row of result.data ?? []) summaries.set(row.family_key, row);
  }
  return rows.map(row => ({ ...row, core_meaning: summaries.get(row.family_key)?.core_meaning ?? null,
    core_sense_ids: summaries.get(row.family_key)?.core_sense_ids ?? [] }));
}
