/** Admin labels only. Never used for assignment, publication or proficiency. */
export type AdminApprovalStatus = { label: string; tone: "approved" | "pending" | "neutral" };
export type AdminLessonLinkReview = { microSkillKey: string; reviewStatus: string; supportRole?: string };
export type AdminLessonLinkStatus = AdminApprovalStatus & { microSkillKey: string };

export function dictionaryApprovalStatus(reviewStatus: string | null | undefined, rowStatus = "active"): AdminApprovalStatus {
  if (reviewStatus === undefined) return { label: "Status unavailable", tone: "neutral" };
  if (reviewStatus === null) return { label: "Not yet saved", tone: "neutral" };
  if (rowStatus !== "active") return { label: "History", tone: "neutral" };
  if (reviewStatus === "approved_for_first_exposure") return { label: "Approved", tone: "approved" };
  if (reviewStatus === "approved_for_guided_review") return { label: "Approved for guided review", tone: "approved" };
  return { label: reviewStatus === "in_review" ? "In review" : reviewStatus === "rejected" ? "Not approved" : "Needs review", tone: "pending" };
}

export function familyApprovalStatus(reviewStatus: string, current = true): AdminApprovalStatus {
  if (!current || reviewStatus === "retired") return { label: "History", tone: "neutral" };
  return reviewStatus === "approved" ? { label: "Approved", tone: "approved" } : { label: "Needs review", tone: "pending" };
}

/** Governed current approvals override an older generic proposal for the same
 * pair. A pending lesson link never changes Dictionary or family approval. */
export function adminLessonLinkStatuses(input: {
  reviews: readonly AdminLessonLinkReview[]; approvedSkillKeys: readonly string[];
  excludedSkillKeys?: readonly string[];
}): AdminLessonLinkStatus[] {
  const approved = new Set(input.approvedSkillKeys), excluded = new Set(input.excludedSkillKeys);
  const reviews = new Map<string, Set<string>>();
  // Contrast/review-only supports are not proposals for a new spelling target.
  for (const row of input.reviews.filter(r => !r.supportRole || r.supportRole === "support_example"))
    reviews.set(row.microSkillKey, new Set([...(reviews.get(row.microSkillKey) ?? []), row.reviewStatus]));
  return [...new Set([...approved, ...reviews.keys(), ...excluded])].sort().map(microSkillKey => {
    const states = reviews.get(microSkillKey);
    if (excluded.has(microSkillKey)) return { microSkillKey, label: "Excluded", tone: "neutral" };
    if (approved.has(microSkillKey)) return { microSkillKey, label: "Approved link", tone: "approved" };
    if (states?.has("in_review")) return { microSkillKey, label: "In review", tone: "pending" };
    if (states?.has("rejected")) return { microSkillKey, label: "Not approved", tone: "pending" };
    if (states?.has("approved_for_first_exposure") || states?.has("approved_for_guided_review"))
      return { microSkillKey, label: "Needs current lesson review", tone: "pending" };
    return { microSkillKey, label: "Not reviewed", tone: "pending" };
  });
}

export function lessonLinkSummary(rows: readonly AdminLessonLinkStatus[], unavailable = false) {
  if (unavailable) return "Status unavailable";
  if (!rows.length) return "None assigned";
  const approved = rows.filter(r => r.tone === "approved").length, pending = rows.filter(r => r.tone === "pending").length;
  return [approved ? `${approved} approved` : "", pending ? `${pending} ${rows.filter(r => r.label === "In review").length === pending ? "in review" : "need review"}` : "",
    rows.length - approved - pending ? `${rows.length - approved - pending} excluded` : ""].filter(Boolean).join(" · ");
}
