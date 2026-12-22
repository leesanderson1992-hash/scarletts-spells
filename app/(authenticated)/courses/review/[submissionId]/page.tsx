import { SUPPLIED_SPELLING_EXPLANATION } from "@/lib/authentic-use/wording";
import { PASSAGE_CONTEXT_MAX_WINDOWS } from "@/lib/writing-engine/whole-writing/context-passage-scan";
import { loadAuthenticUseReview, type AuthenticUseReview } from "@/lib/authentic-use/review";
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { Suspense, type ComponentProps, type ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import {
  buildScopedPath,
  getActiveChildIdFromCookies,
  normaliseAppMode,
  selectChildById,
} from "@/lib/children";
import {
  formatCourseDate,
} from "@/lib/courses/queries";
import {
  getFreeWritingEvidenceCandidatesForReview,
  type FreeWritingEvidenceReviewCandidate,
} from "@/lib/rewards/free-writing-evidence";
import { getAuthenticatedContext } from "@/lib/authenticated-context";
import type { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadAdleReviewWorkDetail } from "@/lib/adle/review-work/read-model";
import { loadAdleContextReview } from "@/lib/adle/review-work/context-review";
import { loadAdleParentContextChoices } from "@/lib/adle/review-work/parent-context";
import { loadAdleAuthenticUseReview } from "@/lib/authentic-use/adle-review";
import { loadAdleUnifiedSpellingReviewItems } from "@/lib/adle/review-work/unified-spelling";
import { getReviewWorkCandidateCaptureMicroSkillProvider } from "@/lib/writing-engine/persistence/learning-items";
import {
  loadUnifiedSpellingReviewItemsForSubmission,
  attachStage2aMicroSkillRecommendationsToUnifiedRows,
  summarizeUnifiedSpellingReviewCompletion,
  type UnifiedSpellingReviewCompletionSummary,
  type UnifiedSpellingReviewItem,
} from "@/lib/writing-engine/persistence/unified-spelling-review-items";
import type { ReviewWritingIssueSuggestionDetailProjection } from "@/lib/writing-practice/types";
import {
  ManualSampleParentAuthoredIssuesSection,
  ManualSampleParentIssueSection,
  ManualSampleSpellingCandidateSection,
  ManualSampleSpellingStatusSection,
  type ReviewWritingIssueWithSourceSuggestionRow,
} from "../manual-sample-sections";
import { getManualReviewSampleStatus } from "../manual-sample-review-utils";
import { AdleReviewSections, TargetWordDetails } from "../adle-review-sections";
import { SuggestedIssuesPanel } from "../suggested-issues-panel";
import {
  UnifiedSpellingReviewTable,
  type UnifiedSpellingReviewWorkflowPhase,
} from "../unified-spelling-review-table";
import { ReviewAddWordForm } from "../review-add-word-form";
import { ReviewWordSelectionProvider, SelectableOriginalWriting, type ReviewWritingHighlight } from "../review-word-selection";
import { ReviewGuidedSections } from "../review-guided-sections";
import { ReviewActionSubmitButton, ReviewDecisionGroup } from "../review-action-submit-button";
import { ReviewSendBackButton } from "../review-send-back-button";
import { ParentContextualFeedbackCases } from "../parent-contextual-feedback-cases";

import {
  addMissedWordToSubmissionReview,
  addParentContextualMiss,
  approveSubmissionReview,
  returnSubmissionToChild,
  retryPassageContextScan,
} from "../actions";
import {
  buildSuggestedIssuePanelModel,
  extractReviewableLessonFields,
  getSubmissionStatusLabel,
  parseReviewWorkEntryId,
  parseSubmissionReview,
} from "../review-utils";
import type { ParentIdentifiedOccurrenceCandidate } from "@/lib/writing-engine/whole-writing/parent-identified-errors";
import { loadPendingContextReviewDeliveries } from "@/lib/writing-engine/whole-writing/context-review-repository";
import { ContextualUseSuggestionsPanel } from "../contextual-use-suggestions-panel";
import { loadContextAdvisoryReview } from "@/lib/writing-engine/whole-writing/context-advisory-review";
import { loadPassageContextReview, type PassageReviewRow } from "@/lib/writing-engine/whole-writing/context-passage-review";
import { loadReturnedContextExcerpts } from "@/lib/writing-engine/whole-writing/returned-context-excerpts";
import { indexSnapshotOccurrences } from "@/lib/writing-engine/whole-writing/occurrence-index";
import type { SourceSnapshot } from "@/lib/writing-engine/whole-writing/source";

type CourseReviewDetailPageProps = {
  params: Promise<{ submissionId: string }>;
  searchParams?: Promise<{
    child?: string;
    mode?: string;
    saved?: string;
    error?: string;
    section?: string;
  }>;
};


type MisspellingReviewRow = {
  id: string;
  misspelled_word: string;
  corrected_word: string;
  suggested_word: string | null;
  error_type:
    | "Phonic"
    | "Pattern/rule"
    | "Morphology"
    | "Homophone"
    | "Irregular/tricky memory word"
    | "Careless performance error"
    | null;
  secondary_error_type:
    | "Phonic"
    | "Pattern/rule"
    | "Morphology"
    | "Homophone"
    | "Irregular/tricky memory word"
    | "Careless performance error"
    | null;
  is_false_positive: boolean | null;
  notes: string | null;
  position_start: number | null;
  position_end: number | null;
};

function hasReturnedCorrectionRows(rows: UnifiedSpellingReviewItem[]) {
  return rows.some((row) => row.source === "returned_correction");
}

async function LessonSpellingReviewContent(props: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  rows: UnifiedSpellingReviewItem[];
  contextPairs: { member_a: string; member_b: string; micro_skill_key: string }[];
  submissionId: string;
  parentUserId: string;
  childId: string;
  taskId: string;
  redirectPath: string;
  phase: UnifiedSpellingReviewWorkflowPhase;
}) {
  const [provider, returnedContextExcerpts] = await Promise.all([
    getReviewWorkCandidateCaptureMicroSkillProvider({ supabase: props.supabase }),
    loadReturnedContextExcerpts({ client: props.supabase,
      issueIds: props.rows.filter((row) => row.source === "returned_correction" &&
        row.provenance.sourceKind === "contextual_advisory_v4")
        .map((row) => row.sourceIds.originalWritingIssueId)
        .filter((id): id is string => Boolean(id)),
      parentUserId: props.parentUserId, childId: props.childId, taskId: props.taskId }),
  ]);
  return <UnifiedSpellingReviewTable rows={props.rows}
    contextPairs={props.contextPairs}
    returnedContextExcerpts={returnedContextExcerpts}
    options={provider.status === "available" ? provider.options : []}
    submissionId={props.submissionId} redirectPath={props.redirectPath}
    reviewWorkflowPhase={props.phase} />;
}

