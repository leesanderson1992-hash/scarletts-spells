import "server-only";
import { familyCloseoutTask } from "./family-closeout-tasks";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ManagedFamily } from "./family-management-contract";
import {
  familyManagementHref,
  familyReviewWordHref,
} from "./family-management-contract";
export type FamilyQueueCategory =
  "dictionary_facts" | "approval_review" | "core_meanings" | "confirm_core";
export type FamilyReviewQueueRow = {
  familyKey: string;
  base: string;
  category: FamilyQueueCategory;
  reason: string;
  meaningCount: number;
  relatedFamilyRecords: number;
  reviewerRecorded: boolean;
  lessonSkills: string[];
  familyHref: string;
  dictionaryHref: string;
};
const titles: Record<FamilyQueueCategory, string> = {
  dictionary_facts: "Review Dictionary facts",
  approval_review: "Fresh named approval needed",
  core_meanings: "Review the shared core",
  confirm_core: "Confirm the existing core",
};
export function familyQueueCategoryLabel(category: FamilyQueueCategory) {
  return titles[category];
}
/** Screening supports a reviewed decision; it never declares meaning equivalence. */
export function classifyFamilyReview(input: {
  hasModernReview: boolean;
  meaningCount: number;
  reviewerRecorded: boolean;
  siblingCount: number;
}) {
  if (!input.reviewerRecorded)
    return {
      category: "approval_review" as const,
      reason:
        "Check the approval provenance and record a fresh named review; do not invent an earlier approval.",
    };
  if (!input.hasModernReview || !input.meaningCount)
    return {
      category: "dictionary_facts" as const,
      reason:
        "Review approved meanings and word parts in the Dictionary. Existing legacy facts are retained.",
    };
  if (input.meaningCount > 1 || input.siblingCount > 1)
    return {
      category: "core_meanings" as const,
      reason:
        "Review related meanings and any parallel records together. Context and word class alone do not create another family.",
    };
  return {
    category: "confirm_core" as const,
    reason:
      "One existing reviewed base meaning is available. Confirm the core and its facts; this is not automatic approval.",
  };
}
async function rows<T>(
  make: () => {
    range: (
      a: number,
      b: number,
    ) => PromiseLike<{ data: T[] | null; error: unknown }>;
  },
) {
  const out: T[] = [];
  for (let n = 0; n < 20000; n += 500) {
    const r = await make().range(n, n + 499);
    if (r.error || !r.data)
      throw Error("The family review queue could not load completely.");
    out.push(...r.data);
    if (r.data.length < 500) return out;
  }
  throw Error("The family review queue needs a narrower scope.");
}
export async function loadFamilyReviewQueue(
  db: SupabaseClient,
  index: ManagedFamily[],
  environment: string,
): Promise<FamilyReviewQueueRow[]> {
  const families = index.filter(
      (f) =>
        f.is_current_family &&
        f.review_status === "approved" &&
        f.base_kind === "free_base" &&
        !f.canonical_base_sense_id,
    ),
    wordIds = [
      ...new Set(
        families
          .map((f) => f.canonical_base_word_id)
          .filter((s): s is string => Boolean(s)),
      ),
    ];
  const approvedWords = new Set<string>(),
    legacyReviewers = new Map<string, string | null>();
  const sets = new Map<
      string,
      {
        reviewed_by: string | null;
        sense_set: {
          senses?: { id: string; partOfSpeech: string; definition: string }[];
        };
      }
    >(),
    parts = new Map<string, Set<string>>(),
    sourceWords = new Map(
      families.map((f) => [
        f.family_key,
        new Set(f.canonical_base_word_id ? [f.canonical_base_word_id] : []),
      ]),
    ),
    bindingSkills = new Map<string, Set<string>>();
  for (let offset = 0; offset < wordIds.length; offset += 100) {
    const ids = wordIds.slice(offset, offset + 100),
      [s, m, w, metadata] = await Promise.all([
        db
          .from("teaching_dictionary_reviewed_sense_sets")
          .select("canonical_word_id,sense_set,reviewed_by")
          .in("canonical_word_id", ids),
        db
          .from("teaching_dictionary_current_sense_morphology")
          .select("canonical_word_id,sense_id,morphology_parts")
          .in("canonical_word_id", ids),
        db
          .from("canonical_teaching_dictionary_words")
          .select("id")
          .in("id", ids)
          .eq("row_status", "active")
          .eq("review_status", "approved_for_first_exposure"),
        db
          .from("canonical_teaching_dictionary_word_metadata")
          .select("canonical_word_id,reviewed_by,created_at")
          .in("canonical_word_id", ids)
          .eq("row_status", "active")
          .eq("review_status", "approved_for_first_exposure")
          .order("created_at", { ascending: false }),
      ]);
    if (s.error || m.error || w.error || metadata.error)
      throw Error("The current reviewed meanings and parts could not load.");
    for (const r of metadata.data ?? [])
      if (!legacyReviewers.has(r.canonical_word_id))
        legacyReviewers.set(r.canonical_word_id, r.reviewed_by);
    for (const r of w.data ?? []) approvedWords.add(r.id);
    for (const r of s.data ?? [])
      sets.set(
        r.canonical_word_id,
        r as unknown as {
          reviewed_by: string | null;
          sense_set: {
            senses?: { id: string; partOfSpeech: string; definition: string }[];
          };
        },
      );
    for (const r of (m.data ?? []).filter(
      (m) => Array.isArray(m.morphology_parts) && m.morphology_parts.length > 0,
    ))
      parts.set(
        r.canonical_word_id,
        new Set([...(parts.get(r.canonical_word_id) ?? []), r.sense_id]),
      );
  }
  for (let offset = 0; offset < families.length; offset += 100) {
    const keys = families.slice(offset, offset + 100).map((f) => f.family_key);
    for (const table of [
      "canonical_teaching_dictionary_lexical_base_family_members",
      "teaching_dictionary_sense_family_membership_events",
    ]) {
      const linked = await rows<{
        family_key: string;
        canonical_word_id: string;
      }>(() =>
        db
          .from(table)
          .select("family_key,canonical_word_id")
          .in("family_key", keys)
          .order("family_key")
          .order("canonical_word_id"),
      );
      for (const r of linked)
        sourceWords.get(r.family_key)?.add(r.canonical_word_id);
    }
  }
  const allIds = [...new Set([...sourceWords.values()].flatMap((s) => [...s]))];
  for (let offset = 0; offset < allIds.length; offset += 100) {
    const ids = allIds.slice(offset, offset + 100),
      bindings = await rows<{
        canonical_word_id: string;
        micro_skill_key: string;
      }>(() =>
        db
          .from("teaching_dictionary_effective_lesson_sense_bindings")
          .select("canonical_word_id,micro_skill_key")
          .eq("environment_key", environment)
          .in("canonical_word_id", ids)
          .order("canonical_word_id")
          .order("micro_skill_key"),
      );
    for (const b of bindings)
      bindingSkills.set(
        b.canonical_word_id,
        new Set([
          ...(bindingSkills.get(b.canonical_word_id) ?? []),
          b.micro_skill_key,
        ]),
      );
  }
  return families
    .map((f) => {
      const set = sets.get(f.canonical_base_word_id ?? ""),
        reviewedMeanings = (set?.sense_set.senses ?? []).filter(
          (s) =>
            s.partOfSpeech !== "root" &&
            s.definition.trim() &&
            parts.get(f.canonical_base_word_id ?? "")?.has(s.id),
        ),
        siblings = index.filter(
          (other) =>
            other.is_current_family &&
            other.review_status === "approved" &&
            other.base_kind === "free_base" &&
            other.canonical_base_word_id === f.canonical_base_word_id,
        ).length,
        classification = classifyFamilyReview({
          hasModernReview:
            Boolean(set) && approvedWords.has(f.canonical_base_word_id ?? ""),
          meaningCount: reviewedMeanings.length,
          reviewerRecorded: Boolean(
            set?.reviewed_by ||
            legacyReviewers.get(f.canonical_base_word_id ?? ""),
          ),
          siblingCount: siblings,
        });
      const task = familyCloseoutTask(f.family_key);
      return {
        familyKey: f.family_key,
        base: f.base_lemma,
        ...classification,
        ...(task ? { reason: task.detail, category: task.category ?? classification.category } : {}),
        meaningCount: reviewedMeanings.length,
        relatedFamilyRecords: siblings,
        reviewerRecorded: Boolean(
          set?.reviewed_by ||
          legacyReviewers.get(f.canonical_base_word_id ?? ""),
        ),
        lessonSkills: [
          ...new Set(
            [...(sourceWords.get(f.family_key) ?? [])].flatMap((id) => [
              ...(bindingSkills.get(id) ?? []),
            ]),
          ),
        ].sort(),
        familyHref: familyManagementHref({ family: f.family_key }),
        dictionaryHref: task?.href ?? familyReviewWordHref(f, task?.view ?? "family"),
      };
    })
    .sort(
      (a, b) =>
        Number(b.lessonSkills.length > 0) - Number(a.lessonSkills.length > 0) ||
        a.base.localeCompare(b.base, "en-GB"),
    );
}
export function familyQueueCsv(queue: FamilyReviewQueueRow[]) {
  const cell = (s: unknown) =>
    '"' +
    String(s ?? "")
      .replace(/^(\s*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return [
    [
      "Family",
      "Family key",
      "Review",
      "Reason",
      "Reviewed meanings with parts",
      "Parallel family records",
      "Named reviewer recorded",
      "Related lesson skills",
      "Family review",
      "Dictionary facts",
    ],
    ...queue.map((r) => [
      r.base,
      r.familyKey,
      familyQueueCategoryLabel(r.category),
      r.reason,
      r.meaningCount,
      r.relatedFamilyRecords,
      r.reviewerRecorded ? "Yes" : "No",
      r.lessonSkills.join("; "),
      r.familyHref,
      r.dictionaryHref,
    ]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
