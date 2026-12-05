import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function suffixPublicationAlreadyCommitted(db: SupabaseClient, actor: string, skill: string,
  fingerprint: unknown, profileId: string | null) {
  if (typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(fingerprint) || !profileId) return false;
  const receipt = await db.from("teaching_dictionary_lesson_launches").select("id")
    .eq("route_id", "dynamic_affix_word_lab").eq("micro_skill_key", skill)
    .eq("published_by", actor).eq("preflight_fingerprint", fingerprint)
    .eq("published_profile_id", profileId).maybeSingle();
  if (receipt.error) throw new Error("Could not verify the saved suffix publication. Retry Preview.");
  if (!receipt.data) return false;
  const rollback = await db.from("teaching_dictionary_lesson_launch_rollbacks").select("launch_id")
    .eq("launch_id", receipt.data.id).maybeSingle();
  if (rollback.error) throw new Error("Could not verify the suffix publication status. Retry Preview.");
  return !rollback.data;
}