function getReviewWorkflowPhase(input: {
  parentReviewStatus: string | null | undefined;
  unifiedSpellingReviewItems: UnifiedSpellingReviewItem[];
}): UnifiedSpellingReviewWorkflowPhase {
  if (input.parentReviewStatus === "approved") {
    return "read_only";
  }

  if (hasReturnedCorrectionRows(input.unifiedSpellingReviewItems)) {
    return "returned_correction";
  }

  if (input.parentReviewStatus === "pending") {
    return "prepare_retry";
  }

  return "returned_correction";
}

type WritingIssueSuggestionRow = ReviewWritingIssueSuggestionDetailProjection;

async function loadParentIdentifiedOccurrenceCandidates(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  submissionId: string;
  parentUserId: string;
  childId: string;
  canIndex: boolean;
  sourceRead?: Promise<{ data: SourceSnapshot | null; error: unknown }>;
}) {
  const { data: snapshot, error: snapshotError } = await (input.sourceRead ?? input.supabase
    .from("writing_source_snapshots")
    .select("*")
    .eq("submission_id", input.submissionId)
    .eq("parent_user_id", input.parentUserId)
    .eq("child_id", input.childId)
    .maybeSingle());

  // The whole-writing migrations and cohort capture are independently
  // deployable. Review Work remains usable while either is unavailable.
  if (snapshotError) return { rows: [] as ParentIdentifiedOccurrenceCandidate[], reason: "The original writing could not be read. Try refreshing this review." };
  if (!snapshot) return { rows: [] as ParentIdentifiedOccurrenceCandidate[], reason: "This submission has no captured writing source, so exact context selection is unavailable." };

  async function readOccurrences() {
    const occurrences: ParentIdentifiedOccurrenceCandidate[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await input.supabase
        .from("writing_occurrences")
        .select("id,observed_text,field_path,start_utf16,end_utf16,provenance")
        .eq("snapshot_id", snapshot.id)
        .eq("provenance", "learner_response")
        .order("field_path", { ascending: true })
        .order("start_utf16", { ascending: true })
        .range(offset, offset + 999);
      if (error) throw error;
      const rows = data ?? [];
      occurrences.push(...rows.map((row) => ({
        id: row.id,
        observedText: row.observed_text,
        fieldPath: row.field_path,
        startUtf16: row.start_utf16,
        endUtf16: row.end_utf16,
        provenance: row.provenance as "learner_response" | "unknown",
      })));
      if (rows.length < 1000) break;
    }
    return occurrences;
  }
  try {
    let rows = await readOccurrences();
    if (!rows.length && input.canIndex) {
      const indexed = await indexSnapshotOccurrences(createServiceRoleClient(), snapshot as SourceSnapshot);
      if (indexed.reason === "NO_VERIFIED_WRITING") return { rows, reason: "This source has no verified learner-written words for exact context selection." };
      if (indexed.reason === "NO_WORDS") return { rows, reason: "No selectable words were found in the verified writing." };
      rows = await readOccurrences();
    }
    return { rows, reason: rows.length ? null : "No selectable words were found in the original writing." };
  } catch {
    return { rows: [] as ParentIdentifiedOccurrenceCandidate[], reason: "Exact word positions could not be prepared. Refresh this review to retry." };
  }
}

type LessonReviewActionsProps = {
  submissionId: string;
  redirectPath: string;
  parentReviewNote: string | null;
  reviewableFields: ReturnType<typeof extractReviewableLessonFields>;
  completionSummary: UnifiedSpellingReviewCompletionSummary;
  showZeroSuggestionGuidance: boolean;
  freeWritingEvidenceCandidates: FreeWritingEvidenceReviewCandidate[];
  authenticUse: AuthenticUseReview;
  passageReview: Awaited<ReturnType<typeof loadPassageContextReview>>;
};

function LessonFeedbackSection(props: Pick<LessonReviewActionsProps,
  "submissionId" | "parentReviewNote" | "reviewableFields">) {
  const returnFormId = `lesson-send-back-${props.submissionId}`;
  return <div className="grid gap-4">
    <p className="text-sm leading-6 text-[color:var(--mid)]">
      Add guidance beside each answer. The child sees these notes when you choose Send back to child.
    </p>
    <label className="grid gap-1 text-sm text-[color:var(--ink)]">
      <span className="font-medium">Parent note</span>
      <textarea form={returnFormId} name="parent_review_note" rows={3}
        defaultValue={props.parentReviewNote ?? ""}
        className="rounded-2xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[color:var(--ink)]"
        placeholder="Tell her what to fix before trying again." />
    </label>
    {props.reviewableFields.length ? props.reviewableFields.map((field) =>
      <div key={field.key} className="rounded-2xl border border-[var(--border)] bg-white px-4 py-4">
        <p className="text-sm font-semibold text-[color:var(--ink)]">{field.label}</p>
        <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-[rgba(255,247,220,0.35)] px-3 py-2 text-sm leading-6 text-[color:var(--ink)]">{field.value}</p>
        <label className="mt-3 grid gap-1 text-sm text-[color:var(--ink)]">
          <span className="font-medium">Feedback for this answer</span>
          <textarea form={returnFormId} name={`field_feedback__${field.key}`} rows={3}
            defaultValue={field.feedback}
            className="rounded-2xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[color:var(--ink)]"
            placeholder="Tell her exactly what to improve in this answer." />
        </label>
      </div>) : <p className="rounded-xl bg-[var(--mist)] p-3 text-sm text-[var(--mid)]">
        This submission has no structured answers or quiz questions for individual feedback. You can still send a parent note.
      </p>}
  </div>;
}

