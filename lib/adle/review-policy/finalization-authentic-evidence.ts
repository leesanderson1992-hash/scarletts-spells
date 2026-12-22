import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { readAllRows } from "../../supabase/read-all";
import type { RetirementAuthenticUseEvidence } from "../review-retirement/contracts";

export type FinalizationAuthenticUseFact = {
  id: string;
  child_id: string;
  canonical_word_id: string;
  occurred_on: string;
  use_kind: RetirementAuthenticUseEvidence["useKind"];
  parent_verified: boolean;
  provenance_kind: RetirementAuthenticUseEvidence["provenanceKind"];
  row_status: string;
};

/** Only the saved session's words are relevant; read their complete history. */
export async function loadFinalizationAuthenticEvidence(input: {
  client: SupabaseClient;
  childId: string;
  canonicalWordIds: readonly string[];
}) {
  const wordIds = [...new Set(input.canonicalWordIds)];
  if (wordIds.length === 0) return { data: [], error: null };
  return readAllRows<FinalizationAuthenticUseFact>(() => input.client
    .from("adle_authentic_use_events")
    .select("id,child_id,canonical_word_id,occurred_on,use_kind,parent_verified,provenance_kind,row_status")
    .eq("child_id", input.childId)
    .in("canonical_word_id", wordIds)
    .eq("row_status", "active")
    .eq("parent_verified", true)
    .order("id"));
}

export function isQualifyingIndependentUse(
  fact: FinalizationAuthenticUseFact,
  last28DayReviewOn: string | null,
  completedOn: string,
): boolean {
  return last28DayReviewOn !== null
    && fact.row_status === "active"
    && fact.parent_verified
    && fact.use_kind === "authentic_correct_use"
    && fact.provenance_kind === "independent_or_parent_verified_application"
    && fact.occurred_on >= last28DayReviewOn
    && fact.occurred_on <= completedOn;
}
