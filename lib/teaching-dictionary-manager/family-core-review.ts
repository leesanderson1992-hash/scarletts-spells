import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import {
  familyManagementEnabled,
  loadManagedFamilyIndex,
} from "./family-management";
import { loadReviewedFamilyRelationships } from "./reviewed-family-relationships";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";

export function familyReviewControlsEnabled() {
  return (
    familyManagementEnabled() &&
    process.env.ADLE_FAMILY_REVIEW_CONTROLS === "enabled"
  );
}
export type FamilyReviewAction = "keep" | "merge" | "retire" | "member";
export type FamilyReviewPayload = {
  coreMeaning?: string;
  primarySense?: string;
  targetPrimarySense?: string;
  senseIds?: string[];
  targetFamilyKey?: string;
  wordId?: string;
  senseId?: string;
  morphologyId?: string;
  componentPartId?: string;
  relationshipKind?: string;
};
export type FamilyReviewImpact = {
  sourceKeys: string[];
  memberWords: number;
  approvalEvents: number;
  legacyReferences: number;
  lessonBindings: number;
  savedSnapshots: number;
};
export type FamilyReviewPreview = {
  fingerprint: string;
  blocked: string[];
  impact: FamilyReviewImpact;
};
export type FamilyReviewContext = {
  familyKey: string;
  baseWordId: string | null;
  primarySense: string | null;
  coreMeaning: string;
  acceptedSenseIds: string[];
  meanings: {
    id: string;
    definition: string;
    partOfSpeech: string;
    hasParts: boolean;
  }[];
  relatedFamilies: {
    key: string;
    revision: number;
    description: string;
    primarySense: string | null;
    acceptedSenseIds: string[];
  }[];
  isFreeBase: boolean;
};
const familyKey = (key: string) => /^[a-z0-9_]{1,240}$/.test(key);

export async function loadFamilyCoreReviewContext(
  db: SupabaseClient,
  key: string,
): Promise<FamilyReviewContext> {
  if (!familyKey(key)) throw Error("Choose a current family.");
  const index = await loadManagedFamilyIndex(db),
    family = index.find((f) => f.family_key === key);
  if (!family?.is_current_family)
    throw Error("Open the retained current family to review it.");
  const [set, analyses, baseLinks] = family.canonical_base_word_id
    ? await Promise.all([
        db
          .from("teaching_dictionary_reviewed_sense_sets")
          .select("sense_set")
          .eq("canonical_word_id", family.canonical_base_word_id)
          .maybeSingle(),
        db
          .from("teaching_dictionary_current_sense_morphology")
          .select("sense_id,morphology_parts")
          .eq("canonical_word_id", family.canonical_base_word_id),
        loadReviewedFamilyRelationships(db, [family.canonical_base_word_id]),
      ])
    : [{ data: null, error: null }, { data: [], error: null }, []];
  if (set.error || analyses.error)
    throw Error("The reviewed base meanings could not load. Retry.");
  const senses =
    (
      set.data?.sense_set as
        | {
            senses?: { id: string; definition: string; partOfSpeech: string }[];
          }
        | undefined
    )?.senses ?? [];
  const acceptedFor = (familyKey: string, ids: string[] = []) => [
    ...new Set([
      ...ids,
      ...(baseLinks ?? [])
        .filter(
          (l) =>
            l.spelling_projection_member &&
            l.relationship_kind === "free_base" &&
            l.canonical_family_key === familyKey,
        )
        .map((l) => l.sense_id),
    ]),
  ];
  return {
    familyKey: key,
    baseWordId: family.canonical_base_word_id,
    primarySense: family.canonical_base_sense_id,
    coreMeaning: family.core_meaning ?? family.base_meaning,
    acceptedSenseIds: acceptedFor(key, family.core_sense_ids ?? []),
    isFreeBase: family.base_kind === "free_base",
    meanings: senses
      .filter((s) => s.partOfSpeech !== "root")
      .map((s) => ({
        ...s,
        hasParts: (analyses.data ?? []).some(
          (m) =>
            m.sense_id === s.id &&
            Array.isArray(m.morphology_parts) &&
            m.morphology_parts.length > 0,
        ),
      })),
    relatedFamilies: index
      .filter(
        (f) =>
          f.is_current_family &&
          f.review_status === "approved" &&
          f.base_kind === "free_base" &&
          f.canonical_base_word_id === family.canonical_base_word_id &&
          f.family_key !== key,
      )
      .map((f) => ({
        key: f.family_key,
        revision: f.revision,
        description: f.core_meaning ?? f.base_meaning,
        primarySense: f.canonical_base_sense_id,
        acceptedSenseIds: acceptedFor(f.family_key, f.core_sense_ids ?? []),
      })),
  };
}