function LessonReviewActionFooter(props: LessonReviewActionsProps) {
  const passagePending = props.passageReview.readError || props.passageReview.status === "pending" ||
    props.passageReview.rows.some((row) => !row.dismissed && row.issueStatus === null);
  const authenticActive = props.authenticUse.control.mode !== "off";
  const manualRequired = props.authenticUse.preview?.requiresManualReview || props.authenticUse.sourceMissing || passagePending;
  const approvalBlocked = !props.completionSummary.canComplete || (passagePending && !authenticActive);
  const blockingReasons = [...props.completionSummary.blockingReasons,
    ...(passagePending && !authenticActive ? ["Finish or dismiss the context suggestions before approval."] : [])];
  const evidence = props.authenticUse.control.mode !== "enabled"
    ? props.freeWritingEvidenceCandidates.filter((candidate) => candidate.canConfirm) : [];
  const confirmations = () => <>
    {evidence.length ? <fieldset className="grid gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <legend className="font-semibold">Confirm free-writing Gold Bar evidence</legend>
      {evidence.map((candidate) => <label key={candidate.id} className="flex items-start gap-2">
        <input type="checkbox" name="free_writing_evidence_candidate_id" value={candidate.id} defaultChecked className="mt-1" />
        <span>{candidate.matched_word} in {candidate.source_field_key}{candidate.would_award_golden_bar ? " · possible Gold Bar" : " · forge evidence"}</span>
      </label>)}
    </fieldset> : null}
    {props.passageReview.status === "partial" ? <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
      <input type="checkbox" name="context_remainder_reviewed" value="true" required className="mt-1" />
      <span>I manually reviewed the writing beyond the first {props.passageReview.scanWindowLimit ?? PASSAGE_CONTEXT_MAX_WINDOWS} scan windows.</span>
    </label> : null}
    {props.authenticUse.eligibleForAwards ? <div className="grid gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
      <label className="flex items-start gap-2"><input type="checkbox" name="authentic_use_review_confirmed" value="true" required className="mt-1" />
        <span>I checked the original lesson writing and recorded any spelling or context errors.</span></label>
      {manualRequired ? <label className="flex items-start gap-2"><input type="checkbox" name="authentic_use_manual_review" value="true" required className="mt-1" />
        <span>Automatic checks are incomplete. I manually reviewed the original writing.</span></label> : null}
    </div> : null}
  </>;
  const hiddenInputs = <>
    <input type="hidden" name="submission_id" value={props.submissionId} />
    <input type="hidden" name="redirect_path" value={props.redirectPath} />
  </>;
  return <section aria-label="Review decisions" className="brand-card rounded-3xl p-4 md:p-5">
    <p className="brand-eyebrow">Review decisions</p>
    {props.showZeroSuggestionGuidance ? <p className="mt-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
      No suggestions found. Check the work and mark it complete when satisfied.
    </p> : null}
    <ReviewDecisionGroup className="mt-4 grid gap-3 md:grid-cols-2 md:items-start">
      <form id={`lesson-send-back-${props.submissionId}`} action={returnSubmissionToChild}
        className="grid gap-3 rounded-2xl border border-[var(--border)] bg-white p-4">
        {hiddenInputs}{confirmations()}
        <ReviewSendBackButton />
        <p className="text-xs text-[var(--mid)]">Sends the parent note and answer feedback to the child.</p>
      </form>
      <form action={approveSubmissionReview}
        className="grid gap-3 rounded-2xl border border-[var(--border)] bg-white p-4">
        {hiddenInputs}{confirmations()}
        <ReviewActionSubmitButton className="brand-primary-btn justify-center disabled:cursor-not-allowed disabled:opacity-60"
          pendingLabel="Approving…" pendingMessage="Saving your review and marking the work complete. Please wait."
          disabled={approvalBlocked}>Approve / mark complete</ReviewActionSubmitButton>
        {approvalBlocked ? <div className="grid gap-1 text-xs text-[var(--mid)]">
          {blockingReasons.map((reason) => <p key={reason}>{reason}</p>)}
        </div> : null}
      </form>
    </ReviewDecisionGroup>
  </section>;
}

async function DeferredLessonSpellingReviewContent(props: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  rowsPromise: Promise<UnifiedSpellingReviewItem[]>;
  contextPairsPromise: Promise<{ member_a: string; member_b: string; micro_skill_key: string }[]>;
  submissionId: string; parentUserId: string; childId: string; taskId: string;
  redirectPath: string; phase: UnifiedSpellingReviewWorkflowPhase;
}) {
  const [rows, contextPairs] = await Promise.all([props.rowsPromise, props.contextPairsPromise]);
  return <LessonSpellingReviewContent {...props} rows={rows} contextPairs={contextPairs} />;
}

async function loadLessonContextPairs() {
  const result = await createServiceRoleClient().from("contextual_micro_skill_pairs")
    .select("member_a,member_b,micro_skill_key");
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}

async function DeferredLessonContextTable(props: Omit<ComponentProps<typeof UnifiedSpellingReviewTable>, "contextPairs"> & {
  contextPairsPromise: Promise<{ member_a: string; member_b: string; micro_skill_key: string }[]>;
}) {
  const contextPairs = await props.contextPairsPromise;
  return <UnifiedSpellingReviewTable {...props} contextPairs={contextPairs} />;
}

async function DeferredLessonAuthenticUse(props: { reviewPromise: Promise<AuthenticUseReview> }) {
  const review = await props.reviewPromise;
  return <div className="grid gap-2 text-sm text-[var(--ink)]">
    <p>{review.finalised ? "The first review is finalised; retries add no new credit." :
      review.eligibleForAwards ? "Qualifying words can receive credit when the first review is completed." :
      review.control.mode === "off" ? "Authentic use is not enabled for this child." :
      review.sourceMissing ? "The immutable original writing is unavailable, so authentic use cannot be verified." :
      !review.firstAttempt ? "Authentic-use credit is available only on the first submission." :
      "This writing predates authentic-use activation and has no historical credit grant."}</p>
    <p>{SUPPLIED_SPELLING_EXPLANATION}</p>
    <p>Qualifying words: {review.preview?.candidates.map((word) => word.observedWord).join(", ") || "None"}.</p>
    <p>Excluded by spelling or context findings: {review.preview?.blocked.map((word) => word.wordKey).join(", ") || "None"}.</p>
  </div>;
}

async function DeferredLessonReviewActionFooter(props: {
  submissionId: string; redirectPath: string; parentReviewNote: string | null;
  reviewableFields: ReturnType<typeof extractReviewableLessonFields>;
  passageReview: Awaited<ReturnType<typeof loadPassageContextReview>>;
  parentReviewStatus: string; contextDeliveryCount: number;
  rowsPromise: Promise<UnifiedSpellingReviewItem[]>;
  evidencePromise: Promise<FreeWritingEvidenceReviewCandidate[]>;
  authenticUsePromise: Promise<AuthenticUseReview>;
}) {
  const [rows, freeWritingEvidenceCandidates, authenticUse] = await Promise.all([
    props.rowsPromise, props.evidencePromise, props.authenticUsePromise,
  ]);
  return <LessonReviewActionFooter submissionId={props.submissionId} redirectPath={props.redirectPath}
    parentReviewNote={props.parentReviewNote} reviewableFields={props.reviewableFields}
    passageReview={props.passageReview} authenticUse={authenticUse}
    freeWritingEvidenceCandidates={freeWritingEvidenceCandidates}
    completionSummary={summarizeUnifiedSpellingReviewCompletion(rows)}
    showZeroSuggestionGuidance={props.parentReviewStatus === "pending" && rows.length === 0 &&
      props.contextDeliveryCount === 0} />;
}

