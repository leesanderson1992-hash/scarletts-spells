import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { loadReviewedFamilyRelationships } from "./reviewed-family-relationships";
import { managedMemberRemovalReason } from "./family-management-contract";

export type ManagedRemovalInput = { wordId: string; membershipId: string; requestId: string };

/** The authenticated action supplies actor. Existing SQL owns exact withdrawal and request idempotency. */
export async function removeManagedFamilyMemberAsActor(db: SupabaseClient, actor: string, input: ManagedRemovalInput) {
  if (![actor, input.wordId, input.membershipId, input.requestId].every(isUuid))
    return { ok: false, error: "Choose the current word meaning and membership." };
  const source = `Family management exact membership removal ${input.membershipId}`;
  const prior = await db.from("teaching_dictionary_sense_family_membership_events")
    .select("canonical_word_id,reviewed_by,source_reference,action").eq("request_id", input.requestId).maybeSingle();
  if (prior.error) return { ok: false, error: "The saved decision could not be checked. Retry." };
  if (prior.data) return prior.data.canonical_word_id === input.wordId && prior.data.reviewed_by === actor
    && prior.data.source_reference === source && prior.data.action === "withdraw"
    ? { ok: true } : { ok: false, error: "This request belongs to another decision. Reload the list." };
  const links = await loadReviewedFamilyRelationships(db, [input.wordId]);
  const link = links.find(row => row.id === input.membershipId);
  if (!link) return { ok: false, error: "This membership changed. Reload and review the current link." };
  const blocked = managedMemberRemovalReason(link, link.base_id);
  if (blocked) return { ok: false, error: blocked };
  const result = await db.rpc("withdraw_dictionary_family_management_member_v1", {
    p_request: input.requestId, p_membership: link.id, p_actor: actor,
  });
  return result.error ? { ok: false, error: "The membership changed or could not be removed. Reload before retrying." } : { ok: true };
}
