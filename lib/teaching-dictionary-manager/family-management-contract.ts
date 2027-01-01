import type { ReviewedFamilyRelationship } from "./family-relationship";

export const FAMILY_MANAGEMENT_PATH = "/admin/teaching-dictionary/families";
export type ManagedFamily = {
  family_key: string; canonical_family_key: string; revision: number;
  base_lemma: string; base_meaning: string; base_kind: string; base_part_of_speech: string;
  core_meaning?: string | null;
  core_sense_ids?: string[];
  canonical_base_word_id: string | null; canonical_base_sense_id: string | null;
  review_status: string; is_current_family: boolean; reviewReasons: string[];
};
export type ManagedMember = {
  link: ReviewedFamilyRelationship; word: string; meaning: string; removable: boolean;
  removalReason: string | null;
};
export type ManagedFamilyTask = {
  id: string; skillKey: string; lesson: string; word: string; wordId: string;
  senseId: string; detail: string; status: string; familyResolved: boolean;
};
export type ManagedFamilyDetail = {
  family: ManagedFamily; members: ManagedMember[];
  legacyMembers: { wordId: string; word: string }[];
  tasks: ManagedFamilyTask[];
  nativeForms?: {familyKey:string;wordId:string;senseId:string;word:string;base:string;grammaticalForm:string;current:boolean;historyAvailable?:boolean}[];
  retainedFamilyKey?: string | null;
  retainedFamilies?: {key:string;meaning:string;base:string}[];
  reviews?: { requestId: string; action: string; reason: string; at: string }[];
  history: { familyKey: string; revision: number; meaning: string; status: string; label?: string }[];
};

/** Display one word chip while retaining every independently reviewed source. */
export function groupManagedMembers(members: readonly ManagedMember[]) {
  const words = new Map<string, { wordId: string; word: string; members: ManagedMember[] }>();
  for (const member of members) {
    const id = member.link.canonical_word_id;
    const entry = words.get(id) ?? { wordId: id, word: member.word, members: [] };
    entry.members.push(member);
    words.set(id, entry);
  }
  return [...words.values()];
}

/** A row is one exact meaning/component, never all meanings of a spelling. */
export function managedMemberRemovalReason(link: ReviewedFamilyRelationship, baseWordId: string | null) {
  if (link.canonical_word_id === baseWordId || link.relationship_kind === "free_base")
    return "Family base — manage its meaning in the Dictionary.";
  if (!link.spelling_projection_member)
    return "Grammatical relationship — review it in the Dictionary.";
  // The shared reader grants currentness to a reviewed core alias while keeping
  // its original source key for exact withdrawal. SQL verifies that review again.
  if (!link.is_current_family)
    return "Older source link — review it in the Dictionary.";
  return null;
}

export function familyManagementHref(input: { q?: string; filter?: string; page?: number; family?: string; compare?: string; queue?: string }) {
  const params = new URLSearchParams();
  if (input.q) params.set("q", input.q);
  if (input.filter && input.filter !== "current") params.set("filter", input.filter);
  if (input.page && input.page > 1) params.set("page", String(input.page));
  if (input.family) params.set("family", input.family);
  if (input.compare) params.set("compare", input.compare);
  if (input.queue) params.set("queue", input.queue);
  return `${FAMILY_MANAGEMENT_PATH}${params.size ? `?${params}` : ""}`;
}

export function familyReviewWordHref(family: ManagedFamily, view: "family" | "meaning" | "pronunciation" = "family") {
  if (!family.canonical_base_word_id) return family.base_kind === "bound_root"
    ? `/admin/teaching-dictionary/root-review?completed=1#root-${encodeURIComponent(family.base_lemma)}`
    : `/admin/teaching-dictionary?q=${encodeURIComponent(family.base_lemma)}`;
  const params = new URLSearchParams({ family_review: family.family_key });
  if (family.canonical_base_sense_id) params.set("sense", family.canonical_base_sense_id);
  return `/admin/teaching-dictionary/${family.canonical_base_word_id}?${params}#${view === "meaning" ? "td-meaning-view" : view === "pronunciation" ? "td-pronunciation-view" : "td-family-review"}`;
}

/** Review labels describe the actual destination; comparison never implies approval to merge. */
export function familyResolutionLinks(family: ManagedFamily) {
  return family.reviewReasons.flatMap(reason => reason === "Compare records sharing this meaning"
    ? [{ label: "Compare families", href: familyManagementHref({ compare: family.family_key }) }]
    : [{ label: ["Confirm the base meaning", "Choose the family meaning"].includes(reason) ? "Review family meaning" : "Review family revision",
      href: familyReviewWordHref(family) }]);
}

/** An approved membership and a confirmed family meaning are separate facts. */
export function familyBaseMeaningReviewState(family: { canonical_base_sense_id?: string | null; core_meaning?: string | null; core_sense_ids?: string[] } | undefined,
  senseId: string, hasApprovedBaseLink: boolean) {
  if (!family) return null;
  if (family.core_meaning) return family.core_sense_ids?.includes(senseId) ? "confirmed" : "core_review_required";
  if (family.canonical_base_sense_id === senseId) return "confirmed";
  if (family.canonical_base_sense_id) return "different_meaning";
  return hasApprovedBaseLink ? "confirm_existing" : "choose_meaning";
}