function renderHighlightedText(
  text: string,
  misspellings: MisspellingReviewRow[],
  contextRows: PassageReviewRow[] = [],
) {
  const spelling = misspellings.filter((row) => row.position_start !== null && row.position_end !== null &&
    row.position_start >= 0 && row.position_end > row.position_start && row.position_end <= text.length);
  const context = contextRows.filter((row) => !row.dismissed && row.sourceStatus === "ready" &&
    row.startUtf16 >= 0 && row.endUtf16 <= text.length && row.endUtf16 > row.startUtf16 &&
    text.slice(row.startUtf16, row.endUtf16) === row.observed);
  const boundaries = [...new Set([0, text.length,
    ...spelling.flatMap((row) => [row.position_start!, row.position_end!]),
    ...context.flatMap((row) => [row.startUtf16, row.endUtf16])])].sort((a, b) => a - b);
  const segments: ReactNode[] = [];
  for (let index = 0; index < boundaries.length - 1; index++) {
    const start = boundaries[index], end = boundaries[index + 1];
    if (start === end) continue;
    const passage = context.find((row) => row.startUtf16 <= start && row.endUtf16 >= end);
    if (passage) {
      segments.push(<mark key={`context-${index}`} id={start === passage.startUtf16 ? `context-${passage.findingId}` : undefined}
        tabIndex={start === passage.startUtf16 ? -1 : undefined}
        className="rounded-md bg-sky-200 px-0.5 text-[color:var(--ink)] ring-1 ring-sky-400 focus:bg-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-800 target:bg-sky-300 target:ring-2 target:ring-sky-800"
        title={`${passage.observed} → ${passage.correction}`}>{text.slice(start, end)}</mark>);
      continue;
    }
    const spellingRow = spelling.find((row) => row.position_start! <= start && row.position_end! >= end);
    segments.push(spellingRow ? <mark key={`spelling-${index}`}
      className="rounded-md bg-amber-100 px-0.5 text-[color:var(--ink)] ring-1 ring-amber-200"
      title={`${spellingRow.misspelled_word} → ${spellingRow.corrected_word}`}>{text.slice(start, end)}</mark>
      : text.slice(start, end));
  }
  return segments.length ? segments : text;
}

