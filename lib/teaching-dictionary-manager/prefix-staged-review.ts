import "server-only";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";

/** Include staged-only words without running a full compiler preflight. */
export async function loadStagedPrefixReviewWords(db: ReturnType<typeof createServiceRoleClient>, skill: string) {
  const latest = new Map<string, string>();
  for (let offset = 0; ; offset += 500) {
    const result = await db.from("teaching_dictionary_route_content_versions").select("id,canonical_word_id")
      .eq("route_id", "dynamic_prefix_word_lab").eq("micro_skill_key", skill)
      .order("published_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 499);
    if (result.error) throw new Error("Could not load staged prefix reviews.");
    for (const row of result.data) if (!latest.has(row.canonical_word_id)) latest.set(row.canonical_word_id, row.id);
    if (result.data.length < 500) break;
  }
  const entries = [...latest], words: { id: string; display_word: string }[] = [];
  for (let at = 0; at < entries.length; at += 100) {
    const batch = entries.slice(at, at + 100);
    const published = await db.from("teaching_dictionary_route_content_publications").select("content_version_id")
      .in("content_version_id", batch.map(([, id]) => id));
    if (published.error) throw new Error("Could not check staged prefix publications.");
    const done = new Set(published.data.map(row => row.content_version_id));
    const ids = batch.filter(([, id]) => !done.has(id)).map(([wordId]) => wordId);
    if (!ids.length) continue;
    const result = await db.from("canonical_teaching_dictionary_words").select("id,display_word").in("id", ids).eq("row_status", "active");
    if (result.error) throw new Error("Could not load staged prefix words.");
    words.push(...result.data);
  }
  return words;
}
