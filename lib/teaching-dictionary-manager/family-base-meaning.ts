import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { loadReviewedFamilyRelationships } from "./reviewed-family-relationships";

export type FamilyBaseMeaningInput = { wordId: string; familyKey: string; revision: number; membershipId: string };

/** Confirm a meaning reference using an existing approval; never approve a new relationship. */
export async function reconcileFamilyBaseMeaningAsActor(db: SupabaseClient, actor: string, input: FamilyBaseMeaningInput) {
  if (![actor, input.wordId, input.membershipId].every(isUuid)
    || !/^[a-z0-9_]{1,240}$/.test(input.familyKey) || !Number.isInteger(input.revision) || input.revision < 1)
    return { ok: false, error: "Choose the existing approved base-word link." };
  const links = await loadReviewedFamilyRelationships(db, [input.wordId]);
  const link = links.find(row => row.id === input.membershipId && row.family_key === input.familyKey
    && row.base_id === input.wordId && row.relationship_kind === "free_base" && row.spelling_projection_member);
  if (!link) return { ok: false, error: "The approved base link changed. Reload before reviewing its meaning." };
  const result = await db.rpc("reconcile_approved_family_base_meaning_v1", {
    p_family: input.familyKey, p_revision: input.revision, p_membership: input.membershipId,
    p_actor: actor, p_reference: "Dictionary reviewer confirmed this family uses the existing approved base meaning",
  });
  if (!result.error) return { ok: true };
  const message = result.error.message;
  return { ok: false, error: message.includes("MEANING_CHANGED")
    ? "The meaning changed after this link was approved. Review the current meaning and its base-word link first."
    : message.includes("COMPETING_FAMILY") || message.includes("MEANING_CHOICE_REQUIRED")
      ? "Several family records or meanings need a decision. Compare them before confirming this family meaning."
      : "The meaning, parts or family changed. Reload and review the existing approved facts." };
}