export function checkedFamilyReviewInput(input: {
  familyKey: string;
  action: FamilyReviewAction;
  payload: FamilyReviewPayload;
}) {
  if (
    !familyKey(input.familyKey) ||
    !["keep", "merge", "retire", "member"].includes(input.action)
  )
    throw Error("Choose a family and a review action.");
  if (
    input.action === "merge" &&
    (!input.payload.targetFamilyKey ||
      !familyKey(input.payload.targetFamilyKey))
  )
    throw Error("Choose the retained family.");
  if (
    ["keep", "merge"].includes(input.action) &&
    (!input.payload.coreMeaning?.trim() ||
      input.payload.coreMeaning.length > 500 ||
      !Array.isArray(input.payload.senseIds) ||
      !input.payload.senseIds.length ||
      input.payload.senseIds.length > 32)
  )
    throw Error("Describe the shared core and select its reviewed meanings.");
  if (
    input.action === "member" &&
    (![input.payload.wordId, input.payload.morphologyId].every(
      (v) => typeof v === "string" && isUuid(v),
    ) ||
      !input.payload.senseId ||
      !input.payload.componentPartId ||
      !["free_base", "derived", "regular_inflection"].includes(
        input.payload.relationshipKind ?? "",
      ))
  )
    throw Error(
      "Choose the reviewed word meaning, component and relationship.",
    );
  return input;
}
export async function previewFamilyCoreReviewAsActor(
  db: SupabaseClient,
  input: {
    familyKey: string;
    action: FamilyReviewAction;
    payload: FamilyReviewPayload;
  },
) {
  checkedFamilyReviewInput(input);
  const result = await db.rpc("preview_admin_family_review_v1", {
    p_family: input.familyKey,
    p_action: input.action,
    p_payload: input.payload,
    p_environment: resolveAdleRouteActivationEnvironment(),
  });
  if (result.error)
    throw Error(
      "The current facts could not be checked. Reload the family and retry.",
    );
  return result.data as FamilyReviewPreview;
}
export async function saveFamilyCoreReviewAsActor(
  db: SupabaseClient,
  actor: string,
  input: {
    familyKey: string;
    action: FamilyReviewAction;
    payload: FamilyReviewPayload;
    requestId: string;
    fingerprint: string;
    reason: string;
  },
) {
  checkedFamilyReviewInput(input);
  if (
    !isUuid(actor) ||
    !isUuid(input.requestId) ||
    !/^[a-f0-9]{32}$/.test(input.fingerprint) ||
    input.reason.trim().length < 8 ||
    input.reason.length > 2000
  )
    throw Error("Check the preview and add a short review note.");
  const result = await db.rpc("save_admin_family_review_v1", {
    p_request: input.requestId,
    p_family: input.familyKey,
    p_action: input.action,
    p_payload: input.payload,
    p_expected: input.fingerprint,
    p_actor: actor,
    p_reason: input.reason.trim(),
    p_environment: resolveAdleRouteActivationEnvironment(),
  });
  if (result.error) {
    const code = result.error.message;
    throw Error(
      code.includes("PREVIEW_CHANGED")
        ? "The family or its facts changed. Refresh the preview before saving."
        : code.includes("COMPETING_CORE")
          ? "Another current family already accepts this meaning. Compare the records and choose a reviewed merge."
          : code.includes("KEEP_EXISTING_MEANINGS")
            ? "Keep the already-reviewed meanings so older keys remain usable."
            : "This review could not be saved safely. Check its current meanings, references and retained destination, then preview again.",
    );
  }
  return result.data as {
    familyKey: string;
    action: FamilyReviewAction;
    requestId: string;
  };
}

export type FamilyMemberChoice = {
  wordId: string;
  word: string;
  senseId: string;
  definition: string;
  morphologyId: string;
  componentPartId: string;
  component: string;
};
export async function findFamilyMemberChoices(
  db: SupabaseClient,
  key: string,
  spelling: string,
): Promise<FamilyMemberChoice[]> {
  if (!familyKey(key) || !spelling.trim() || spelling.length > 100)
    throw Error("Enter the whole spelling of an existing Dictionary word.");
  const family = await db
    .from("teaching_dictionary_families_with_current_meaning")
    .select("base_lemma")
    .eq("family_key", key)
    .eq("is_current_family", true)
    .order("revision", { ascending: false })
    .limit(1)
    .maybeSingle();
  const words = await db
    .from("canonical_teaching_dictionary_words")
    .select("id,display_word")
    .eq("normalised_word", spelling.trim().toLowerCase())
    .eq("dialect_code", "en-GB")
    .eq("row_status", "active")
    .eq("review_status", "approved_for_first_exposure");
  if (family.error || !family.data || words.error || words.data?.length !== 1)
    throw Error(
      "Choose one existing approved Dictionary word. Review missing facts in the Dictionary first.",
    );
  const word = words.data[0];
  const [set, analyses] = await Promise.all([
    db
      .from("teaching_dictionary_reviewed_sense_sets")
      .select("sense_set")
      .eq("canonical_word_id", word.id)
      .maybeSingle(),
    db
      .from("teaching_dictionary_current_sense_morphology")
      .select("id,sense_id,morphology_parts")
      .eq("canonical_word_id", word.id),
  ]);
  if (set.error || analyses.error)
    throw Error("The saved word meanings and parts could not load.");
  const senses =
    (
      set.data?.sense_set as
        | {
            senses?: { id: string; definition: string; partOfSpeech: string }[];
          }
        | undefined
    )?.senses ?? [];
  return (analyses.data ?? []).flatMap((m) => {
    const sense = senses.find(
      (s) => s.id === m.sense_id && s.partOfSpeech !== "root",
    );
    return !sense
      ? []
      : (
          m.morphology_parts as {
            id: string;
            kind: string;
            sourceText: string;
          }[]
        )
          .filter(
            (p) =>
              p.kind === "base" && p.sourceText === family.data!.base_lemma,
          )
          .map((p) => ({
            wordId: word.id,
            word: word.display_word,
            senseId: sense.id,
            definition: sense.definition,
            morphologyId: m.id,
            componentPartId: p.id,
            component: p.sourceText,
          }));
  });
}
