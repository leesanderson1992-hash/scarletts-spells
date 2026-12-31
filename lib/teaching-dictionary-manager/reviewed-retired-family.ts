import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Explicit owner-reviewed disposition; never inferred from similar wording. */
export async function reviewedRetiredFamilyTarget(db: SupabaseClient, key: string): Promise<string | null> {
  const result = await db.rpc("resolve_reviewed_retired_family_target_v1", { p_family: key });
  if (result.error) throw new Error("This retired family's retained relationship needs review. Reload its Dictionary record.");
  return typeof result.data === "string" ? result.data : null;
}
