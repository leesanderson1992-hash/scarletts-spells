/** Publish checks core facts; optional family exploration is checked for selected new lessons. */
export async function schwaReviewFamilyState(input: {
  useFamily: boolean;
  includeFamilyState: boolean;
  approvedDictionaryFamily: boolean;
  readApprovedFamily: () => Promise<boolean>;
}): Promise<"not_used" | "deferred" | "waiting" | "ready"> {
  if (!input.useFamily) return "not_used";
  if (!input.includeFamilyState) return "deferred";
  if (!input.approvedDictionaryFamily) return "waiting";
  return await input.readApprovedFamily() ? "ready" : "waiting";
}