export default async function CourseReviewDetailPage({
  params,
  searchParams,
}: CourseReviewDetailPageProps) {
  noStore();
  const { submissionId: reviewEntryId } = await params;
  const reviewEntry = parseReviewWorkEntryId(reviewEntryId);
  const resolvedSearchParams = await searchParams;
  const mode = normaliseAppMode(resolvedSearchParams?.mode ?? "parent");
  const { supabase, user, children: childRows } = await getAuthenticatedContext();

  if (!user) {
    redirect("/login");
  }

  const activeChildIdFromCookie = await getActiveChildIdFromCookies();
  const children = childRows.filter((child) => !child.is_archived);
  const selectedChild = selectChildById(
    children,
    resolvedSearchParams?.child ?? activeChildIdFromCookie,
  );

  if (!selectedChild) {
    notFound();
  }

  const reviewPath = buildScopedPath("/courses/review", selectedChild.id, mode);

  if (reviewEntry.sourceType === "adle_review_v3") {
    if (mode !== "parent") {
      redirect(buildScopedPath("/learn/week", selectedChild.id, "child"));
    }
    const serviceClient = createServiceRoleClient();
    const detail = await loadAdleReviewWorkDetail({
      userClient: supabase,
      serviceClient,
      parentUserId: user.id,
      childId: selectedChild.id,
      sourceId: reviewEntry.id,
    });
    if (!detail) notFound();
    const [adleSpellingRows, candidateCaptureMicroSkillProvider, adleContextReview, adleAuthenticUseReview, adleParentContext] =
      await Promise.all([
        loadAdleUnifiedSpellingReviewItems({ serviceClient, detail }),
        getReviewWorkCandidateCaptureMicroSkillProvider({ supabase }),
        loadAdleContextReview({ client: serviceClient, reviewSessionId: detail.reviewSessionId,
          parentUserId: detail.parentUserId, childId: detail.childId,
          submittedText: detail.submittedWritingText }),
        loadAdleAuthenticUseReview({ client: serviceClient, detail }),
        loadAdleParentContextChoices({ client: serviceClient, reviewSessionId: detail.reviewSessionId,
          parentUserId: detail.parentUserId, childId: detail.childId }),
      ]);
    const originalSuccessCount = detail.targets.filter(
      (target) => target.originalOutcome === "success",
    ).length;
    const repairedCount = detail.targets.filter(
      (target) => target.repairState === "completed_correct",
    ).length;
    const notSecuredCount = detail.targets.filter(
      (target) => target.repairState === "attempted_not_secured",
    ).length;
    const detailPath = buildScopedPath(
      `/courses/review/${reviewEntryId}`,
      selectedChild.id,
      mode,
    );

    return (
      <AppShell
        currentPath="/courses/review"
        mode={mode}
        activeChildId={selectedChild.id}
        availableChildren={children}
        userEmail={user.email}
      >
        <section className="review-work grid gap-4">
          <div className="brand-card rounded-3xl p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="brand-eyebrow">
                  ADLE Review · {formatCourseDate(detail.assignmentDate)}
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
                  {detail.challengeTitle}
                </h1>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                    Learner Review complete
                  </span>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${detail.observationalStatus === "reviewed" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-sky-200 bg-sky-50 text-sky-700"}`}
                  >
                    {detail.observationalStatus === "reviewed"
                      ? "Reviewed"
                      : "Available to review"}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-[color:var(--mid)]">
                  Parent inspection does not affect completion, schedules or
                  rewards.
                </p>
              </div>
              <div className="grid gap-3">
                <Link href={reviewPath} className="brand-secondary-btn">
                  Back to review list
                </Link>
                <div className="grid grid-cols-2 gap-2 text-center text-xs font-medium sm:grid-cols-4">
                  <span className="rounded-2xl border border-[var(--border)] bg-white px-3 py-2">
                    {detail.targets.length} targets
                  </span>
                  <span className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">
                    {originalSuccessCount} correct
                  </span>
                  <span className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                    {repairedCount} repaired
                  </span>
                  <span className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                    {notSecuredCount} not secured
                  </span>
                </div>
              </div>
            </div>
            <TargetWordDetails detail={detail} />
            {resolvedSearchParams?.saved ? (
              <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {resolvedSearchParams.saved}
              </p>
            ) : null}
            {resolvedSearchParams?.error ? (
              <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {resolvedSearchParams.error}
              </p>
            ) : null}
          </div>

          <AdleReviewSections
            detail={detail}
            contextReview={adleContextReview}
            parentContext={adleParentContext}
            authenticUse={adleAuthenticUseReview}
            rows={adleSpellingRows}
            options={
              candidateCaptureMicroSkillProvider.status === "available"
                ? candidateCaptureMicroSkillProvider.options
                : []
            }
            redirectPath={detailPath}
          />
        </section>
      </AppShell>
    );
  }

  if (reviewEntry.sourceType === "manual_writing_sample") {
    const { data: manualSample } = await supabase
      .from("writing_samples")
      .select(
        "id, title, source, sample_text, written_at, created_at, child_id, review_completed_at",
      )
      .eq("id", reviewEntry.id)
      .eq("parent_user_id", user.id)
      .eq("child_id", selectedChild.id)
      .is("task_submission_id", null)
      .maybeSingle();

    if (!manualSample) {
      notFound();
    }

    const [
      { data: misspellingRows, error: misspellingError },
      { data: writingIssueRows, error: writingIssueError },
      { data: writingIssueSuggestionRows, error: writingIssueSuggestionError },
      { data: parentVerificationRows, error: parentVerificationError },
      manualCandidateSkillProvider,
      { data: manualCandidateRows },
    ] = await Promise.all([
      supabase
        .from("misspelling_instances")
        .select(
          "id, misspelled_word, corrected_word, suggested_word, error_type, secondary_error_type, is_false_positive, notes, position_start, position_end",
        )
        .eq("writing_sample_id", manualSample.id)
        .eq("parent_user_id", user.id)
        .order("position_start", { ascending: true }),
      supabase
        .from("writing_issues")
        .select(
          "id, task_submission_id, source_misspelling_instance_id, source_suggestion_id, issue_status, final_classification, observed_text, approved_replacement, micro_skill_key, parent_review_note, parent_marked_at",
        )
        .eq("writing_sample_id", manualSample.id)
        .eq("parent_user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("writing_issue_suggestions")
        .select(
          "id, task_submission_id, misspelling_instance_id, suggestion_status, source_type, observed_text, suggested_replacement, suggested_micro_skill_key, notes, metadata",
        )
        .eq("writing_sample_id", manualSample.id)
        .eq("parent_user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("parent_verifications")
        .select(
          "id, source_entity_id, decision, suggested_category_code, suggested_micro_skill_key, verified_micro_skill_key, verification_notes, metadata, verified_at",
        )
        .eq("writing_sample_id", manualSample.id)
        .eq("parent_user_id", user.id)
        .order("verified_at", { ascending: false }),
      getReviewWorkCandidateCaptureMicroSkillProvider({ supabase }),
      supabase
        .from("parent_verified_spelling_candidate_mappings")
        .select("id,misspelling_normalized,correct_spelling_normalized,micro_skill_key")
        .eq("parent_user_id", user.id)
        .eq("child_id", selectedChild.id)
        .eq("writing_sample_id", manualSample.id)
        .eq("source_provenance", "manual_writing_sample_parent_verified")
        .order("created_at", { ascending: false }),
    ]);

    const candidateIds = (manualCandidateRows ?? []).map((row) => row.id);
    const { data: manualIntakeRows } = candidateIds.length > 0
      ? await createServiceRoleClient().from("adle_canonical_intake_candidates")
          .select("source_candidate_mapping_id,candidate_state,blockers,learning_item_id")
          .eq("child_id", selectedChild.id)
          .in("source_candidate_mapping_id", candidateIds)
      : { data: [] };
    const intakeByCandidateId = new Map((manualIntakeRows ?? []).map((row) => [
      row.source_candidate_mapping_id, row,
    ]));
    const manualCandidateStatuses = (manualCandidateRows ?? []).map((row) => {
      const intake = intakeByCandidateId.get(row.id);
      return {
        id: row.id,
        misspelling: row.misspelling_normalized,
        correction: row.correct_spelling_normalized,
        microSkillKey: row.micro_skill_key,
        candidateState: intake?.candidate_state ?? null,
        blockers: intake?.blockers ?? [],
        learningItemId: intake?.learning_item_id ?? null,
      };
    });

    const misspellings = (misspellingRows ?? []) as MisspellingReviewRow[];
    const writingIssues = (writingIssueRows ??
      []) as ReviewWritingIssueWithSourceSuggestionRow[];
    const writingIssueSuggestions = (writingIssueSuggestionRows ??
      []) as WritingIssueSuggestionRow[];
    const parentManualSuggestionIds = new Set(
      writingIssueSuggestions
        .filter((suggestion) => suggestion.source_type === "parent_manual")
        .map((suggestion) => suggestion.id),
    );
    const parentAuthoredManualIssues = writingIssues.filter(
      (issue) =>
        typeof issue.source_suggestion_id === "string" &&
        parentManualSuggestionIds.has(issue.source_suggestion_id),
    );
    const sharedDurableIssues = writingIssues.filter(
      (issue) =>
        !(
          typeof issue.source_suggestion_id === "string" &&
          parentManualSuggestionIds.has(issue.source_suggestion_id)
        ),
    );
    const parentVerifications = (parentVerificationRows ?? []) as Parameters<
      typeof buildSuggestedIssuePanelModel
    >[0]["parentVerifications"];
    const panelModel = buildSuggestedIssuePanelModel({
      sourceType: "manual_writing_sample",
      misspellings,
      writingIssues: sharedDurableIssues,
      writingIssueSuggestions,
      parentVerifications,
      taskSubmissionId: null,
      writingSampleId: manualSample.id,
      derivedTemplateMetadataByMicroSkillKey: {},
      hasCanonicalWritingSource: true,
      analysisAttempted: true,
      isReviewed: false,
      hasLoadError:
        Boolean(misspellingError) ||
        Boolean(writingIssueError) ||
        Boolean(writingIssueSuggestionError) ||
        Boolean(parentVerificationError),
    });
    const manualSampleDate = manualSample.written_at ?? manualSample.created_at;
    const manualSampleQueueStatus = getManualReviewSampleStatus({
      reviewCompletedAt:
        typeof manualSample.review_completed_at === "string"
          ? manualSample.review_completed_at
          : null,
      unresolvedMisspellingCount: panelModel.summary.unresolvedCount,
    });

    return (
      <AppShell
        currentPath="/courses/review"
        mode={mode}
        activeChildId={selectedChild.id}
        availableChildren={children}
        userEmail={user.email}
      >
        <section className="grid gap-4">
          <div className="brand-card rounded-3xl p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="brand-eyebrow">Manual writing sample</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
                  {manualSample.title?.trim() || "Manual writing sample"}
                </h1>
                <p className="mt-2 text-sm leading-6 text-[color:var(--mid)]">
                  Entered through{" "}
                  {manualSample.source?.trim() || "Add Writing Sample"} ·{" "}
                  {formatCourseDate(manualSampleDate.slice(0, 10))}
                </p>
              </div>
              <Link href={reviewPath} className="brand-secondary-btn">
                Back to review list
              </Link>
            </div>
            {resolvedSearchParams?.saved ? (
              <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {resolvedSearchParams.saved}
              </p>
            ) : null}
            {resolvedSearchParams?.error ? (
              <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {resolvedSearchParams.error}
              </p>
            ) : null}
          </div>

          <section className="brand-card overflow-hidden rounded-3xl p-0">
            <table className="min-w-full border-collapse text-left text-[13px]">
              <tbody>
                <tr className="border-b border-[var(--border)]">
                  <th className="w-44 bg-[rgba(255,247,220,0.35)] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--mid)]">
                    Review status
                  </th>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${manualSampleQueueStatus.tone}`}
                    >
                      {manualSampleQueueStatus.label}
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-[var(--border)]">
                  <th className="w-44 bg-[rgba(255,247,220,0.35)] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--mid)]">
                    Source type
                  </th>
                  <td className="px-4 py-3 text-[color:var(--ink)]">
                    Manual writing sample
                  </td>
                </tr>
                <tr>
                  <th className="w-44 bg-[rgba(255,247,220,0.35)] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--mid)]">
                    Panel mode
                  </th>
                  <td className="px-4 py-3 text-[color:var(--ink)]">
                    {panelModel.panelModeLabel}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          <div className="brand-card rounded-3xl p-4 md:p-5">
            <p className="brand-eyebrow">Original writing</p>
            <p className="mt-2 text-sm leading-6 text-[color:var(--mid)]">
              {panelModel.originalWritingDescription}
            </p>
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-white px-4 py-4">
              <p className="whitespace-pre-wrap text-sm leading-7 text-[color:var(--ink)]">
                {renderHighlightedText(manualSample.sample_text, misspellings)}
              </p>
            </div>
          </div>

          <ManualSampleParentIssueSection
            writingSampleId={manualSample.id}
            redirectPath={buildScopedPath(
              `/courses/review/${reviewEntryId}`,
              selectedChild.id,
              mode,
            )}
            isCompleted={Boolean(manualSample.review_completed_at)}
            completedAt={
              typeof manualSample.review_completed_at === "string"
                ? manualSample.review_completed_at
                : null
            }
          />

          <ManualSampleSpellingCandidateSection
            writingSampleId={manualSample.id}
            redirectPath={buildScopedPath(
              `/courses/review/${reviewEntryId}`,
              selectedChild.id,
              mode,
            )}
            options={manualCandidateSkillProvider.status === "available"
              ? manualCandidateSkillProvider.options : []}
          />

          <ManualSampleSpellingStatusSection rows={manualCandidateStatuses} />

          <ManualSampleParentAuthoredIssuesSection
            rows={parentAuthoredManualIssues}
          />

          <SuggestedIssuesPanel
            model={panelModel}
            submissionId={reviewEntryId}
            redirectPath={buildScopedPath(
              `/courses/review/${reviewEntryId}`,
              selectedChild.id,
              mode,
            )}
            candidateCaptureMicroSkillProvider={{
              status: "blocked",
              reason: "no_options_available",
            }}
            pendingCandidateMappingsByMisspellingId={new Map()}
            manualSampleCapture
          />
        </section>
      </AppShell>
    );
  }

  const submissionId = reviewEntry.id;
  const { data: submission } = await supabase
    .from("task_submissions")
    .select(
      "id, task_id, course_id, child_id, submission_text, submitted_at, parent_review_status, parent_review_note, parent_reviewed_at",
    )
    .eq("id", submissionId)
    .eq("parent_user_id", user.id)
    .eq("child_id", selectedChild.id)
    .maybeSingle();

  if (!submission) {
    notFound();
  }

  const reviewClient = createServiceRoleClient();
  const sourceRead = Promise.resolve(reviewClient.from("writing_source_snapshots").select("*")
    .eq("submission_id", submission.id).eq("parent_user_id", user.id)
    .eq("child_id", submission.child_id).maybeSingle()).then(result => ({
      data: result.data as SourceSnapshot | null, error: result.error,
    }));
  const [
    { data: task },
    { data: course },
    { data: linkedSample },
    { data: draftRow },
    { data: submittedPayload, error: submittedPayloadError },
    parentOccurrenceIndex,
    contextReviewDeliveries,
    contextAdvisory,
    passageReview,
    { count: previousSubmissionCount },
  ] = await Promise.all([
    supabase
      .from("course_tasks")
      .select("id, title, module_id, lesson_schema")
      .eq("id", submission.task_id)
      .eq("parent_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("courses")
      .select("id, title")
      .eq("id", submission.course_id)
      .eq("parent_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("writing_samples")
      .select("id, sample_text")
      .eq("task_submission_id", submission.id)
      .eq("parent_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("task_submission_drafts")
      .select("draft_payload")
      .eq("task_id", submission.task_id)
      .eq("child_id", submission.child_id)
      .eq("parent_user_id", user.id)
      .maybeSingle(),
    supabase.from("task_submission_payloads").select("payload_json")
      .eq("submission_id", submission.id).eq("parent_user_id", user.id)
      .eq("child_id", submission.child_id).maybeSingle(),
    loadParentIdentifiedOccurrenceCandidates({
      supabase,
      submissionId: submission.id,
      parentUserId: user.id,
      childId: submission.child_id,
      canIndex: submission.parent_review_status === "pending", sourceRead,
    }),
    loadPendingContextReviewDeliveries({
      client: createServiceRoleClient(),
      parentUserId: user.id,
      childId: submission.child_id,
      taskSubmissionId: submission.id,
    }),
    loadContextAdvisoryReview({
      client: reviewClient, sourceRead, submissionId: submission.id,
      parentUserId: user.id, childId: submission.child_id,
    }),
    loadPassageContextReview({
      client: reviewClient, sourceRead, submissionId: submission.id,
      parentUserId: user.id, childId: submission.child_id,
    }),
    supabase.from("task_submissions").select("id", { count: "exact", head: true })
      .eq("task_id", submission.task_id).eq("child_id", submission.child_id)
      .eq("parent_user_id", user.id).neq("id", submission.id),
  ]);
  if (submittedPayloadError) throw new Error("SUBMITTED_ANSWER_READ_UNAVAILABLE");
  const parentIdentifiedOccurrences = parentOccurrenceIndex.rows;
  const unifiedRowsPromise = loadUnifiedSpellingReviewItemsForSubmission({
    supabase, submissionId: submission.id, parentUserId: user.id, childId: submission.child_id,
    knownSubmission: { id: submission.id, task_id: submission.task_id }, writingSampleId: linkedSample?.id ?? null,
    includeRecommendations: false, knownFirstSubmission: previousSubmissionCount === 0,
  });
  const freeWritingEvidencePromise = getFreeWritingEvidenceCandidatesForReview({
    supabase, parentUserId: user.id, childId: submission.child_id, taskSubmissionId: submission.id,
  });
  const authenticUsePromise = loadAuthenticUseReview({
    submissionId: submission.id, parentUserId: user.id, childId: submission.child_id,
  });
  const isResubmission = (previousSubmissionCount ?? 0) > 0;
  const unifiedSpellingReviewItems = isResubmission ? await unifiedRowsPromise : [];
  const authenticUse = isResubmission ? await authenticUsePromise : null;
  const reviewWorkflowPhase = getReviewWorkflowPhase({
    parentReviewStatus: submission.parent_review_status,
    unifiedSpellingReviewItems,
  });
  const initialSection = isResubmission
    ? unifiedSpellingReviewItems.some(row => !row.terminalStatus) ? "words"
      : contextReviewDeliveries.length ||
        contextAdvisory.rows.some(row => row.parentClassification === null && row.sourceStatus === "ready") ||
        passageReview.rows.some(row => !row.dismissed && !row.confirmed && row.sourceStatus === "ready") ? "context"
      : authenticUse?.eligibleForAwards ? "authentic" : "feedback"
    : "writing";
  const selectedSection = resolvedSearchParams?.section ?? initialSection;
  const contextLoaded = selectedSection === "context";
  const wordsLoaded = selectedSection === "words";
  const contextPairsPromise = contextLoaded || wordsLoaded ? loadLessonContextPairs() : Promise.resolve([]);
  const recommendedRowsPromise = wordsLoaded ? unifiedRowsPromise.then(rows => attachStage2aMicroSkillRecommendationsToUnifiedRows({
    supabase: supabase as unknown as Parameters<typeof attachStage2aMicroSkillRecommendationsToUnifiedRows>[0]["supabase"],
    rows, parentUserId: user.id, childId: submission.child_id, submissionId: submission.id,
  })) : unifiedRowsPromise;
  const parsedSubmission = parseSubmissionReview(submission.submission_text);
  const submissionStatus = getSubmissionStatusLabel(
    submission.parent_review_status,
  );
  const lessonSchema =
    task?.lesson_schema &&
    typeof task.lesson_schema === "object" &&
    !Array.isArray(task.lesson_schema)
      ? task.lesson_schema
      : null;
  const reviewableFields = extractReviewableLessonFields(
    submittedPayload?.payload_json
      ? { __structured_lesson_response: submittedPayload.payload_json,
          __field_feedback: (draftRow?.draft_payload as Record<string, unknown> | null)?.__field_feedback }
      : draftRow?.draft_payload ?? null,
    lessonSchema,
  );
  const displayedWritingText = linkedSample?.sample_text ?? parsedSubmission.writtenResponse ?? "";
  const displayedSourceField = passageReview.sourceFields.find((field) => field.text === displayedWritingText);
  // These small reads restore the original review's resolver marks. Coordinates
  // are checked against the immutable field before a mark is rendered.
  const [spellingMarksResult, contextMarksResult] = await Promise.all([
    linkedSample ? supabase.from("misspelling_instances")
      .select("id,misspelled_word,corrected_word,is_false_positive,position_start,position_end,source_writing_occurrence_id,parent_authored_feedback")
      .eq("writing_sample_id", linkedSample.id).eq("parent_user_id", user.id)
      .order("position_start").limit(500) : Promise.resolve({ data: [], error: null }),
    supabase.from("writing_issues")
      .select("id,observed_text,approved_replacement,suggested_replacement,source_writing_occurrence_id,metadata,final_classification")
      .eq("task_submission_id", submission.id).eq("parent_user_id", user.id)
      .order("created_at", { ascending: false }).limit(500),
  ]);
  const occurrenceById = new Map(parentIdentifiedOccurrences.map((item) => [item.id, item]));
  const clearedContextOccurrences = new Set(contextAdvisory.rows
    .filter((row) => row.parentClassification === "VALID" || row.parentClassification === "EXCLUDED")
    .map((row) => row.occurrenceId));
  const writingHighlights: ReviewWritingHighlight[] = [
    ...(spellingMarksResult.data ?? []).flatMap((row) => {
      if (row.is_false_positive) return [];
      const occurrence = row.source_writing_occurrence_id
        ? occurrenceById.get(row.source_writing_occurrence_id) : null;
      const fieldPath = occurrence?.fieldPath ?? displayedSourceField?.path ?? "/rawSubmissionText";
      const start = occurrence?.startUtf16 ?? row.position_start;
      const end = occurrence?.endUtf16 ?? row.position_end;
      return fieldPath && typeof start === "number" && typeof end === "number"
        ? [{ fieldPath, start, end, observed: occurrence?.observedText ?? row.misspelled_word,
          intended: row.corrected_word, kind: "spelling" as const,
          origin: row.parent_authored_feedback ? "parent" as const : "resolver" as const }] : [];
    }),
    ...(contextMarksResult.data ?? []).flatMap((row) => {
      const metadata = row.metadata as Record<string, unknown> | null;
      if (metadata?.source_kind !== "contextual_advisory_v4" ||
          clearedContextOccurrences.has(row.source_writing_occurrence_id ?? "") ||
          row.final_classification === "not_a_learning_issue") return [];
      const occurrence = row.source_writing_occurrence_id
        ? occurrenceById.get(row.source_writing_occurrence_id) : null;
      return occurrence ? [{ fieldPath: occurrence.fieldPath, start: occurrence.startUtf16,
        end: occurrence.endUtf16, observed: occurrence.observedText,
        intended: row.approved_replacement ?? row.suggested_replacement ?? "review",
        kind: "context" as const,
        origin: metadata?.feedback_origin === "parent_added" ? "parent" as const : "resolver" as const }] : [];
    }),
    ...contextAdvisory.rows.flatMap((row) => {
      const occurrence = occurrenceById.get(row.occurrenceId);
      if (!occurrence || row.sourceStatus !== "ready" ||
          row.parentClassification === "VALID" || row.parentClassification === "EXCLUDED" ||
          (row.parentClassification !== "INVALID" &&
            row.machineStatus !== "INVALID" && row.machineStatus !== "UNCERTAIN")) return [];
      return [{ fieldPath: occurrence.fieldPath, start: occurrence.startUtf16,
        end: occurrence.endUtf16, observed: occurrence.observedText,
        intended: row.parentAlternative ?? row.machineAlternative ?? "review",
        kind: "context" as const, origin: row.parentClassification === "INVALID" ? "parent" as const : "resolver" as const }];
    }),
    ...passageReview.rows.filter((row) => !row.dismissed && row.sourceStatus === "ready")
      .map((row) => ({ fieldPath: row.fieldPath, start: row.startUtf16, end: row.endUtf16,
        observed: row.observed, intended: row.correction, kind: "context" as const,
        origin: row.confirmed ? "parent" as const : "resolver" as const })),
  ];

  return (
    <AppShell
      currentPath="/courses/review"
      mode={mode}
      activeChildId={selectedChild.id}
      availableChildren={children}
      userEmail={user.email}
    >
      <ReviewWordSelectionProvider><section className="review-work grid gap-4">
        <div className="brand-card rounded-3xl p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="brand-eyebrow">Lesson review submission</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
                {task?.title ?? "Lesson submission"}
              </h1>
              <p className="mt-2 text-sm leading-6 text-[color:var(--mid)]">
                {course?.title ?? "Course"} ·{" "}
                {formatCourseDate(submission.submitted_at.slice(0, 10))}
              </p>
              <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-medium ${submissionStatus.tone}`}>{submissionStatus.label}</span>
            </div>
            <Link href={reviewPath} className="brand-secondary-btn">
              Back to review list
            </Link>
          </div>
          {resolvedSearchParams?.saved ? (
            <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {resolvedSearchParams.saved}
            </p>
          ) : null}
          {resolvedSearchParams?.error ? (
            <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {resolvedSearchParams.error}
            </p>
          ) : null}
        </div>

        <ReviewGuidedSections
          storageKey={`lesson-review-${submission.id}`}
          initialSection={initialSection}
          sections={[
            { id: "writing", title: "Original writing & Add Word", summary: "Select a word in the submitted writing", keepMounted: true, content: (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
                <div className="min-w-0">
                  <p className="text-sm leading-6 text-[var(--mid)]">Select an exact word in the submitted writing to add spelling or context feedback.</p>
                  <div className="mt-3 rounded-2xl border border-[var(--border)] bg-white p-4">
                    <SelectableOriginalWriting text={displayedWritingText}
                      fieldPath={displayedSourceField?.path ?? "/rawSubmissionText"}
                      occurrences={parentIdentifiedOccurrences}
                      highlights={writingHighlights}
                      className="whitespace-pre-wrap text-sm leading-7 text-[var(--ink)]" />
                  </div>
                  {passageReview.sourceFields.filter((field) => field.path !== displayedSourceField?.path).map((field, index) =>
                    <div key={field.path} className="mt-3 rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="mb-2 text-xs font-medium text-[var(--mid)]">Original answer {index + 1}</p>
                      <SelectableOriginalWriting text={field.text} fieldPath={field.path}
                        occurrences={parentIdentifiedOccurrences}
                        highlights={writingHighlights}
                        className="whitespace-pre-wrap text-sm leading-7 text-[var(--ink)]" />
                    </div>)}
                </div>
                <ReviewAddWordForm spellingAction={addMissedWordToSubmissionReview}
                  contextAction={addParentContextualMiss} submissionId={submission.id}
                  sampleFieldPath={displayedSourceField?.path ?? "/rawSubmissionText"}
                  redirectPath={buildScopedPath(`/courses/review/${reviewEntryId}`, selectedChild.id, mode)}
                  occurrences={parentIdentifiedOccurrences} sourceFields={passageReview.sourceFields} />
                {parentOccurrenceIndex.reason ? <p role="status" className="text-sm text-amber-900">{parentOccurrenceIndex.reason}</p> : null}
              </div>
            ) },
            { id: "context", title: "Context analysis", summary: "AI and parent choices", loaded: contextLoaded, content: contextLoaded ? (
              <div className="grid gap-4">
                <ContextualUseSuggestionsPanel rows={contextReviewDeliveries}
                  redirectPath={buildScopedPath(`/courses/review/${reviewEntryId}`, selectedChild.id, mode)} />
                {passageReview.processingPaused && passageReview.status !== "complete" ? <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                  Automatic context checking is currently paused for the site. You can review this work and add feedback manually.
                </p> : null}
                {passageReview.status === "pending" ? <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Context checking is still running. Refresh before sending work back.</p> : null}
                {passageReview.status === "partial" ? <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><p role="status">Partially checked: Luna checked the first {passageReview.scanWindowLimit ?? PASSAGE_CONTEXT_MAX_WINDOWS} windows. The remaining writing was not checked. Review it manually before returning or approving this work.</p>
                  <details className="mt-2"><summary className="cursor-pointer font-semibold">Read unchecked writing</summary>{passageReview.uncheckedFields?.map((field, index) => <div key={field.path} className="mt-2 rounded-lg bg-white p-3"><p className="text-xs font-semibold">Remaining writing {index + 1}</p><p className="mt-1 whitespace-pre-wrap">{field.text}</p></div>)}</details>
                </div> : null}
                {passageReview.status === "complete" ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">AI context analysis is complete. {passageReview.rows.length ? "Review the findings below." : "No context choices were suggested."}</p> : null}
                {passageReview.status === "unavailable" ? <p role="status" className="rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{passageReview.exceedsScanLimit
                  ? `This writing exceeds Luna's ${PASSAGE_CONTEXT_MAX_WINDOWS}-window scan limit, so it was not sent to Luna. You can add a contextual word manually in Original writing.`
                  : "AI context analysis was unavailable for this submission. If the writing has verified word positions, you can add a contextual word in Original writing."}</p> : null}
                {passageReview.status === "failed" ? <div role="status" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
                  {passageReview.errorCode === "AI_PASSAGE_TOO_LONG"
                    ? passageReview.exceedsScanLimit
                      ? `This writing exceeds Luna's ${PASSAGE_CONTEXT_MAX_WINDOWS}-window scan limit. You can add a contextual word manually and continue.`
                      : "This writing exceeded the earlier scan limit and needs a new scan. You can add a contextual word manually and continue."
                    : "Luna could not finish checking this writing. You can add a contextual word manually and continue."}
                  {passageReview.canRetry ? <form action={retryPassageContextScan} className="mt-2">
                    <input type="hidden" name="submission_id" value={submission.id} />
                    <button className="brand-secondary-btn">Try again</button>
                  </form> : null}
                </div> : null}
                <Suspense fallback={<p role="status" className="text-sm text-[var(--mid)]">Loading context decisions…</p>}>
                  <DeferredLessonContextTable rows={[]} contextPairsPromise={contextPairsPromise}
                    contextRows={contextAdvisory.rows} passageRows={passageReview.rows}
                    contextReadOnly={!contextAdvisory.enabled} options={[]}
                    submissionId={submission.id}
                    redirectPath={buildScopedPath(`/courses/review/${reviewEntryId}`, selectedChild.id, mode)}
                    reviewWorkflowPhase={reviewWorkflowPhase} />
                </Suspense>
                <Suspense fallback={<p role="status" className="text-sm text-[var(--mid)]">Loading parent context choices…</p>}>
                  <ParentContextualFeedbackCases submissionId={submission.id}
                    parentUserId={user.id} childId={submission.child_id} />
                </Suspense>
              </div>
            ) : null },
            { id: "words", title: "Added misspellings", summary: "Review spelling decisions",
              count: isResubmission ? unifiedSpellingReviewItems.length : 0, loaded: wordsLoaded, content: wordsLoaded ? (
              <Suspense fallback={<p role="status" className="text-sm text-[var(--mid)]">Loading spelling decisions…</p>}>
                <DeferredLessonSpellingReviewContent supabase={supabase} rowsPromise={recommendedRowsPromise}
                  contextPairsPromise={contextPairsPromise}
                  submissionId={submission.id}
                  parentUserId={user.id} childId={submission.child_id} taskId={submission.task_id}
                  redirectPath={buildScopedPath(`/courses/review/${reviewEntryId}`, selectedChild.id, mode)}
                  phase={reviewWorkflowPhase} />
              </Suspense>
            ) : null },
            { id: "authentic", title: "Authentic use from original writing", summary: authenticUse?.eligibleForAwards ? "Confirmation needed" : "Review evidence", content: (
              <Suspense fallback={<p role="status" className="text-sm text-[var(--mid)]">Loading authentic-use evidence…</p>}>
                <DeferredLessonAuthenticUse reviewPromise={authenticUsePromise} />
              </Suspense>
            ) },
            { id: "feedback", title: "Structured lesson feedback", summary: "Notes beside answers", keepMounted: true, content: (
              <LessonFeedbackSection submissionId={submission.id}
                parentReviewNote={submission.parent_review_note} reviewableFields={reviewableFields} />
            ) },
          ]}
        />
        <Suspense fallback={<section className="brand-card rounded-3xl p-4 text-sm text-[var(--mid)]" role="status">Checking review decisions…</section>}>
          <DeferredLessonReviewActionFooter submissionId={submission.id}
            redirectPath={buildScopedPath(`/courses/review/${reviewEntryId}`, selectedChild.id, mode)}
            parentReviewNote={submission.parent_review_note} reviewableFields={reviewableFields}
            parentReviewStatus={submission.parent_review_status}
            contextDeliveryCount={contextReviewDeliveries.length}
            rowsPromise={unifiedRowsPromise} evidencePromise={freeWritingEvidencePromise}
            authenticUsePromise={authenticUsePromise} passageReview={passageReview} />
        </Suspense>
      </section></ReviewWordSelectionProvider>
    </AppShell>
  );
}
