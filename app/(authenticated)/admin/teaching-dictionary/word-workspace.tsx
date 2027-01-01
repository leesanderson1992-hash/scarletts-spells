"use client";
import { ApprovalStatus } from "./approval-status";
import { adminLessonLinkStatuses, dictionaryApprovalStatus, lessonLinkSummary, type AdminLessonLinkReview } from "@/lib/teaching-dictionary-manager/admin-approval-status";
import type { ReviewedFamilyRelationship } from '@/lib/teaching-dictionary-manager/family-relationship';
import { familyManagementHref, type ManagedFamily } from "@/lib/teaching-dictionary-manager/family-management-contract";
import {isRootReviewSkill} from "@/lib/teaching-dictionary-manager/root-workflow";
import { WordLessonProgressPanel } from "./word-lesson-progress-panel";
import { withNativeWordLessonProgress, type WordLessonProgress } from "@/lib/teaching-dictionary-manager/word-lesson-progress";
import { rootSkillsForMeaning, type RootLanguageAssignment } from "@/lib/teaching-dictionary-manager/root-language";
import { RootLanguageReview } from "./root-language-review";
import type { GrammaticalLink } from "@/lib/teaching-dictionary-manager/grammatical-links";
import { normaliseWrittenSyllableBreakdown } from "@/lib/teaching-dictionary-manager/authoring";
import { TransformationEditor } from "./transformation-editor";
import { FamilyRemoveButton } from "./family-remove-button";
import { FamilyLessonTasks } from "./family-lesson-tasks";

import {
  activityTransformationText,
  lessonActivityQuestion,
} from "@/lib/teaching-dictionary-manager/activity-question";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { ENDING_MICRO_SKILLS, type IngMicroSkill } from "@/lib/adle/ing/contracts";
import { StagingWordPublish } from "./staging-word-publish";
import { useRouter } from "next/navigation";
import { hydrateWorkspaceFacts } from "@/lib/teaching-dictionary-manager/workspace-hydration";
import { loadWordFamilyReview } from "./family-review-loader";
import { activityVariantsForRoute as resolveActivityVariantsForRoute } from "@/lib/adle/composable-lesson/activity-variants";
import type { CurriculumRouteDefinition } from "@/lib/adle/curriculum-readiness/route-registry";
import { SearchableAssignmentMenu } from "./searchable-assignment-menu";
import { assessWordActivities } from "@/lib/teaching-dictionary-manager/activity-assessment";
import { ACTIVITY_LABELS } from "@/lib/teaching-dictionary-manager/activity-matrix";
import {
  DICTIONARY_BANDS,
  publicationBlockers,
  routeContentsForSelectedSkills,
  routeForSkill as resolveRouteForSkill,
  routeWithSharedFacts,
  sharedRouteContentKeys,
  type WordDraftPayload,
  type RouteContentDraft,
} from "@/lib/teaching-dictionary-manager/contracts";
import { workspaceErrorMessage } from "@/lib/teaching-dictionary-manager/workspace-errors";
import { withCatalogueOrigin } from "@/lib/teaching-dictionary-manager/catalogue-navigation";
import { partOfSpeechOptions } from "@/lib/teaching-dictionary-manager/part-of-speech-options";
import { reviewedWordCanLaunch } from "@/lib/teaching-dictionary-manager/editorial-review";
import { inheritFamilyPartMeanings } from "@/lib/teaching-dictionary-manager/family-part-meanings";
import { publicationBlockerTarget } from "@/lib/teaching-dictionary-manager/readiness";
import {
  routeRequirements,
  requirementActivities,
} from "@/lib/teaching-dictionary-manager/workspace-requirements";
import {
  withDerivedMorphologyMetadata,
  dictationVariants,
  generatedWordSum,
  targetOccurrences,
  type ReviewedTransformation,
} from "@/lib/teaching-dictionary-manager/authoring";
import type { WordLessonPreview, WordPreflightSummary, WordReadinessResponse } from "@/lib/teaching-dictionary-manager/word-readiness-response";
import type { WordRouteStatus } from "@/lib/teaching-dictionary-manager/word-route-status";
import { approveTeachingDictionaryPartOfSpeech, saveWordWorkspace } from "./actions";

type FamilySearchResult = { kind: "lexical"; id: string; name: string; meaning: string; baseLemma: string; baseKind: "free_base" | "bound_root" };
import { launchReviewedAdleLesson } from "../adle-lesson-readiness/actions";
import { CompoundPartsEditor } from "./compound-parts-editor";
import {
  PairedDictationEditor,
  type PassageSet,
} from "./paired-dictation-editor";
import { PartSequenceEditor } from "./part-sequence-editor";
import { RouteFactsEditor } from "./route-facts-editor";
import { auditCanonicalMorphology } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import { morphologyReviewGuidance } from "@/lib/teaching-dictionary-manager/morphology-review-guidance";
import { ActionSubmitButton } from "./action-submit-button";
import { FormatHint } from "./format-hint";
import { WeakVowelRouteEditor } from "./weak-vowel-route-editor";
import { SenseEditor } from "./sense-editor";
import { DictationListen } from "./dictation-listen";
import type { SavedIrregularPluralLink } from '@/lib/teaching-dictionary-manager/saved-irregular-plural-links';
import { SenseMorphologyReview } from "./sense-morphology-review";
import { familyDisplayName, legacyFamilyBase } from "@/lib/teaching-dictionary-manager/family-display-name";
import { MultiSenseCsvPanel } from "./multi-sense-csv-panel";
import { prefillDictionaryMeanings } from "@/lib/teaching-dictionary-manager/meaning-prefill";
import { normaliseWordPronunciations } from "@/lib/teaching-dictionary-manager/pronunciation-authority";
import { legacySenseSet, senseSetErrors } from "@/lib/teaching-dictionary-manager/senses";
import type { DictionarySenseSet } from "@/lib/teaching-dictionary-manager/senses";
import { evaluateLessonCandidate, hasCandidateRule,
  type CandidateMorphology, type CandidateFamilyLink } from "@/lib/teaching-dictionary-manager/lesson-candidate";
import { weakVowelBlockerCode, weakVowelBlockerTarget, weakVowelRouteBlockers, type WeakVowelRouteFactsV1 } from "@/lib/teaching-dictionary-manager/weak-vowel-authoring";
import type { BritishRecording } from "@/lib/teaching-dictionary-manager/british-recordings";
import { prefillWeakVowelDrafts, type ReviewedWeakVowelSource, type ReviewedWeakVowelWrittenFact } from "@/lib/teaching-dictionary-manager/weak-vowel-prefill";
import type { WeakVowelFamilyPrefill } from "@/lib/teaching-dictionary-manager/weak-vowel-family-prefill";

const button =
  "rounded-lg bg-[var(--scarlett)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const input =
  "w-full min-w-0 rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm";
const overviewViews = [
  ["meaning", "Meaning"],
  ["pronunciation", "Pronunciation & dictation"],
  ["parts", "Word parts"],
  ["family", "Family"],
  ["lessons", "Micro-skills"],
  ["details", "Word details"],
] as const;

type OverviewView = typeof overviewViews[number][0];

const section = "min-w-0 rounded-xl border border-[var(--border)] bg-white";
const actions = "mt-3 flex flex-wrap justify-end gap-2";
type Skill = {
  micro_skill_key: string;
  display_name: string;
  skill_family_key: string;
  skill_cluster_key: string;
};
type Family = import("@/lib/teaching-dictionary-manager/base-family-summary").FamilySummary;
type Field = {
  key: string;
  label: string;
  options?: { value: string; label: string }[];
};

function Pencil({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${label}`}
      className="ml-1 inline-flex size-7 shrink-0 items-center justify-center rounded text-[color:var(--scarlett)]"
    >
      ✎
    </button>
  );
}
function Prompt({ text }: { text: string }) {
  const [position, setPosition] = useState<CSSProperties | null>(null);
  function place(target: HTMLElement) {
    const bounds = target.getBoundingClientRect();
    // CSS viewport math also keeps an already-open tooltip in bounds on resize.
    setPosition({ width: "min(288px, calc(100vw - 32px))",
      left: `clamp(16px, ${bounds.left}px, calc(100vw - min(288px, calc(100vw - 32px)) - 16px))`,
      top: `clamp(16px, ${bounds.bottom + 6}px, calc(100vh - 200px))` });
  }
  return (
    <span className="group relative inline-flex" onMouseEnter={event => place(event.currentTarget)} onFocus={event => place(event.currentTarget)}>
      <button
        type="button"
        aria-label="Show learner question"
        className="ml-2 inline-flex size-5 items-center justify-center rounded-full border border-[var(--border)] text-xs"
      >
        ?
      </button>
      <span
        role="tooltip"
        style={position ?? { visibility: "hidden" }}
        className="fixed z-50 hidden max-h-[60vh] overflow-y-auto rounded-lg border border-[var(--border)] bg-white p-3 text-sm font-normal shadow-lg group-focus-within:block group-hover:block"
      >
        {text}
      </span>
    </span>
  );
}
function LessonPreviewContent({ wordId, skill, enabled, children }: {
  wordId: string | null | undefined;
  skill: string;
  enabled: boolean;
  children: (preview: WordLessonPreview | undefined, error: boolean, retry: () => void) => ReactNode;
}) {
  const [preview, setPreview] = useState<WordLessonPreview>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled || !wordId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ preview: skill });
    fetch(`/api/admin/teaching-dictionary/${wordId}/lesson-readiness?${params}`, {
      cache: "no-store", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("TEACHING_PREVIEW_LOAD_FAILED");
      return response.json() as Promise<WordLessonPreview>;
    }).then(data => { if (!controller.signal.aborted) setPreview(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt, enabled, skill, wordId]);
  return children(preview, error, () => { setError(false); setAttempt(version => version + 1); });
}

function CompiledLessonPreview({ value }: { value: unknown }) {
  const [open, setOpen] = useState(false);
  return <details className="mt-3 text-sm" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer">Compiled lesson preview</summary>
    {open && <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-[var(--paper)] p-3 text-xs">{JSON.stringify(value, null, 2)}</pre>}
  </details>;
}

function InlineBritishRecording({ clip, label }: { clip: BritishRecording; label: string }) {
  const player = useRef<HTMLAudioElement>(null);
  return <span className="inline-flex shrink-0 items-center">
    <button type="button" className="inline-flex size-9 items-center justify-center rounded-full border border-[var(--border)] bg-white text-[color:var(--scarlett)] hover:border-[color:var(--scarlett)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--scarlett)]"
      aria-label={`Play reviewed British ${label} recording`} title={`Play British ${label} recording`}
      onClick={() => { void player.current?.play(); }}>▶</button>
    <audio ref={player} preload="none" src={clip.src} />
  </span>;
}

function Editable({
  label,
  value,
  id,
  onChange,
  options,
  hideLabel,
}: {
  hideLabel?: boolean;
  label: string;
  value: string;
  id: string;
  onChange: (value: string) => void;
  options?: Field["options"];
}) {
  const [editing, setEditing] = useState(false);
  const help: Record<string, { format: string; example: string }> = {
    "Display word": { format: "Enter the spelling exactly as learners should see it.", example: "scrolling" },
    Definition: { format: "Enter one reviewed dictionary meaning reusable across lessons.", example: "Moving content up or down a screen." },
    "Spoken syllables": { format: "Enter the number of syllables heard. Spoken syllable divisions use middle dots in their own field.", example: "2" },
    Phonemes: { format: "Enter the reviewed British pronunciation or phoneme hint.", example: "/ˈskrəʊ.lɪŋ/" },
    "Part of speech": { format: "Choose the grammatical role of this word.", example: "verb" },
    Schwa: { format: "Choose whether this pronunciation contains a schwa.", example: "No" },
    "Stress pattern": { format: "Name the stressed spoken syllable.", example: "first syllable" },
    "Legacy morphemes": { format: "Compatibility text; build approved parts in the visual word-parts editor.", example: "scroll + ing" },
    "Morphology notes": { format: "Explain any exceptional spelling change in plain language.", example: "The final consonant doubles before -ing." },
    "Age band": { format: "Choose the dictionary learner age band.", example: "middle_primary" },
    "Frequency band": { format: "Choose the reviewed frequency band.", example: "medium" },
    "Complexity band": { format: "Choose the reviewed teaching complexity band.", example: "medium" },
    "Source category": { format: "Choose the provenance category for this fact.", example: "internal_authored" },
    "Source name": { format: "Name the source used for review.", example: "Teaching Dictionary editorial review" },
    "Source URL": { format: "Enter a full source URL when one applies.", example: "https://example.org/entry" },
    "Source licence": { format: "Name the licence when the source is licensed.", example: "CC BY 4.0" },
    "Source use note": { format: "Explain how the source was used for this entry.", example: "Internally authored and reviewed" },
    Confidence: { format: "Choose the evidence confidence level.", example: "high" },
  };
  const guidance = help[label] ?? { format: `Enter the reviewed ${label.toLocaleLowerCase("en-GB")} in plain language.`, example: "A short reviewed phrase" };
  return (
    <div id={id} className="min-w-0 scroll-mt-6">
      <label
        htmlFor={`${id}-input`}
        className="inline-flex items-center gap-1 text-xs text-[color:var(--mid)]"
      >
        <span className={hideLabel ? "sr-only" : undefined}>{label}</span> <span className="group relative inline-flex" tabIndex={0} aria-label={`How to fill ${label}. Format: ${guidance.format} Example: ${guidance.example}`}>
          <span aria-hidden="true" className="inline-flex size-4 items-center justify-center rounded-full border text-xs">i</span>
          <span role="tooltip" className="pointer-events-none absolute bottom-full left-0 z-20 hidden w-64 rounded bg-white p-2 text-xs text-[color:var(--ink)] shadow group-hover:block group-focus:block"><strong>Format:</strong> {guidance.format}<br /><strong>Example:</strong> {guidance.example}</span>
        </span>
      </label>
      <div className="flex min-h-9 items-start justify-between gap-1">
        {editing ? (
          options ? (
            <select
              autoFocus
              id={`${id}-input`}
              className={input}
              value={value}
              onChange={(event) => onChange(event.target.value)}
            >
              <option value="">Select</option>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              autoFocus
              id={`${id}-input`}
              className={input}
              value={value}
              onChange={(event) => onChange(event.target.value)}
            />
          )
        ) : (
          <span className="break-words py-1 text-sm">
            {(options?.find((option) => option.value === value)?.label ??
              value) || <span className="text-amber-900">Missing</span>}
          </span>
        )}
        <Pencil label={label} onClick={() => setEditing(!editing)} />
      </div>
    </div>
  );
}

export function WordWorkspace(props: {
  routeDefinitions: readonly CurriculumRouteDefinition[];
  wordId: string | null;
  stagingWordPublishing: boolean;
  currentMorphologyId: string | null;
  currentMorphologyLinkedToFamily: boolean;
  currentApprovedPartOfSpeech: string;
  draftId: string | null;
  normalisedWord: string;
  initial: WordDraftPayload;
  dictionaryReviewStatus: string | null;
  dictionaryRowStatus: string;
  lessonLinkReviews: AdminLessonLinkReview[];
  lessonLinkReviewsUnavailable: boolean;
  excludedLessonSkillKeys: string[];
  approvedSenseSet: DictionarySenseSet | null;
  approvedWrittenDivisions: string;
  senseReviewedAt: string | null;
  meaningSaved: boolean;
  pronunciationSaved: boolean;
  initialSenseId?: string;
  lessonReviewSkillKeys: string[];
  meaningImportRequests: { sense_id: string; micro_skill_key: string }[];
  approvedCandidateMorphology: CandidateMorphology | null;
  approvedMorphologyTransformations: unknown[];
  approvedCandidateFamilyLinks: CandidateFamilyLink[];
  approvedCandidateSenseFacts: Record<string, { morphology: CandidateMorphology | null;
    familyLinks: CandidateFamilyLink[] }>;
  senseAnalyses: { id: string; sense_id: string; morphology_parts: unknown[];
    morphology_joins: unknown[]; morphology_transformations: unknown[]; word_sum: string }[];
  reviewedFamilyRelationships?: ReviewedFamilyRelationship[];
  savedIrregularPluralLinks?: SavedIrregularPluralLink[];
  senseFamilyMemberships: { id: string; sense_id: string; sense_morphology_id: string;
    family_key: string; component_part_id: string; relationship_kind: string; base_meaning: string }[];
  senseFamilyOptions: { family_key: string; base_lemma: string; base_kind: string;
    core_meaning?: string | null; core_sense_ids?: string[];
    base_meaning: string; canonical_base_word_id: string | null; canonical_base_sense_id?: string | null }[];
  staleLessonSenseKeys: string[];
  approvedLessonSenseKeys: string[];
  approvedSkillSenseIds: Record<string, string>;
  weakPublicationState: { microSkillKey: string; contentVersionId: string; sourceCurrent: boolean; syllableReviewPending?: boolean }[];
  approvedWord: string | null;
  approvedDefinition: string | null;
  approvedSentence: string | null;
  wordClip: BritishRecording | null;
  sentenceClip: BritishRecording | null;
  dictationRecordingSources: readonly [string, string][];
  deviceWordClip: { src: string; sha256: string } | null;
  deviceSentenceClip: { src: string; sha256: string } | null;
  approvedWeakSources: ReviewedWeakVowelSource[];
  approvedWrittenFacts: ReviewedWeakVowelWrittenFact[];
  weakFamilyPrefill: WeakVowelFamilyPrefill;
  approvedSourceReference: string;
  initialAssignedSkillKeys: string[] | null;
  dictionaryFingerprint: string | null;
  sourceReference: string;
  skills: Skill[];
  skillClusters: { skill_cluster_key: string; display_name: string }[];
  affixMeanings: Record<string, string[]>;
  affixCatalog: Record<"prefix" | "suffix", Record<string, string[]>>;
  partSuggestions: {
    label: string;
    parts: unknown[];
    joins: unknown[];
    transformations: ReviewedTransformation[];
  }[];
  profileOptions: {
    microSkillKey: string;
    meaningBins: { id: string; label: string }[];
    choices: string[];
  }[];
  baseFamilies: Family[];
  baseFamiliesUnavailable?: boolean;
  rootLanguageAssignments: RootLanguageAssignment[];
  grammaticalLinks?: GrammaticalLink[];
  familyReviewContext: { error?: string; family?: ManagedFamily };
  advanced: ReactNode;
  recordingSettings: ReactNode;
  saved?: boolean;
  error?: string;
  overviewReviewed: boolean;
}) {
  const router = useRouter();
  // Private route gates are resolved by the server. Hydration and subsequent
  // editing must use the same serializable authoring inventory.
  const routeForSkill = (key: string) => resolveRouteForSkill(key, props.routeDefinitions);
  const activityVariantsForRoute = (routeId: string, key: string) =>
    resolveActivityVariantsForRoute(routeId, key, props.routeDefinitions);
  const [payload, setPayload] = useState<WordDraftPayload>(() => normaliseWordPronunciations(prefillDictionaryMeanings(prefillWeakVowelDrafts({
    payload: {
      ...props.initial,
      dictationVariants: dictationVariants(props.initial),
      writtenSyllableBreakdown: props.initial.writtenSyllableBreakdown ?? "",
      senseSet: props.initial.senseSet ?? legacySenseSet({ wordId: props.wordId,
        definition: props.initial.definition, partOfSpeech: props.initial.canonicalMorphology.rawPartOfSpeech,
        ipa: props.initial.metadata.phoneme_hint, spokenSyllables: props.initial.metadata.syllables,
        stressPattern: props.initial.metadata.stress_pattern,
        dictationSentence: props.initial.dictationSentence,
        dictationTargetTokenIndex: props.initial.dictationTargetTokenIndex }),
      skillSenseIds: props.initial.skillSenseIds ?? {},
    },
    dictionaryFingerprint: props.dictionaryFingerprint,
    approvedWord: props.approvedWord,
    approvedDefinition: props.approvedDefinition,
    approvedSentence: props.approvedSentence,
    wordClip: props.wordClip ?? props.deviceWordClip,
    sentenceClip: props.sentenceClip ?? props.deviceSentenceClip,
    sources: props.approvedWeakSources,
    writtenFacts: props.approvedWrittenFacts,
    family: props.weakFamilyPrefill,
    sourceReference: props.approvedSourceReference,
  }))));
  const [activeSenseId, setActiveSenseId] = useState(() =>
    payload.senseSet?.senses.find(sense => sense.id === props.initialSenseId)?.id ?? payload.senseSet?.senses[0]?.id ?? "");
  const [meaningChangeKind, setMeaningChangeKind] = useState("");
  const [overviewView, setOverviewView] = useState<OverviewView>(props.pronunciationSaved ? "pronunciation" : props.initialSenseId ? "parts" : props.wordId ? "meaning" : "details");
  const activeSense = props.approvedSenseSet?.senses.find(sense => sense.id === activeSenseId);
  const selectedMeaning = payload.senseSet?.senses.find(sense => sense.id === activeSenseId);
  const automaticRootSkills = rootSkillsForMeaning(props.rootLanguageAssignments, activeSenseId, selectedMeaning?.partOfSpeech === "root");
  const definitionChanged = Boolean(activeSense && selectedMeaning && activeSense.definition !== selectedMeaning.definition);
  const familyMeanings = props.senseFamilyMemberships;
  const activeGrammaticalLinks = props.grammaticalLinks?.filter(link=>!link.sense_id||link.sense_id===activeSenseId)??[];
  const activeSavedRelationships = props.reviewedFamilyRelationships?.filter(link => link.sense_id === activeSenseId) ?? [];
  const dictationRecordingSources = new Map(props.dictationRecordingSources);
  const activeSenseFamilyKeys = new Set((props.approvedCandidateSenseFacts[activeSenseId]?.familyLinks ?? [])
    .map(link => link.family_key));
  const activeSenseFamilies = props.approvedSenseSet && props.approvedSenseSet.senses.length > 1
    ? props.baseFamilies.filter(family => activeSenseFamilyKeys.has(family.name) ||
      selectedMeaning?.partOfSpeech === "root" && family.baseWordId === props.wordId &&
      family.baseSenseId === activeSenseId) : props.baseFamilies;
  const [dirty, setDirty] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  const [checksLoadedMs, setChecksLoadedMs] = useState<number | null>(null);
  const [lastSaveMs, setLastSaveMs] = useState<number | null>(null);
  useEffect(() => { workspace.current?.setAttribute("data-overview-hydrated-ms", String(Math.round(performance.now()))); }, []);
  const editRevision = useRef(0);
  const [editVersion, setEditVersion] = useState(0);
  useEffect(() => { editRevision.current = editVersion; }, [editVersion]);
  const [draftId, setDraftId] = useState(props.draftId);
  const [overviewReviewed, setOverviewReviewed] = useState(props.overviewReviewed);
  const [preflights, setPreflights] = useState<WordPreflightSummary[]>([]);
  const [lessonProgress, setLessonProgress] = useState<WordLessonProgress[]>([]);
  const [progressState, setProgressState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [wordRouteStatuses, setWordRouteStatuses] = useState<WordRouteStatus[]>([]);
  const [assignedSkillKeys, setAssignedSkillKeys] = useState<string[] | null>(props.initialAssignedSkillKeys);
  const [checksRequested, setChecksRequested] = useState(false);
  const [checksState, setChecksState] = useState<"idle" | "loading" | "ready" | "error">(props.wordId ? "idle" : "ready");
  const [checkVersion, setCheckVersion] = useState(0);
  const [openedLessons, setOpenedLessons] = useState<string[]>([]);
  const checksGeneration = useRef(0);
  const initialChecksApplied = useRef(false);
  const [saveMessage, setSaveMessage] = useState(props.pronunciationSaved ? "Pronunciation and syllable divisions approved. Schwa lessons and workbooks use the Dictionary divisions." : props.meaningSaved ? "Meaning approved. You can now review its word parts." : props.saved ? "Saved." : "");
  const [actionError, setActionError] = useState(props.error);
  const [approvalIssues, setApprovalIssues] = useState<string[]>([]);
  const [saveState, saveAction, saving] = useActionState(
    async (_previous: null, form: FormData) => {
      const saveStarted = performance.now();
      const revision = editRevision.current;
      const continueToFamily = form.get("review_section") === "meaning";
      if (!form.has("review_section")) form.set("review_section", "draft");
      setActionError(undefined);
      setApprovalIssues([]);
      setSaveMessage("");
      let result: Awaited<ReturnType<typeof saveWordWorkspace>>;
      try {
        result = await saveWordWorkspace(form);
      } catch {
        setActionError("The page changed while it was open. Reload this page and try saving again.");
        return null;
      }
      setLastSaveMs(Math.round(performance.now() - saveStarted));
      const destination = new URL(result.destination, window.location.origin);
      if (destination.pathname === window.location.pathname) {
        withCatalogueOrigin(Object.fromEntries(new URLSearchParams(window.location.search)), destination.searchParams);
      }
      const error = result.error ?? destination.searchParams.get("publish_error") ?? undefined;
      setActionError(error);
      setApprovalIssues(result.issues ?? []);
      setDraftId(destination.searchParams.get("draft"));
      if (result.error === "TEACHING_OVERVIEW_REVIEW_REQUIRED") {
        // The save created a new draft. Show that draft's required Overview
        // review instead of leaving the editor on the apparently reviewed live word.
        destination.searchParams.set("error", result.error);
        router.replace(`${destination.pathname}${destination.search}#td-overview`);
        return null;
      }
      if (!props.wordId && destination.pathname !== "/admin/teaching-dictionary/new" && !result.error) {
        router.push(result.destination);
        return null;
      }
      if (continueToFamily && !error) {
        destination.searchParams.set("saved", "meaning");
        destination.searchParams.set("sense", String(form.get("selected_sense_id") ?? ""));
        router.replace(`${destination.pathname}${destination.search}#td-canonical-parts`);
        return null;
      }
      if (form.get("review_section") === "pronunciation" && !error) {
        destination.searchParams.set("saved", "pronunciation");
        router.replace(`${destination.pathname}${destination.search}#td-written-syllables`);
        return null;
      }
      window.history.replaceState(null, "", `${destination.pathname}${destination.search}${destination.hash || window.location.hash}`);
      if (props.wordId && checksRequested) {
        checksGeneration.current += 1;
        setChecksState("loading");
        setCheckVersion(version => version + 1);
      }
      if (!result.error) {
        if (String(form.get("review_section") ?? "").startsWith("lesson:")) splitDialog.current?.close();
        if (editRevision.current === revision) {
          setDirty(false);
          setOverviewReviewed(result.overviewApproved);
        }
        setSaveMessage(form.get("review_section") === "pronunciation" ? "Pronunciation and syllable divisions approved. Schwa lessons and workbooks use the Dictionary divisions." : checksRequested ? "Saved. Updating lesson checks…" : "Saved.");
        if (String(form.get("review_section") ?? "").startsWith("lesson:")) router.refresh();
      }
      return null;
    }, null,
  );
  void saveState;
  const morphologyRevision = props.senseAnalyses.map(analysis => analysis.id).sort().join(",");
  useEffect(() => {
    if (!props.wordId || !checksRequested) return;
    const controller = new AbortController();
    const generation = checksGeneration.current;
    fetch(`/api/admin/teaching-dictionary/${props.wordId}/lesson-readiness`, {
      cache: "no-store", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("TEACHING_READINESS_LOAD_FAILED");
      return response.json() as Promise<WordReadinessResponse>;
    }).then(result => {
      if (controller.signal.aborted || generation !== checksGeneration.current) return;
      setChecksLoadedMs(Math.round(performance.now()));
      setPreflights(result.preflights);
      setWordRouteStatuses(result.wordRouteStatuses);

      setAssignedSkillKeys(result.assignedSkillKeys);
      if (!initialChecksApplied.current) {
        // Late native facts fill gaps only; edits and an explicitly selected draft win.
        setPayload(current => prefillWeakVowelDrafts({
          payload: hydrateWorkspaceFacts({ current, initial: props.initial, draftId: props.draftId,
            edited: editRevision.current > 0, skillKeys: result.assignedSkillKeys,
            routeContents: result.routeContents.filter(route => current.skillKeys.includes(route.microSkillKey) ||
              result.assignedSkillKeys.includes(route.microSkillKey)),
            activeSkillKeys: new Set(props.skills.map(skill => skill.micro_skill_key)) }),
          dictionaryFingerprint: props.dictionaryFingerprint,
          approvedWord: props.approvedWord,
          approvedDefinition: props.approvedDefinition,
          approvedSentence: props.approvedSentence,
          wordClip: props.wordClip ?? props.deviceWordClip,
          sentenceClip: props.sentenceClip ?? props.deviceSentenceClip,
          sources: props.approvedWeakSources,
          writtenFacts: props.approvedWrittenFacts,
          family: props.weakFamilyPrefill,
          sourceReference: props.approvedSourceReference,
        }));
        initialChecksApplied.current = true;
      }
      setChecksState("ready");
      setSaveMessage(message => message ? "Saved. Lesson checks updated." : "");
    }).catch(() => {
      if (!controller.signal.aborted && generation === checksGeneration.current) setChecksState("error");
    });
    return () => controller.abort();
  }, [morphologyRevision, props.wordId, props.draftId, props.initial, props.dictionaryFingerprint,
    props.approvedWord, props.approvedDefinition, props.approvedSentence, props.wordClip, props.sentenceClip,
    props.deviceWordClip, props.deviceSentenceClip,
    props.approvedWeakSources, props.approvedWrittenFacts, props.weakFamilyPrefill, props.approvedSourceReference,
    props.skills, checkVersion, checksRequested]);
  useEffect(() => {
    if (!props.wordId || !checksRequested) return;
    const controller = new AbortController();
    const generation = checksGeneration.current;
    fetch(`/api/admin/teaching-dictionary/${props.wordId}/lesson-readiness?progress=1`, {
      cache: "no-store", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) throw new Error("WORD_PROGRESS_UNAVAILABLE");
      return response.json() as Promise<Pick<WordReadinessResponse, "lessonProgress" | "assignedSkillKeys">>;
    }).then(result => {
      if (controller.signal.aborted || generation !== checksGeneration.current) return;
      setLessonProgress(result.lessonProgress ?? []); setProgressState("ready");
    }).catch(() => {
      if (!controller.signal.aborted && generation === checksGeneration.current) setProgressState("error");
    });
    return () => controller.abort();
  }, [props.wordId, props.approvedSenseSet, checksRequested, checkVersion, morphologyRevision]);
  const [joined, setJoined] = useState("");
  const [assignmentCluster, setAssignmentCluster] = useState("");
  const [splitSkill, setSplitSkill] = useState<string | null>(null);
  const splitDialog = useRef<HTMLDialogElement>(null);
  const builder = useRef<HTMLDialogElement>(null);
  const family = useRef<HTMLDialogElement>(null);
  const [familyReview, setFamilyReview] = useState<ReactNode>(null);
  const [familyLoading, setFamilyLoading] = useState(false);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [familyQuery, setFamilyQuery] = useState("");
  const [familyMatches, setFamilyMatches] = useState<FamilySearchResult[]>([]);
  const [familySearchBusy, setFamilySearchBusy] = useState(false);
  const [familySearchError, setFamilySearchError] = useState(false);
  const [familySearchLimited, setFamilySearchLimited] = useState(false);
  const [selectedFamilyLabel, setSelectedFamilyLabel] = useState("");
  const [selectedFamily, setSelectedFamily] = useState<FamilySearchResult | null>(null);
  const familyLoadVersion = useRef(0);
  useEffect(() => {
    const query = familyQuery.trim();
    if (!familyOpen || query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setFamilySearchBusy(true);
      setFamilySearchError(false);
      try {
        const response = await fetch(`/api/admin/teaching-dictionary/family-search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("FAMILY_SEARCH_FAILED");
        const payload = await response.json() as { results: FamilySearchResult[]; limited: boolean };
        if (!controller.signal.aborted) {
          setFamilyMatches(payload.results);
          setFamilySearchLimited(payload.limited);
        }
      } catch {
        if (!controller.signal.aborted) setFamilySearchError(true);
      } finally {
        if (!controller.signal.aborted) setFamilySearchBusy(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [familyOpen, familyQuery]);
  async function showFamilyReview(lexicalFamilyKey?: string, error?: string) {
    if (!props.wordId) return;
    const version = ++familyLoadVersion.current;
    setFamilyLoading(true);
    try {
      const review = await loadWordFamilyReview(props.wordId, error, lexicalFamilyKey);
      if (version === familyLoadVersion.current) setFamilyReview(review);
    } catch {
      if (version === familyLoadVersion.current) setFamilyReview(<p role="alert">Family suggestions could not load. Close this window and reopen the page to try again.</p>);
    } finally {
      if (version === familyLoadVersion.current) setFamilyLoading(false);
    }
  }
  async function openFamily() {
    family.current?.showModal();
    setFamilyOpen(true);
    if (!familyReview && !familyLoading) await showFamilyReview(undefined, props.familyReviewContext.error);
  }
  function useSelectedFamilyInOverview() {
    if (!selectedFamily) return;
    const selected = selectedFamily;
    const kind = selected.baseKind === "bound_root" ? "root" : "base";
    const current = Array.isArray(payload.canonicalMorphology.parts)
      ? payload.canonicalMorphology.parts.filter((part): part is Record<string, unknown> =>
        Boolean(part) && typeof part === "object" && !Array.isArray(part)) : [];
    const exactIndex = current.findIndex((part) =>
      String(part.sourceText ?? part.text ?? "").toLocaleLowerCase("en-GB") === selected.baseLemma);
    const replaceIndex = exactIndex >= 0 ? exactIndex : current.findIndex((part) =>
      ["base", "root", "free_base", "bound_base"].includes(String(part.kind ?? part.type ?? part.partType)));
    const familyPart = { id: replaceIndex >= 0 ? String(current[replaceIndex]?.id ?? crypto.randomUUID()) : crypto.randomUUID(),
      kind, sourceText: selected.baseLemma,
      surfaceText: exactIndex >= 0 ? String(current[exactIndex]?.surfaceText ?? current[exactIndex]?.text ?? "")
        : payload.displayWord.toLocaleLowerCase("en-GB").startsWith(selected.baseLemma) ?
          payload.displayWord.slice(0, selected.baseLemma.length) : "",
      gloss: selected.meaning };
    const parts = replaceIndex >= 0 ? current.map((part, index) => index === replaceIndex ? { ...part, ...familyPart } : part)
      : [familyPart, ...current];
    change({ canonicalMorphology: { ...payload.canonicalMorphology, parts, analysisStatus: "in_review",
      wordSum: generatedWordSum(parts, payload.displayWord) } });
    family.current?.close();
    setFamilyOpen(false);
    builder.current?.showModal();
  }
  const formId = "word-workspace-save";
  function change(update: Partial<WordDraftPayload>) {
    setEditVersion(version => version + 1);
    setPayload((old) => {
      const next = { ...old, ...update };
      const set = next.senseSet;
      if (set?.senses[0]) {
        if (update.senseSet) {
          const first = set.senses[0];
          const previous = old.senseSet?.senses[0];
          next.definition = first.definition;
          if (first.dictationSentence !== previous?.dictationSentence ||
              first.dictationTargetTokenIndex !== previous?.dictationTargetTokenIndex) {
            next.dictationSentence = first.dictationSentence ?? "";
            next.dictationTargetTokenIndex = first.dictationTargetTokenIndex ?? -1;
            const [primary, ...alternates] = dictationVariants(old);
            const sentenceChanged = next.dictationSentence !== primary.sentence;
            next.dictationVariants = [{ ...primary, sentence: next.dictationSentence,
              audioText: sentenceChanged ? next.dictationSentence : primary.audioText,
              targetTokenIndex: next.dictationTargetTokenIndex }, ...alternates];
          }
          next.canonicalMorphology = { ...next.canonicalMorphology,
            rawPartOfSpeech: set.senses[0].partOfSpeech };
          const pronunciation = set.pronunciations.find(row => row.id === set.senses[0].pronunciationId);
          if (pronunciation) next.metadata = { ...next.metadata,
            phoneme_hint: pronunciation.ipa, syllables: String(pronunciation.spokenSyllableCount ?? ""),
            stress_pattern: pronunciation.stressPattern };
        } else if (update.definition !== undefined || update.dictationSentence !== undefined ||
          update.dictationTargetTokenIndex !== undefined || update.canonicalMorphology?.rawPartOfSpeech !== undefined ||
          update.metadata?.phoneme_hint !== undefined || update.metadata?.syllables !== undefined ||
          update.metadata?.stress_pattern !== undefined) {
          const first = set.senses[0];
          next.senseSet = { ...set, senses: [{ ...first,
            definition: update.definition ?? first.definition,
            dictationSentence: update.dictationSentence ?? first.dictationSentence,
            dictationTargetTokenIndex: update.dictationTargetTokenIndex ?? first.dictationTargetTokenIndex,
            partOfSpeech: update.canonicalMorphology?.rawPartOfSpeech ?? first.partOfSpeech }, ...set.senses.slice(1)],
            pronunciations: set.pronunciations.map(row => row.id === first.pronunciationId ? {
              ...row, ipa: update.metadata?.phoneme_hint ?? row.ipa,
              spokenSyllableCount: update.metadata?.syllables !== undefined
                ? (/^[1-9][0-9]*$/.test(update.metadata.syllables) ? Number(update.metadata.syllables) : null)
                : row.spokenSyllableCount,
              stressPattern: update.metadata?.stress_pattern ?? row.stressPattern,
            } : row) };
        }
      }
      return prefillDictionaryMeanings(withDerivedMorphologyMetadata(prefillWeakVowelDrafts({
      payload: next,
      dictionaryFingerprint: props.dictionaryFingerprint,
      approvedWord: props.approvedWord,
      approvedDefinition: props.approvedDefinition,
      approvedSentence: props.approvedSentence,
      wordClip: props.wordClip ?? props.deviceWordClip,
      sentenceClip: props.sentenceClip ?? props.deviceSentenceClip,
      sources: props.approvedWeakSources,
      writtenFacts: props.approvedWrittenFacts,
      family: props.weakFamilyPrefill,
      sourceReference: props.approvedSourceReference,
    })));
    });
    setDirty(true);
  }
  function addMeaning() {
    const set = payload.senseSet;
    if (!set) return;
    const id = crypto.randomUUID();
    change({ senseSet: { ...set, senses: [...set.senses, { id, definition: "", partOfSpeech: "",
      pronunciationId: selectedMeaning?.pronunciationId ?? set.pronunciations[0]?.id ?? null }] } });
    setActiveSenseId(id);
    setOverviewView("meaning");
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#td-definition input")?.focus());
  }
  function metadata(
    key: keyof WordDraftPayload["metadata"],
    value: string | boolean | null,
  ) {
    change({ metadata: { ...payload.metadata, [key]: value } });
  }
  function routeContent(key: string): RouteContentDraft | undefined {
    return routeContentsForSelectedSkills(meaningPayload(key), props.routeDefinitions).find(
      (route) => route.microSkillKey === key,
    );
  }
  function approvedPartsFor(senseId: string): WordDraftPayload["canonicalMorphology"] {
    const analysis = props.senseAnalyses.find(row => row.sense_id === senseId);
    if (analysis) return {
      ...payload.canonicalMorphology,
      parts: inheritFamilyPartMeanings(analysis.morphology_parts, familyMeanings.filter(link =>
        link.sense_id === senseId && link.sense_morphology_id === analysis.id)),
      joins: analysis.morphology_joins,
      transformations: analysis.morphology_transformations as WordDraftPayload["canonicalMorphology"]["transformations"],
      wordSum: analysis.word_sum,
      analysisStatus: "approved",
      reviewNotes: "Approved word parts for this meaning",
    };
    if (!props.wordId) return payload.canonicalMorphology;
    if (payload.senseSet?.senses.length === 1 && props.approvedCandidateMorphology?.analysisStatus === "approved") {
      const legacy = props.approvedCandidateMorphology;
      return { ...payload.canonicalMorphology, parts: Array.isArray(legacy.parts) ? legacy.parts : [],
        joins: Array.isArray(legacy.joins) ? legacy.joins : [], wordSum: legacy.wordSum ?? "",
        transformations: props.approvedMorphologyTransformations as WordDraftPayload["canonicalMorphology"]["transformations"],
        analysisStatus: "approved" };
    }
    return { ...payload.canonicalMorphology, parts: [], joins: [], transformations: [],
      wordSum: "", analysisStatus: "in_review" };
  }
  const selectedParts = approvedPartsFor(activeSenseId);
  function meaningPayload(key: string): WordDraftPayload {
    const senseId = payload.skillSenseIds?.[key] || activeSenseId;
    if (!senseId) return payload;
    return {
      ...payload,
      skillSenseIds: { ...payload.skillSenseIds, [key]: senseId },
      canonicalMorphology: approvedPartsFor(senseId),
    };
  }
  function updateRoute(key: string, values: Record<string, unknown>) {
    const current = routeContent(key);
    if (!current) return;
    const suffix = Array.isArray(values.teachingSplitParts)
      ? values.teachingSplitParts.find((part) => part && typeof part === "object" && (part as { kind?: string }).kind === "suffix") as { surfaceText?: string } | undefined
      : undefined;
    const ionSum = key === "D4_MOR_SUFFIXES_TION" && suffix?.surfaceText === "ion"
      ? `${(values.teachingSplitParts as { sourceText?: string; surfaceText?: string }[])
          .map((part) => part.sourceText || part.surfaceText || "").join(" + ")} → ${payload.displayWord}`
      : null;
    change({
      routeContents: [
        ...payload.routeContents.filter((route) => route.microSkillKey !== key),
        { ...current, ...(ionSum ? { wordSum: ionSum } : {}), content: { ...current.content, ...values,
          ...(current.routeId === "dynamic_affix_word_lab" && suffix?.surfaceText
            ? { suffixVariant: suffix.surfaceText } : {}) } },
      ],
    });
  }
  function replaceRouteContent(key: string, content: Record<string, unknown>) {
    const current = routeContent(key);
    if (!current) return;
    change({ routeContents: [...payload.routeContents.filter((route) => route.microSkillKey !== key),
      { ...current, content }] });
  }
  useEffect(() => {
    function reveal() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      if (!props.wordId && ["td-canonical-parts", "td-canonical-word-sum"].includes(id))
        builder.current?.showModal();
      const splitMatch =
        /^td-route-(.+)-(teachingSplitParts|teachingSplitJoins|trueMorphologyParts|trueMorphologyJoins)$/.exec(
          id,
        );
      if (splitMatch) {
        setSplitSkill(splitMatch[1]);
        if (!splitDialog.current?.open) splitDialog.current?.showModal();
      }
      const target = document.getElementById(id);
      const panel = target?.closest<HTMLElement>("[data-overview-view]")?.dataset.overviewView as OverviewView | undefined;
      const lessonLink = panel === "lessons" || id === "td-skills" || id.startsWith("td-route-");
      if (lessonLink && props.wordId) {
        setOverviewView("lessons");
        setProgressState(previous => previous === "idle" ? "loading" : previous);
        setChecksRequested(true);
        setChecksState(previous => previous === "idle" ? "loading" : previous);
      } else if (panel) setOverviewView(panel);
      if (target instanceof HTMLDetailsElement) target.open = true;
      let parent = target?.parentElement;
      while (parent) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        parent = parent.parentElement;
      }
      requestAnimationFrame(() => {
        target?.scrollIntoView({ block: "center" });
        if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement ||
          target instanceof HTMLTextAreaElement) target.focus({ preventScroll: true });
      });
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [props.wordId]);
  const selectedRoutes = payload.skillKeys.flatMap((key) => {
    const route = routeForSkill(key);
    return route?.newAssignmentCapable && !["weak_vowel_word_lab", "latin_root_word_lab"].includes(route.routeId) ? [{ key, route }] : [];
  });
  const weakRows = payload.skillKeys.flatMap(key => {
    const route = routeForSkill(key);
    return route?.routeId === "weak_vowel_word_lab" ? [{ key, content: routeContent(key)! }] : [];
  });
  const name = (key: string) =>
    props.skills.find((skill) => skill.micro_skill_key === key)?.display_name ??
    key;
  const checks = selectedRoutes.map(({ key, route }) => {
    const content = routeContent(key)!;
    const preflight = preflights.find(
      (row) => row.routeId === route.routeId && row.microSkillKey === key,
    );
    const requirements = [
      ...routeRequirements(content, meaningPayload(key), undefined, props.routeDefinitions),
      ...publicationBlockers(
        meaningPayload(key),
        props.normalisedWord || payload.displayWord.toLowerCase(),
      ).map((label) => ({
        label,
        status: "missing" as const,
        editTarget: publicationBlockerTarget(label),
      })),
    ];
    const word = preflight?.word;
    const usesSelectedMeaning = !activeSenseId || activeSenseId === payload.skillSenseIds?.[key];
    return {
      key,
      route,
      content,
      preflight,
      requirements,
      word,
      ready:
        usesSelectedMeaning && !dirty && checksState === "ready" &&
        Boolean(
          preflight?.compilerReady &&
          reviewedWordCanLaunch(
            word,
            draftId,
            preflight.compilerWitnesses,
          ),
        ),
    };
  });
  const columns = [
    ...new Set(
      checks.flatMap((row) =>
        activityVariantsForRoute(row.route.routeId, row.key)
          .filter((item) => item.enabled)
          .map((item) => item.kind),
      ),
    ),
  ];
  const assignableSkills = props.skills.filter(skill => !payload.skillKeys.includes(skill.micro_skill_key));
  const clusterLabels = new Map(props.skillClusters.map(cluster => [cluster.skill_cluster_key, cluster.display_name]));
  const clusters = [...new Set(assignableSkills.map(skill => skill.skill_cluster_key || "other"))].map(key => ({
    key,
    label: clusterLabels.get(key) ?? (key === "other" ? "Other micro-skills"
      : key.replace(/^D\d+_/u, "").replaceAll("_", " ").toLowerCase()),
  })).sort((left, right) => left.label.localeCompare(right.label));
  const skillsInCluster = assignableSkills.filter(skill => (skill.skill_cluster_key || "other") === assignmentCluster)
    .map(skill => ({ key: skill.micro_skill_key, label: skill.display_name }));
  const selectedAssignment = skillsInCluster.find(skill => skill.key === joined);
  const overview = [
    {
      key: "dictionary",
      label: "Dictionary word",
      value:
        props.normalisedWord || payload.displayWord.toLocaleLowerCase("en-GB"),
      change: (v: string) => change({ displayWord: v }),
      readOnly: Boolean(props.wordId),
    },
    {
      key: "display",
      label: "Display word",
      value: payload.displayWord,
      change: (v: string) => change({ displayWord: v }),
    },
    {
      key: "has-schwa",
      label: "Schwa",
      value:
        payload.metadata.has_schwa === null
          ? ""
          : String(payload.metadata.has_schwa),
      change: (v: string) =>
        metadata("has_schwa", v === "" ? null : v === "true"),
      options: [
        { value: "true", label: "Yes" },
        { value: "false", label: "No" },
      ],
    },
  ];
  function openOverviewView(view: OverviewView) {
    setOverviewView(view);
    if (view === "lessons" || window.location.hash === "#td-skills")
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${view === "lessons" ? "#td-skills" : ""}`);
    if (view === "lessons" && props.wordId && !checksRequested) setProgressState("loading");
    if (view === "lessons" && props.wordId && !checksRequested) {
      setChecksRequested(true);
      setChecksState("loading");
    }
  }
  function saveButton(review: string, label = "Save and approve") {
    if (review !== "draft" && checksState === "idle") return <button type="button" className={button}
      onClick={() => { setChecksRequested(true); setChecksState("loading"); }}>Check readiness before approval</button>;
    return (
      <ActionSubmitButton
        pending={saving}
        disabled={review !== "draft" && checksState !== "ready"}
        form={formId}
        name="review_section"
        value={review}
        pendingLabel="Saving…"
        className={button}
      >
        {label}
      </ActionSubmitButton>
    );
  }
  function sharedField(label: string, value: string, target: string) {
    return (
      <div className="min-w-0 rounded-md bg-[var(--paper)] p-2">
        <p className="text-xs text-[color:var(--mid)]">{label}</p>
        <div className="flex items-start justify-between">
          <span className="break-words text-sm">{value || "Missing"}</span>
          <a
            className="px-2 text-[color:var(--scarlett)]"
            href={`#${target}`}
            aria-label={`Edit ${label}`}
          >
            ✎
          </a>
        </div>
      </div>
    );
  }
  function fields(key: string, kind: string): Field[] {
    const route = routeForSkill(key);
    const profile = props.profileOptions.find(
      (profile) => profile.microSkillKey === key,
    );
    const meaning = {
      key: "meaningBinKey",
      label: "Meaning group",
      options: profile?.meaningBins.map((bin) => ({
        value: bin.id,
        label: bin.label,
      })),
    };
    if (kind === "meaning_sort") return key === "D4_MOR_PREFIXES_IN_IM_IL_IR" ? [] : profile ? [meaning] : [];
    if (kind === "discovery" || kind === "meaning_match")
      return [
        { key: "baseMeaning", label: "Base meaning" },
        ...(profile &&
        !activityVariantsForRoute(route?.routeId ?? "", key).some(
          (v) => v.kind === "meaning_sort" && v.enabled,
        )
          ? [meaning]
          : []),
        ...(route?.routeId === "dynamic_affix_word_lab"
          ? [
              { key: "semanticBaseText", label: "Semantic base / root" },
              {
                key: "semanticBaseKind",
                label: "Base or root",
                options: [
                  { value: "base", label: "Whole base" },
                  { value: "root", label: "Bound root" },
                ],
              },
            ]
          : []),
      ];
    if (kind === "cleaver")
      return route?.routeId === "dynamic_prefix_word_lab"
        ? [{ key: "baseWord", label: "Base word" }]
        : [];
    if (kind === "word_build")
      return route?.routeId === "dynamic_prefix_word_lab"
        ? [
            {
              key: "prefixVariant",
              label: "Prefix",
              options: profile?.choices.map((value) => ({
                value,
                label: `${value}-`,
              })),
            },
          ]
        : route?.routeId === "dynamic_affix_word_lab"
          ? [
              {
                key: "suffixVariant",
                label: "Suffix",
                options: [...new Set([...(profile?.choices ?? []), ...(key === "D4_MOR_SUFFIXES_TION" ? ["ion"] : [])])].map((value) => ({
                  value,
                  label: `-${value}`,
                })),
              },
            ]
          : route?.routeId === "ing_endings_word_lab"
            ? [
                { key: "base", label: "Unchanged base" },
                ...(key.endsWith("DOUBLE_FINAL_CONSONANT")
                  ? [
                      {
                        key: "doublingPattern",
                        label: "Doubling pattern",
                        options: [
                          { value: "short_cvc", label: "Short CVC" },
                          {
                            value: "stressed_final_syllable",
                            label: "Stressed final syllable",
                          },
                        ],
                      },
                    ]
                  : []),
              ]
            : [];
    if (kind === "family_reveal")
      return [
        { key: "familyKey", label: "Family" },
        { key: "baseWord", label: "Base word" },
        { key: "baseMeaning", label: "Base meaning" },
      ];
    if (kind === "compound_jigsaw")
      return [
        { key: "componentToWholeRelationship", label: "Combined meaning" },
      ];
    return [];
  }
  const morphologyFormatAudit = auditCanonicalMorphology({
    parts: payload.canonicalMorphology.parts, joins: payload.canonicalMorphology.joins,
    displayWord: payload.displayWord, linkedToFamily: props.currentMorphologyLinkedToFamily,
  });
  const morphologyReviewItems = payload.canonicalMorphology.parts.length > 0
    ? morphologyReviewGuidance(payload.canonicalMorphology, payload.displayWord,
      props.affixMeanings, props.currentMorphologyLinkedToFamily)
    : [];
  const liveApprovalIssues = actionError === "TEACHING_SENSE_SET_INVALID" && payload.senseSet
    ? senseSetErrors(payload.senseSet) : approvalIssues;
  const showApprovalError = actionError && (actionError !== "TEACHING_SENSE_SET_INVALID" || liveApprovalIssues.length > 0);
  const displayedLessonLinks = adminLessonLinkStatuses({ reviews: props.lessonLinkReviews,
    approvedSkillKeys: assignedSkillKeys ?? [], excludedSkillKeys: props.excludedLessonSkillKeys });
  const unapprovedLessonLinks = displayedLessonLinks.filter(link => link.tone !== "approved");
  const activeFamilyApproved = Boolean(props.reviewedFamilyRelationships?.some(link => link.sense_id === activeSenseId && link.is_current_family)) ||
    Boolean(activeSense?.partOfSpeech === "root" && props.senseFamilyOptions.some(family => family.base_kind === "bound_root"
      && family.canonical_base_word_id === props.wordId && family.canonical_base_sense_id === activeSenseId));
  return (
    <div className="td-word-workspace grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" ref={workspace} data-checks-ready-ms={checksLoadedMs} data-last-save-ms={lastSaveMs}>
      <form id={formId} action={saveAction}>
        <input type="hidden" name="selected_sense_id" value={activeSenseId} />
        <input type="hidden" name="meaning_change_kind" value={meaningChangeKind || "meaning"} />
        <input type="hidden" name="expected_sense_reviewed_at" value={props.senseReviewedAt ?? ""} />
        <input type="hidden" name="word_id" value={props.wordId ?? ""} />
        <input
          type="hidden"
          name="normalised_word"
          value={
            props.normalisedWord ||
            payload.displayWord.toLocaleLowerCase("en-GB")
          }
        />
        <input
          type="hidden"
          name="source_reference"
          value={props.sourceReference}
        />
        <input
          type="hidden"
          name="payload_json"
          value={JSON.stringify(payload)}
        />
      </form>
      {saveMessage && <p role="status" className="text-sm text-emerald-800">{saveMessage}{dirty ? " Unsaved edits need approval." : ""}</p>}
      {showApprovalError && <div role="alert" className="rounded bg-amber-50 p-3 text-sm text-amber-950">
        <p>{workspaceErrorMessage(actionError!)}</p>
        {liveApprovalIssues.length > 0 && <ul className="mt-1 list-disc pl-5">
          {liveApprovalIssues.map(issue => <li key={issue}>{issue}</li>)}
        </ul>}
      </div>}
      <section id="td-overview" className={section} aria-labelledby="td-overview-title">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 sm:px-5">
          <h2 id="td-overview-title" className="text-lg font-semibold">Overview</h2>
          <span className="text-sm text-[color:var(--mid)]">{dirty ? "Unsaved changes" : "Saved approval statuses"}</span>
        </header>
        <div role="group" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[var(--border)] px-4 py-2 sm:px-5" aria-label="Saved approval statuses">
          <ApprovalStatus scope="Dictionary" status={dictionaryApprovalStatus(props.dictionaryReviewStatus, props.dictionaryRowStatus)} />
          <ApprovalStatus scope="Family" status={{ label: activeFamilyApproved ? "Approved" : "No current link", tone: activeFamilyApproved ? "approved" : "neutral" }} />
          <button type="button" className="text-xs underline" onClick={() => openOverviewView("lessons")}>Lesson links: {lessonLinkSummary(displayedLessonLinks, props.lessonLinkReviewsUnavailable)}</button>
        </div>
        <div className="grid items-start gap-5 p-4 md:grid-cols-[minmax(12rem,1fr)_minmax(0,3fr)] sm:p-5">
          {payload.senseSet && <aside aria-label="Word meanings" className="grid gap-2 rounded-xl border border-[var(--border)] border-t-2 border-t-[var(--scarlett)] p-3 md:sticky md:top-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Meanings</h3>
              <button type="button" className={button} onClick={addMeaning}>Add meaning</button>
            </div>
            {payload.senseSet.senses.map(sense => {
              const approved = props.approvedSenseSet?.senses.find(row => row.id === sense.id);
              const familyLinked = Boolean(props.approvedCandidateSenseFacts[sense.id]?.familyLinks.length) ||
                (sense.partOfSpeech === "root" && props.senseFamilyOptions.some(family => family.base_kind === "bound_root"
                  && family.canonical_base_word_id === props.wordId && family.canonical_base_sense_id === sense.id));
              return <button key={sense.id} type="button" aria-pressed={sense.id === activeSenseId}
                onClick={() => { setActiveSenseId(sense.id); setMeaningChangeKind(""); }}
                className="break-words rounded-lg border border-[var(--border)] p-2 text-left text-sm aria-pressed:border-[var(--scarlett)] aria-pressed:bg-[var(--mist)]">
                <span className="block font-medium">{sense.definition || "New meaning"}</span>
                <span className="block text-xs text-[color:var(--mid)]">
                  {[sense.partOfSpeech, approved ? (props.savedIrregularPluralLinks?.some(link => link.sense_id === sense.id) ? "Meaning: Approved · Irregular plural link saved" : familyLinked ? "Meaning: Approved · Family linked" : props.reviewedFamilyRelationships?.some(link => link.sense_id === sense.id) ? "Meaning: Approved · Relationship saved" : "Meaning: Approved · No family linked") : "Meaning: Needs approval"].filter(Boolean).join(" · ")}
                </span>
              </button>;
            })}
          </aside>}
          <div className="min-w-0 rounded-xl border border-[var(--border)] p-3 sm:p-4">
            <nav aria-label="Overview views" className="mb-4 flex flex-wrap gap-1 border-b border-[var(--border)] pb-3">
              {overviewViews.map(([view, label]) => (
                <button key={view} type="button" aria-pressed={overviewView === view}
                  onClick={() => openOverviewView(view)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-[var(--paper)] aria-pressed:bg-[var(--mist)] aria-pressed:text-[var(--scarlett)]">
                  {label}
                </button>
              ))}
            </nav>
            {(["meaning", "pronunciation"] as const).map(panel => (
              <div key={panel} id={panel === "meaning" ? "td-meaning-view" : "td-pronunciation-view"} data-overview-view={panel} hidden={overviewView !== panel}>
                {overviewView === panel && payload.senseSet && <SenseEditor panel={panel} value={payload.senseSet} word={payload.displayWord}
                  approvedWord={props.approvedWord} approvedSenseSet={props.approvedSenseSet} wordRecordingSrc={props.wordClip?.src}
                  recordingSources={dictationRecordingSources} onChange={senseSet => change({ senseSet })}
                  selectedSenseId={activeSenseId} onSelectSense={setActiveSenseId} />}
                {panel === "pronunciation" && selectedMeaning?.partOfSpeech !== "root" && <label id="td-written-syllables" className="mt-4 block text-sm">
                  <span className="inline-flex items-center gap-1 font-medium">Dictionary spoken syllable divisions
                    <FormatHint label="Dictionary spoken syllable divisions" format="Split the word as it is spoken in the approved British pronunciation. Use the normal spelling with middle dots between syllables; the letters must rejoin to the word. Do not split by word parts. These divisions supply Schwa activity cuts. Separator hyphens are standardised on approval." example="wri·ter" />
                  </span>
                  <input className={`${input} mt-1`} value={payload.writtenSyllableBreakdown ?? ""}
                    onChange={event => change({ writtenSyllableBreakdown: event.target.value })} />
                  <span className="mt-1 block text-xs font-medium">{props.approvedWrittenDivisions && normaliseWrittenSyllableBreakdown(payload.writtenSyllableBreakdown ?? "", payload.displayWord) === normaliseWrittenSyllableBreakdown(props.approvedWrittenDivisions, payload.displayWord) ? "✓ Approved Dictionary divisions" : "Needs approval"}</span>
                  <span className="mt-1 block text-xs text-[color:var(--mid)]">Approved divisions are reused by Schwa lessons and review workbooks. Reviewed activity alternatives stay separate.</span>
                </label>}
              </div>
            ))}
          {(["parts", "family"] as const).map(panel => (
            <div key={panel} id={panel === "family" ? "td-family-review" : "td-parts-review"} data-overview-view={panel} hidden={overviewView !== panel} className="space-y-4">
              {panel === "family" && props.familyReviewContext.family && <section className="rounded border border-[var(--border)] bg-[var(--paper)] p-3 text-sm"
                aria-label="Resolve family review" data-family-review-context={props.familyReviewContext.family.family_key}>
                <h3 className="font-semibold">{props.familyReviewContext.family.canonical_base_sense_id ? "Confirmed family meaning" : "Review family meaning"}: {props.familyReviewContext.family.base_lemma} · {props.familyReviewContext.family.base_part_of_speech}{props.familyReviewContext.family.base_kind === "bound_root" ? " · bound root" : ""}</h3>
                <p className="mt-1">{props.familyReviewContext.family.core_meaning ?? props.familyReviewContext.family.base_meaning}</p>
                <p className="mt-1 text-xs">{props.familyReviewContext.family.canonical_base_sense_id
                  ? "This family has a confirmed Dictionary meaning. Existing word and membership approvals stay in place."
                  : "Choose which Dictionary meaning defines this older family. Existing word and membership approvals stay in place; a missing family meaning reference does not undo them."} Opening this page saves nothing.</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs"><a className="underline" href="#td-meaning-view">Review meanings →</a>
                  <a className="underline" href="#td-parts-review">Review word parts →</a>
                  <a className="underline" href={familyManagementHref({ family: props.familyReviewContext.family.family_key })}>Back to this family →</a></div>
              </section>}
              {props.wordId && !activeSense && activeSenseId && <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm">Approve this meaning before reviewing its word parts or family.</p>
                <ActionSubmitButton form={formId} name="review_section" value="meaning" pending={saving}
                  pendingLabel="Approving meaning…" className={button}>Approve meaning</ActionSubmitButton>
              </div>}
              {props.wordId && activeSense && props.approvedSenseSet && <SenseMorphologyReview
                panel={panel} openNext={() => setOverviewView("family")}
                wordId={props.wordId} displayWord={props.approvedWord ?? payload.displayWord}
                selectedSenseId={activeSenseId} senses={props.approvedSenseSet.senses}
                reviewedFamilyRelationships={props.reviewedFamilyRelationships}
                savedIrregularPluralLinks={props.savedIrregularPluralLinks}
                analyses={props.senseAnalyses} links={props.senseFamilyMemberships}
                focusFamilyKey={props.familyReviewContext.family?.family_key}
                families={props.familyReviewContext.family ? [...props.senseFamilyOptions, props.familyReviewContext.family] : props.senseFamilyOptions}
                shared={{ parts: props.approvedCandidateMorphology?.parts as unknown[] ?? [],
                  joins: props.approvedCandidateMorphology?.joins as unknown[] ?? [],
                  transformations: props.approvedMorphologyTransformations }}
                suggestions={payload.senseSet?.senses.length === 1 ? props.partSuggestions : []}
                affixCatalog={props.affixCatalog} />}
              {!props.wordId && panel === "parts" && <button type="button" className={button}
                onClick={() => builder.current?.showModal()}>Enter word parts</button>}
            </div>
          ))}
          <div data-overview-view="family" hidden={overviewView !== "family"}>
          {props.baseFamiliesUnavailable ? <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
            Family details could not be loaded. Your existing links are kept. Family editing is paused until this check succeeds.
            {" "}<button type="button" className="font-semibold underline" onClick={() => router.refresh()}>Retry family details</button>
          </p> : <>
          {!!activeGrammaticalLinks.length && <details className="mt-4 rounded-lg border border-[var(--border)] p-3">
            <summary className="cursor-pointer font-semibold">Grammatical relationships</summary>
            <p className="mt-2 text-sm text-[color:var(--mid)]">Historical grammatical classifications are preserved here. The current reviewed relationship and each lesson’s requirements determine lesson use.</p>
            <ul className="mt-2 space-y-2 text-sm">{activeGrammaticalLinks.map(link => <li key={`${link.family_key}:${link.canonical_word_id}:${link.sense_id??"history"}:${link.relation_kind}`}>
              {link.canonical_base_word_id ? <Link className="underline" href={`/admin/teaching-dictionary/${link.canonical_base_word_id}`}>{link.base_lemma}</Link> : link.base_lemma}
              {" → "}<Link className="underline" href={`/admin/teaching-dictionary/${link.canonical_word_id}`}>{link.display_word}</Link>
              {" · "}{link.relation_kind === "reviewed_present_form" ? link.current ? "Reviewed present form · Learn the changed spelling · Lesson requirements checked separately" : "Earlier present-form decision needs re-review" : link.relation_kind === "reviewed_past_form" ? link.current ? "Reviewed irregular past · Learn the changed spelling · Lesson requirements checked separately" : "Earlier past-form decision needs re-review" : link.relation_kind === "contraction" ? "Contraction" : "Grammatical form"}
              {link.review_family_key && <Link className="ml-2 underline" href={`/admin/teaching-dictionary/families/history-review?family=${link.review_family_key}`}>Review older workbook links →</Link>}
            </li>)}</ul>
          </details>}

          <details id="td-base-family" className="mt-4 border-t border-[var(--border)] pt-3">
            <summary className="cursor-pointer font-semibold">{activeSenseFamilies.length ? "Family members" : activeSavedRelationships.length ? "Saved relationship details" : "More family options"}</summary>
            <div className="mt-2">
            {activeSenseFamilies.length ? (
              activeSenseFamilies.map((item) => (
                <div
                  key={item.name}
                  className="mt-2 flex flex-wrap items-center gap-2 text-sm"
                >
                  <strong>Family: {item.displayName ?? item.name}</strong>
                  {!item.displayName && item.meaning ? <span className="text-[color:var(--mid)]">{item.meaning}</span> : null}
                  {item.rootOrigin && item.revision && item.baseWordId === props.wordId && item.baseSenseId === activeSenseId
                    ? <RootLanguageReview wordId={props.wordId!} familyKey={item.name} revision={item.revision} origin={item.rootOrigin} />
                    : item.rootOrigin ? <span className="text-[color:var(--mid)]">Historical language: {item.rootOrigin}</span> : null}
                  {item.rootExamples?.length ? <span className="basis-full text-[color:var(--mid)]">Examples: {item.rootExamples.join(", ")}</span> : null}
                  {item.pronunciation ? <span className="text-[color:var(--mid)]">{item.pronunciation}</span> : null}
                  {item.words.map((word) => (
                    <span key={word.id} className="inline-flex items-center rounded-full bg-[var(--paper)] pl-3 pr-1 py-1">
                      <Link href={`/admin/teaching-dictionary/${word.id}`} className="hover:underline">{word.word}</Link>
                      <FamilyRemoveButton wordId={word.id} word={word.word} familyKey={item.name}
                        familyName={item.displayName ?? item.name} isBase={item.baseWordId === word.id} />
                    </span>
                  ))}
                  {!!item.history?.length && <details className="basis-full">
                    <summary className="w-fit cursor-pointer font-medium">History</summary>
                    <ul className="mt-2 space-y-2 border-l border-[var(--border)] pl-3">
                      {item.history.map(entry => <li key={entry.familyKey}>
                        <p className="font-medium">{entry.label}</p>
                        <p>{entry.meaning}</p>
                        <details className="text-xs text-[color:var(--mid)]">
                          <summary className="w-fit cursor-pointer">Record details</summary>
                          <p><code>{entry.familyKey}</code> · Revision {entry.revision}</p>
                        </details>
                      </li>)}
                    </ul>
                  </details>}
                </div>
              ))
            ) : (
              <p className="mt-2 text-sm text-[color:var(--mid)]">
                {activeSavedRelationships.length
                  ? "This meaning has a saved relationship. Its spelling explanation and lesson requirements are shown above."
                  : "No reviewed relationship is linked to this meaning."}
              </p>
            )}
            {props.familyReviewContext.error && <p role="alert" className="mt-2 rounded bg-rose-50 p-2 text-sm text-rose-900">
              Family review needs attention: {props.familyReviewContext.error.replaceAll("_", " ")}.
              Open the family editor to check the details.
            </p>}
            {!props.wordId && <button type="button" className={button} onClick={() => void openFamily()}>
              Review family suggestions
            </button>}
            </div>
          </details>
          </>}
          {props.wordId && activeSenseId && <FamilyLessonTasks key={activeSenseId}
            wordId={props.wordId} senseId={activeSenseId} name={name} />}
          </div>
          <div data-overview-view="details" hidden={overviewView !== "details"} className="space-y-4">
            <h3 className="text-base font-semibold">Word details</h3>
          {props.wordId && props.approvedSenseSet?.senses.length ? <details className="my-3">
            <summary className="cursor-pointer text-sm font-medium">Import or export meanings</summary>
            <MultiSenseCsvPanel wordId={props.wordId} requests={props.meaningImportRequests}
              senses={props.approvedSenseSet.senses} />
          </details> : null}
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["ageBand", "Age band"],
                ["frequencyBand", "Frequency band"],
                ["complexityBand", "Complexity band"],
              ] as const
            ).map(([key, label]) => (
              <Editable
                key={key}
                id={`td-${key.replace("Band", "-band")}`}
                label={label}
                value={payload[key]}
                options={[
                  ...(!(DICTIONARY_BANDS[key] as readonly string[]).includes(payload[key]) && payload[key]
                    ? [{ value: payload[key], label: `${payload[key]} · needs review` }] : []),
                  ...DICTIONARY_BANDS[key].map((band) => ({ value: band,
                    label: band.replaceAll("_", " ") })),
                ]}
                onChange={(value) => change({ [key]: value })}
              />
            ))}
            <Editable
              id="td-morphemes"
              label="Legacy morphemes"
              value={payload.metadata.morphemes}
              onChange={(value) => metadata("morphemes", value)}
            />
            <Editable
              id="td-morphology_notes"
              label="Morphology notes"
              value={payload.metadata.morphology_notes}
              onChange={(value) => metadata("morphology_notes", value)}
            />
          </div>
          <details className="rounded-lg border border-[var(--border)] p-3">
            <summary className="cursor-pointer font-semibold">Sources and review history</summary>
            <div className="mt-3 space-y-3">
          <div id="td-source" className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["sourceCategory", "Source category"],
                ["sourceName", "Source name"],
                ["sourceUrl", "Source URL"],
                ["sourceLicence", "Source licence"],
                ["sourceUseNote", "Source use note"],
                ["confidence", "Confidence"],
              ] as const
            ).map(([key, label]) => (
              <Editable
                key={key}
                id={`td-source-${key}`}
                label={label}
                value={payload.provenance[key]}
                options={
                  key === "sourceCategory"
                    ? [
                        "internal_authored",
                        "internal_reviewed_seed",
                        "public_domain",
                        "open_licensed",
                        "licensed_vendor",
                        "reference_only",
                        "ai_assisted_draft",
                      ].map((value) => ({
                        value,
                        label: value.replaceAll("_", " "),
                      }))
                    : key === "confidence"
                      ? ["low", "medium", "high"].map((value) => ({
                          value,
                          label: value,
                        }))
                      : undefined
                }
                onChange={(value) =>
                  change({
                    provenance: { ...payload.provenance, [key]: value },
                  })
                }
              />
            ))}
          </div>
          {props.advanced}
            </div>
          </details>
          {overviewView === "details" && props.recordingSettings}
          <div className="grid gap-3 sm:grid-cols-2">
            {overview.map(field => field.readOnly ? (
              <div key={field.key} className="rounded-lg bg-[var(--paper)] p-3 text-sm">
                <p className="text-xs text-[color:var(--mid)]">{field.label}</p>
                <p>{field.value}</p>
              </div>
            ) : <div key={field.key} className="flex min-w-0 items-end gap-2">
              <div className="min-w-0 flex-1"><Editable id={`td-${field.key}`} label={field.label}
                value={field.value} onChange={field.change} options={field.options} /></div>
              {overviewView === "details" && field.key === "display" && props.wordClip && payload.displayWord === props.approvedWord &&
                <InlineBritishRecording clip={props.wordClip} label="word" />}
            </div>)}
          </div>
          {props.wordId && props.currentMorphologyId &&
            payload.canonicalMorphology.rawPartOfSpeech.toLowerCase() !== props.currentApprovedPartOfSpeech.toLowerCase() &&
            partOfSpeechOptions("").some(option => option.value === payload.canonicalMorphology.rawPartOfSpeech.toLowerCase()) && (
            <form action={approveTeachingDictionaryPartOfSpeech} className="mt-3 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm">
              <input type="hidden" name="word_id" value={props.wordId} />
              <input type="hidden" name="expected_morphology_id" value={props.currentMorphologyId} />
              <input type="hidden" name="part_of_speech" value={payload.canonicalMorphology.rawPartOfSpeech} />
              <p>Approve <strong>{payload.canonicalMorphology.rawPartOfSpeech}</strong> as the live part of speech. This publishes only that dictionary fact; lesson content still needs its own review.</p>
              {dirty && <p className="mt-1 text-amber-900">Other edits on this page will not be published by this action. Save them as a draft first if needed.</p>}
              <label className="mt-2 block" htmlFor="td-pos-review-note">Reason for correction
                <FormatHint label="reason for part-of-speech correction" format="Briefly state the evidence for changing the approved grammatical role." example="Used as a verb in the reviewed dictionary example." />
              </label>
              <input id="td-pos-review-note" name="review_note" className={input} required maxLength={1000} placeholder="Why is this classification correct?" />
              <ActionSubmitButton className={`${button} mt-2`} pendingLabel="Approving…">Approve part of speech</ActionSubmitButton>
            </form>
          )}
          <div className="mt-3 overflow-x-auto border-t border-[var(--border)] pt-3">
            <table className="td-reflow-table w-full text-left text-sm">
              <thead className="text-xs text-[color:var(--mid)]">
                <tr>
                  <th className="p-2 font-medium">Parts &amp; meanings</th>
                  <th className="p-2 font-medium">Canonical word sum</th>
                  <th className="p-2 font-medium">Spoken syllable divisions</th>
                  <th className="p-2 font-medium">Transformations</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Parts & meanings" className="p-2">
                    {selectedParts.parts.map((raw, i) => {
                      const part = raw as Record<string, unknown>;
                      return (
                        <span
                          key={i}
                          className="mr-1 inline-block rounded bg-[var(--paper)] px-2 py-1"
                        >
                          {String(
                            part.sourceText ||
                              part.surfaceText ||
                              part.text ||
                              "",
                          )}{" "}
                          · {String(part.gloss || "meaning missing")}
                        </span>
                      );
                    })}
                  </td>
                  <td data-label="Canonical word sum" className="p-2">
                    {selectedParts.wordSum || "Missing"}
                  </td>
                  <td data-label="Spoken syllable divisions" className="p-2">
                    {payload.writtenSyllableBreakdown || "Missing"}
                  </td>
                  <td data-label="Transformations" className="p-2">
                    {selectedParts.transformations
                      ?.map(
                        (item) =>
                          item.explanation ||
                          `${item.sourceText} → ${item.surfaceText}`,
                      )
                      .join("; ") || "None recorded"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className={actions}>
            <button
              type="button"
              className={button}
              onClick={() => setOverviewView("parts")}
            >
              Go to Word parts
            </button>
          </div>
          <h3 className="mt-4 font-semibold">
            Alternate dictation sentences
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="td-reflow-table td-dictation-table w-full text-left text-sm">
              <thead className="text-xs text-[color:var(--mid)]">
                <tr>
                  <th className="p-2 font-medium">Sentence
                    <FormatHint label="dictation sentence" format="Write a complete sentence containing the dictionary word exactly as spelled." example="We are scrolling down the page." />
                  </th>
                  <th className="p-2 font-medium">Target occurrence</th>
                  <th className="p-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {dictationVariants(payload).map((variant, index) => index === 0 ? null : (
                  <tr
                    key={variant.id}
                    className="border-t border-[var(--border)]"
                  >
                    <td data-label="Sentence" className="p-2">
                      <div className="flex min-w-0 items-center gap-2"><input
                        aria-label={`Dictation sentence ${index + 1}`}
                        className={input}
                        value={variant.sentence}
                        onChange={(event) => {
                          const variants = dictationVariants(payload).map(
                            (old, at) =>
                              at === index
                                ? {
                                    ...old,
                                    sentence: event.target.value,
                                    audioText: event.target.value,
                                  }
                                : old,
                          );
                          change({ dictationVariants: variants });
                        }}
                      />
                      </div>
                      <DictationListen key={variant.sentence} sentence={variant.sentence}
                        recordingSrc={dictationRecordingSources.get(variant.sentence)} />
                    </td>
                    <td data-label="Target occurrence" className="p-2">
                      <select
                        aria-label={`Target in sentence ${index + 1}`}
                        className={input}
                        value={variant.targetTokenIndex}
                        onChange={(event) => {
                          const variants = dictationVariants(payload).map(
                            (old, at) =>
                              at === index
                                ? {
                                    ...old,
                                    targetTokenIndex: Number(
                                      event.target.value,
                                    ),
                                  }
                                : old,
                          );
                          change({ dictationVariants: variants });
                        }}
                      >
                        <option value={-1}>Choose target</option>
                        {targetOccurrences(
                          variant.sentence,
                          payload.displayWord,
                        ).map((token, at) => (
                          <option key={token} value={token}>
                            {payload.displayWord} · occurrence {at + 1}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Action" className="p-2">
                      {index > 0 && (
                        <button
                          type="button"
                          className="text-[color:var(--scarlett)] underline"
                          onClick={() =>
                            change({
                              dictationVariants: dictationVariants(
                                payload,
                              ).filter((_, at) => at !== index),
                            })
                          }
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={actions}>
            <button
              type="button"
              className={button}
              onClick={() =>
                change({
                  dictationVariants: [
                    ...dictationVariants(payload),
                    {
                      id: crypto.randomUUID(),
                      sentence: "",
                      targetTokenIndex: -1,
                      audioText: "",
                    },
                  ],
                })
              }
            >
              Add sentence
            </button>
          </div>
          </div>
          <div data-overview-view="lessons" hidden={overviewView !== "lessons"} className="space-y-4">
      <section id="td-skills" className={`${section} scroll-mt-6`}>
          {props.lessonReviewSkillKeys.length > 0 && <div className="space-y-1 text-sm">
            <p className="font-semibold">Lesson review</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {props.lessonReviewSkillKeys.map(key => <li key={key}><Link className="underline"
                href={`/admin/teaching-dictionary/lesson-updates?skill=${encodeURIComponent(key)}`}>
                {name(key)}
              </Link></li>)}
            </ul>
          </div>}

        <h2 className="p-4 font-semibold">
          Readiness for this meaning
        </h2>
        <div className="px-4 pb-4">
          <section aria-label="Lesson link reviews" className="mb-4 border-y border-[var(--border)] py-3 text-sm">
            <h3 className="font-semibold">Lesson link approvals</h3>
            <p className="mt-1 text-xs text-[color:var(--mid)]">These decisions apply to individual micro-skills. Dictionary and family approvals stay separate. An approved link still needs lesson checks and publication.</p>
            {props.lessonLinkReviewsUnavailable ? <p className="mt-2 text-xs">Lesson-link statuses could not load. Reload to check them; saved Dictionary and family approvals are shown above.</p>
              : !displayedLessonLinks.length ? <p className="mt-2 text-xs">No lesson links assigned.</p>
                : !unapprovedLessonLinks.length ? <p className="mt-2 text-xs">Current lesson links approved. Lesson readiness and publication are checked below.</p>
                : <ul className="mt-2 divide-y divide-[var(--border)]">{unapprovedLessonLinks.map(link => <li key={link.microSkillKey} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                  <span>{props.skills.some(skill => skill.micro_skill_key === link.microSkillKey) ? name(link.microSkillKey) : "Older micro-skill link"}</span>
                  <span className="flex flex-wrap gap-3"><ApprovalStatus scope="Lesson link" status={link} />
                    <a className="underline" href={`/admin/teaching-dictionary/bulk-assign?skill=${encodeURIComponent(link.microSkillKey)}`}>Review lesson link →</a></span>
                </li>)}</ul>}
          </section>
          {props.wordId && <WordLessonProgressPanel wordId={props.wordId} senseId={activeSenseId}
            rows={lessonProgress.map(row => withNativeWordLessonProgress(row, checksState === "ready" ? wordRouteStatuses : []))} state={progressState} dirty={dirty} name={name}
            recheck={() => { checksGeneration.current += 1; setChecksRequested(true); setProgressState("loading"); setChecksState("loading"); setCheckVersion(v => v + 1); }}
            assignmentSaved={(skill, assigned) => {
              setPayload(current => ({ ...current, skillKeys: assigned
                ? [...new Set([...current.skillKeys, skill])] : current.skillKeys.filter(key => key !== skill),
                skillSenseIds: assigned ? { ...current.skillSenseIds, [skill]: activeSenseId } : current.skillSenseIds }));
              checksGeneration.current += 1; setProgressState("loading"); setChecksState("loading"); setCheckVersion(v => v + 1);
              window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#td-skills`); router.refresh();
            }} />}
          {!payload.skillKeys.length && !automaticRootSkills.length && <p className="text-sm text-[color:var(--mid)]">No micro-skills assigned yet.</p>}
          <div className="grid gap-2">
              {payload.skillKeys.filter(key => !isRootReviewSkill(key)).map((key) => {
                const route = routeForSkill(key);
                const candidate = props.wordId && hasCandidateRule(key) ? evaluateLessonCandidate({
                  wordId: props.wordId, displayWord: props.approvedWord ?? payload.displayWord,
                  skillKey: key, senseId: activeSenseId || payload.skillSenseIds?.[key],
                  senseSet: props.approvedSenseSet,
                  morphology: props.approvedCandidateSenseFacts[activeSenseId || payload.skillSenseIds?.[key] || ""]?.morphology
                    ?? (props.approvedSenseSet?.senses.length === 1 ? props.approvedCandidateMorphology : null),
                  familyLinks: props.approvedCandidateSenseFacts[activeSenseId || payload.skillSenseIds?.[key] || ""]?.familyLinks
                    ?? props.approvedCandidateFamilyLinks,
                }) : null;
                const preflight = preflights.find(
                  (row) => row.microSkillKey === key,
                );
                const lessonUsesActiveSense = !activeSenseId || payload.skillSenseIds?.[key] === activeSenseId;
                const statuses = checksState === "ready" && lessonUsesActiveSense
                  ? wordRouteStatuses.filter((row) => row.microSkillKey === key)
                  : [];
                const published = props.weakPublicationState.find(row => row.microSkillKey === key);
                const wordApproved = Boolean(assignedSkillKeys?.includes(key)
                  && props.approvedLessonSenseKeys.includes(key)
                  && lessonUsesActiveSense
                  && payload.skillSenseIds?.[key] === props.approvedSkillSenseIds[key]
                  && !props.staleLessonSenseKeys.includes(key));
                const complete = lessonUsesActiveSense && !dirty && assignedSkillKeys?.includes(key) &&
                  (route?.routeId === "weak_vowel_word_lab" ? published?.sourceCurrent :
                    checks.find(row => row.key === key)?.ready);
                const activityChecks = route?.newAssignmentCapable && lessonUsesActiveSense && payload.skillSenseIds?.[key]
                  ? assessWordActivities({
                    routeDefinitions: props.routeDefinitions,
                    microSkillKey: key,
                    payload: meaningPayload(key),
                    routeContent: routeContent(key) ?? null,
                    releasedMember: Boolean(complete || (!dirty && wordApproved &&
                      statuses.some(status => status.administrativeCandidate))),
                  }).filter(activity => activity.status !== "not_used") : [];
                const readiness = !payload.skillSenseIds?.[key] ? "Choose meaning"
                  : !lessonUsesActiveSense ? "Different meaning"
                  : dirty ? "Unsaved changes"
                  : checksState === "loading" ? "Checking…"
                  : checksState === "error" ? "Checks unavailable"
                  : wordApproved && !route?.newAssignmentCapable ? "Route unavailable"
                  : complete ? "✓ Ready"
                  : candidate?.status === "ready" && !wordApproved ? "Ready to approve"
                  : "Needs review";
                const statusStyle = readiness === "✓ Ready" ? "bg-emerald-50 text-emerald-800"
                  : readiness === "Needs review" || readiness === "Choose meaning" ? "bg-amber-50 text-amber-900"
                  : "bg-[var(--paper)] text-[color:var(--mid)]";
                const directPublish = props.stagingWordPublishing && props.wordId && activeSenseId &&
                  !dirty && ENDING_MICRO_SKILLS.includes(key as IngMicroSkill);
                return (
                  <div key={key} className="rounded-lg border border-[var(--border)] p-3">
                  {directPublish && props.wordId && <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <span className="font-semibold">{name(key)}</span>
                    <StagingWordPublish key={`${key}:${activeSenseId}:${checkVersion}:${morphologyRevision}`}
                      wordId={props.wordId} skill={key} senseId={activeSenseId}
                      word={props.approvedWord ?? payload.displayWord} lesson={name(key)} fallback={readiness} />
                  </div>}
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                      {!directPublish && <span className="font-semibold">{name(key)}</span>}
                      <span className="flex flex-wrap items-center gap-2 text-xs">
                        {!directPublish && <span className={`rounded-full px-2 py-1 font-medium ${statusStyle}`}>{readiness}</span>}
                        <span className="underline group-open:hidden">View checks</span>
                        <span className="hidden underline group-open:inline">Close checks</span>
                      </span>
                    </summary>
                    {activityChecks.length > 0 && <ul aria-label={`Activity readiness for ${name(key)}`} className="mt-2 flex flex-wrap gap-2">
                      {activityChecks.map(activity => <li key={activity.variant.kind} className={`rounded-full px-2 py-1 text-xs ${activity.status === "ready"
                        ? "bg-emerald-50 text-emerald-800" : "bg-[var(--paper)] text-[color:var(--mid)]"}`}>
                        {activity.status === "ready" && <><span aria-hidden="true">✓ </span><span className="sr-only">Ready: </span></>}
                        {ACTIVITY_LABELS[activity.variant.kind]}
                      </li>)}
                    </ul>}
                    <div className="mt-2 text-sm">
                      {!lessonUsesActiveSense && <p className="mb-2 rounded bg-amber-50 p-2 text-amber-950">
                        This lesson currently uses {payload.senseSet?.senses.find(sense => sense.id === payload.skillSenseIds?.[key])?.definition ?? "another meaning"}. The requirements below are for <strong>{activeSense?.definition}</strong>.
                        <button type="button" className="ml-2 underline" onClick={() =>
                          change({ skillSenseIds: { ...payload.skillSenseIds, [key]: activeSenseId } })}>
                          Use this meaning in the lesson (then save)
                        </button>
                      </p>}
                      {candidate && <div className="mb-3 rounded border border-[var(--border)] p-2">
                        <p className="font-medium">{!lessonUsesActiveSense ? "Selected meaning candidate" : "Lesson requirements"}: {candidate.status === "ready"
                          ? lessonUsesActiveSense ? "Ready; save and validate micro-skills to approve this meaning" : "Ready to choose; select and save this meaning for the lesson"
                          : candidate.status === "not_match" ? "This meaning does not match the lesson rule"
                          : "Needs reviewed facts"}</p>
                        {candidate.issues.length > 0 && <details className="mt-1" open>
                          <summary className="cursor-pointer">{candidate.issues.length} requirement{candidate.issues.length === 1 ? "" : "s"} to review</summary>
                          <ul className="mt-1 list-disc pl-5">{candidate.issues.map(issue =>
                            <li key={issue.code}><a className="underline" href={issue.href}>{issue.message}</a></li>)}</ul>
                        </details>}
                        <button type="button" className="mt-1 underline" onClick={() => router.refresh()}>Recheck requirements</button>
                      </div>}
                      {props.staleLessonSenseKeys.includes(key) && <p className="text-amber-900">The reviewed meaning or pronunciation changed. Review this lesson again before release.</p>}
                      {checksState !== "ready"
                        ? checksState === "loading" ? "Checking route status…" : "Route status unavailable · retry checks below"
                        : !route?.newAssignmentCapable
                        ? wordApproved ? "This meaning is approved for the micro-skill. A lesson route is not available yet." : "No lesson route available yet"
                        : preflight?.activationEnabled
                          ? "Active"
                          : "Built · inactive"}
                      {statuses.map((status) => <div key={status.routeId} className="mt-1 text-xs">
                        {status.routeId.replaceAll("_", " ")}: {status.administrativeCandidate ? "Ready for child selection checks" : status.blockers[0] ?? "Needs review"}
                        <div>Route facts: {status.technicalFacts === "complete" ? "complete" : status.technicalFacts === "not_proven" ? "not yet proven complete" : "not evaluated"} · Editorial review: {status.editorialApproved ? "approved" : "pending"}</div>
                        {status.blockers.length > 1 && <details><summary>All {status.blockers.length} blockers</summary><ul className="list-disc pl-4">{status.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul></details>}
                      </div>)}
                      {published && !published.sourceCurrent && <p className="mt-1 text-amber-900">Approved dictionary facts changed; re-review this lesson content.</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                      {key === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && <a href="#td-ous-meaning-activity" className="underline">Choose Meaning change or Meaning Match</a>}
                      <label className="min-w-64 flex-1">Meaning taught in this lesson <FormatHint label="lesson meaning" format="Choose the reviewed Overview meaning that this micro-skill lesson teaches." example="live — performed in real time" />
                        <select className={input} value={payload.skillSenseIds?.[key] ?? ""}
                          onChange={event => change({ skillSenseIds: { ...payload.skillSenseIds, [key]: event.target.value } })}>
                          <option value="">Choose meaning</option>
                          {payload.senseSet?.senses.map(sense => <option key={sense.id} value={sense.id}>{sense.definition || "Meaning needs review"} · {sense.partOfSpeech || "part of speech needed"}</option>)}
                        </select>
                        {payload.senseSet?.senses.length === 1 && payload.skillSenseIds?.[key] &&
                          <span className="mt-1 block text-xs text-[color:var(--mid)]">Only meaning — selected automatically. Lesson checks still apply.</span>}
                      </label>
                      {route?.newAssignmentCapable && <a href={`#td-route-${key}`} className="text-[color:var(--scarlett)] underline"
                        onClick={() => { const panel = document.getElementById(`td-route-${key}`); if (panel instanceof HTMLDetailsElement) panel.open = true; }}>Open pre-populated lesson fields</a>}
                      <button
                        type="button"
                        className="text-[color:var(--scarlett)] underline"
                        onClick={() =>
                          change({
                            skillKeys: payload.skillKeys.filter(
                              (skill) => skill !== key,
                            ),
                          })
                        }
                      >
                        Remove from draft
                      </button>
                    </div>
                  </details>
                  </div>
                );
              })}
          </div>
          {assignableSkills.length > 0 && <fieldset className="mt-4 min-w-0">
            <legend className="mb-2 text-sm font-semibold">Assign a micro-skill</legend>
            <div className="grid items-start gap-2 sm:grid-cols-2">
              <SearchableAssignmentMenu label="Cluster" options={clusters} value={assignmentCluster}
                onChange={key => { setAssignmentCluster(key); setJoined(""); }} />
              <SearchableAssignmentMenu key={assignmentCluster} label="Micro-skill" options={skillsInCluster}
                value={joined} disabled={!skillsInCluster.length} onChange={setJoined} />
            </div>
            <button type="button" className={`${button} mt-2`} disabled={!selectedAssignment}
              onClick={() => {
                if (!selectedAssignment) return;
                change({ skillKeys: [...payload.skillKeys, joined],
                  skillSenseIds: activeSenseId ? { ...payload.skillSenseIds, [joined]: activeSenseId }
                    : payload.skillSenseIds });
                setJoined("");
              }}>
              Assign to this meaning
            </button>
          </fieldset>}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {(assignedSkillKeys === null ? payload.skillKeys.length > 0 :
              payload.skillKeys.length !== assignedSkillKeys.length ||
              payload.skillKeys.some(key => !assignedSkillKeys.includes(key))) ||
              payload.skillKeys.some(key => payload.skillSenseIds?.[key] !== props.approvedSkillSenseIds[key]) ?
              saveButton("skills", "Save and validate micro-skills") : null}
          </div>
        </div>
      </section>
      {weakRows.map(({ key, content }) => {
        const facts = content.content.weakVowel as Partial<WeakVowelRouteFactsV1> | undefined;
        const blockers = weakVowelRouteBlockers(facts ?? { schemaVersion: "weak_vowel_route_facts_v1" }, {
          displayWord: payload.displayWord,
          dictationSentence: payload.dictationSentence,
          definition: content.wordMeaning || payload.definition,
          microSkillKey: key,
        });
        const published = props.weakPublicationState.find(row => row.microSkillKey === key);
        const complete = !dirty && assignedSkillKeys?.includes(key) && published?.sourceCurrent;
        return <details id={`td-route-${key}`} key={key} className={`${section} scroll-mt-6`}>
          <summary className="cursor-pointer p-4 font-semibold">{name(key)} · weak-vowel lesson <span className="ml-2 text-xs font-normal text-[color:var(--mid)]">{complete ? "Word content complete" : "Needs attention"}</span></summary>
          <div className="px-4 pb-4">
          <details className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--paper)] p-3 text-sm">
            <summary className="cursor-pointer font-medium">Publication details</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <p className="sm:col-span-2"><strong>Route validation:</strong> {assignedSkillKeys === null ? "Checking assignment authority…" : assignedSkillKeys.includes(key) && published?.sourceCurrent ? "Ready to be selected when a child needs this word" : "Not yet eligible for a new lesson"}</p>
            <p><strong>Word–skill assignment:</strong> {assignedSkillKeys === null ? "Checking authority…" : assignedSkillKeys.includes(key) ? "Assigned" : "Not assigned (cannot enter new lessons)"}</p>
            <p><strong>Published lesson content:</strong> {published ? published.sourceCurrent ? "Current for future assignments" : published.syllableReviewPending ? "Spoken syllable divisions await review and publication" : "Shared dictionary facts changed; re-review needed" : "Not published"}</p>
            <p><strong>Editor content:</strong> {blockers.length ? `${blockers.length} requirement(s) outstanding` : "Fields valid; editorial review and publication still required for changes"}</p>
            {published && <p className="break-all text-xs sm:col-span-2">Published version: {published.contentVersionId}</p>}
            </div>
          </details>
          {props.weakFamilyPrefill.status === "ambiguous" && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
            Approved family records disagree about their meaning or eligible members. Review the family choice below; the other lesson activities can still be completed.
          </p>}
          {blockers.length > 0 && <details className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm" open>
            <summary className="cursor-pointer font-medium">{blockers.length} items to finish</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">{blockers.map(blocker => <li key={blocker}>
              <a className="underline" href={`#${weakVowelBlockerTarget(blocker, key)}`}>
                <code className="mr-1 text-xs">{weakVowelBlockerCode(blocker, key)}</code>{blocker}
              </a>
            </li>)}</ul>
          </details>}
          <details className="mt-3" open={!published || !published.sourceCurrent}>
            <summary className="cursor-pointer font-semibold">Required fields and activity decisions</summary>
            <div className="mt-3">
              <p className="mb-3 text-sm">The shared <a className="underline" href="#td-definition">definition</a> and <a className="underline" href="#td-dictation">complete dictation sentence</a> are edited above. Dictionary spoken syllable divisions are shared across Schwa lessons. The remaining fields describe this activity.</p>
              <WeakVowelRouteEditor skillKey={key} word={payload.displayWord} sentence={payload.dictationSentence} facts={facts}
                dictionaryFingerprint={props.dictionaryFingerprint} dictionarySyllables={payload.metadata.syllables} dictionaryWrittenDivisions={payload.writtenSyllableBreakdown ?? ""}
                blockers={blockers} onChange={next => updateRoute(key, { weakVowel: next })} />
            </div>
          </details>
          <div className={actions}>
            {dirty && <ActionSubmitButton pending={saving} form={formId} name="review_section" value="draft" pendingLabel="Saving…" className={button}>Save draft</ActionSubmitButton>}
            {!complete && <ActionSubmitButton pending={saving} disabled={blockers.length > 0} form={formId} name="review_section" value={`lesson:${key}`} pendingLabel="Staging…" className={button}>Save and stage reviewed version</ActionSubmitButton>}
          </div>
          </div>
        </details>;
      })}
      {(selectedRoutes.length > 0 || payload.skillKeys.some(key => !routeForSkill(key)?.newAssignmentCapable)) && <details id="td-lesson-checks" className={`${section} p-4`}>
        <summary className="cursor-pointer font-semibold">Lesson checks</summary>
        {weakRows.length > 0 && <p className="mt-1 text-sm">Weak-vowel publication status and its required fields are shown above. This table covers the other lesson routes.</p>}
        {checksState !== "ready" && <p role="status" className="mt-2 text-sm text-[color:var(--mid)]">
          {checksState === "idle" ? "Open Micro-skills to check lesson readiness." : checksState === "loading"
            ? "Checking complete lesson groups… You can edit Overview while checks run."
            : "Lesson checks could not load. Approval and Launch are unavailable."}
          {checksState === "error" && <button type="button" className="ml-2 text-[color:var(--scarlett)] underline" onClick={() => { setChecksState("loading"); setCheckVersion(version => version + 1); }}>Retry checks</button>}
        </p>}
        <div className="mt-3 min-w-0">
          <table className="td-checks w-full table-fixed text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="w-[24%] p-2">Micro-skill</th>
                {columns.map((kind) => (
                  <th key={kind} className="p-2 text-center text-xs">
                    <span className="hidden sm:inline">{ACTIVITY_LABELS[kind]}</span>
                    <abbr title={ACTIVITY_LABELS[kind]} className="no-underline sm:hidden">{({ introduction: "Int", family_reveal: "Fam", cleaver: "Cut", word_build: "Bld", cover_check: "Chk", dictation: "Dict", reflection: "Refl", discovery: "Find", meaning_sort: "Sort", meaning_match: "Match", compound_jigsaw: "Join" } as Record<string, string>)[kind] ?? ACTIVITY_LABELS[kind].slice(0, 3)}</abbr>
                  </th>
                ))}
                <th className="w-[12%] p-2">Release</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((row) => (
                <tr key={row.key} className="border-b last:border-0">
                  <th className="p-2 text-left font-medium">{name(row.key)}</th>
                  {columns.map((kind) => {
                    const variant = activityVariantsForRoute(
                      row.route.routeId,
                      row.key,
                    ).find((item) => item.kind === kind && item.enabled);
                    const missing = row.requirements.filter(
                      (requirement) =>
                        requirement.status !== "present" &&
                        requirementActivities(
                          requirement,
                          row.route.routeId,
                        ).includes(kind),
                    );
                    return (
                      <td key={kind} className="p-2 text-center">
                        {!variant ? (
                          <span className="text-[color:var(--mid)]">—</span>
                        ) : missing.length ? (
                          <a
                            title={missing[0].label}
                            href={`#${missing[0].editTarget}`}
                            className="text-xs text-amber-900 underline"
                          >
                            <span aria-hidden="true">⚠</span><span className="sr-only">{missing[0].label}</span>
                          </a>
                        ) : row.ready ? (
                          <span
                            aria-label={`${ACTIVITY_LABELS[kind]} passed`}
                            className="text-emerald-700"
                          >
                            ✓
                          </span>
                        ) : (
                          <a
                            href={`#td-route-${row.key}`}
                            className="text-xs text-amber-900 underline"
                          >
                            Review
                          </a>
                        )}
                      </td>
                    );
                  })}
                  <td className="p-2 text-xs">
                    {row.preflight?.status.replaceAll("_", " ") ??
                      "Needs review"}
                  </td>
                </tr>
              ))}
              {payload.skillKeys
                .filter((key) => !routeForSkill(key)?.newAssignmentCapable)
                .map((key) => (
                  <tr key={key}>
                    <th className="p-2 text-left font-medium">{name(key)}</th>
                    <td
                      colSpan={columns.length + 1}
                      className="p-2 text-[color:var(--mid)]"
                    >
                      No Route Available
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {checks.some(row => row.requirements.some(requirement => requirement.status !== "present")) && <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">Missing information</summary>
          {checks.map(row => <div key={row.key} className="mt-2"><p className="font-medium">{name(row.key)}</p><ul className="mt-1 grid gap-1">
            {[...new Map(row.requirements.filter(requirement => requirement.status !== "present").map(requirement => [requirement.editTarget, requirement])).values()].map(requirement => <li key={requirement.editTarget}><a className="text-amber-900 underline" href={`#${requirement.editTarget}`}>{requirement.label}</a></li>)}
          </ul></div>)}
        </details>}
      </details>}
      {checks.map((row, index) => {
        const route = routeWithSharedFacts(row.content, meaningPayload(row.key));
        const overviewFields = new Set(sharedRouteContentKeys(route.routeId, meaningPayload(row.key)));
        const profile = props.profileOptions.find(
          (profile) => profile.microSkillKey === row.key,
        );
        return (
          <details
            id={`td-route-${row.key}`}
            key={row.key}
            onToggle={event => {
              if (event.currentTarget.open) setOpenedLessons(previous => previous.includes(row.key) ? previous : [...previous, row.key]);
            }}
            className={`${section} scroll-mt-6`}
          >
            <summary className="cursor-pointer p-4 font-semibold">
              {index + 4} · {name(row.key)} lesson{" "}
              <span className="ml-2 text-xs font-normal">
                {checksState !== "ready" ? "Checking…" : row.preflight?.activationEnabled ? "Active" : "Inactive"} ·{" "}
                {row.preflight?.status.replaceAll("_", " ") ?? "Needs review"}
              </span>
            </summary>
            <LessonPreviewContent key={`${props.wordId}:${checkVersion}:${morphologyRevision}`} wordId={props.wordId}
              skill={row.key} enabled={openedLessons.includes(row.key) && Boolean(row.preflight)}>
              {(lessonPreview, previewError, retryPreview) => <div className="px-4 pb-4">
              {activityVariantsForRoute(row.route.routeId, row.key)
                .filter((variant) => variant.enabled)
                .map((variant) => (
                  <details
                    key={variant.kind}
                    className="border-t border-[var(--border)] py-3"
                  >
                    <summary className="mb-2 cursor-pointer font-semibold">
                      {ACTIVITY_LABELS[variant.kind]}
                      <Prompt
                        text={lessonActivityQuestion({
                          kind: variant.kind,
                          route,
                          word: payload.displayWord,
                          wordId: props.wordId,
                          compiled: lessonPreview?.compiledPreview,
                          sources: lessonPreview?.releaseContentPreview ?? [],
                        })}
                      />
                    </summary>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {variant.wordScope !== "no_word" &&
                        sharedField(
                          "Target word",
                          payload.displayWord,
                          "td-display",
                        )}
                      {[
                        "discovery",
                        "meaning_match",
                        "meaning_sort",
                        "word_build",
                      ].includes(variant.kind) && (
                        sharedField("Word meaning", route.wordMeaning, "td-definition")
                      )}
                      {["cleaver", "word_build"].includes(variant.kind) && (
                        <>
                          {sharedField(
                            variant.kind === "cleaver"
                              ? "Learner cut"
                              : "Parts and word sum",
                            (Array.isArray(route.content.teachingSplitParts)
                              ? route.content.teachingSplitParts
                              : meaningPayload(row.key).canonicalMorphology.parts
                            )
                              .map((raw) => {
                                const part = raw as Record<string, unknown>;
                                return String(
                                  part.surfaceText || part.text || "",
                                );
                              })
                              .join(" | "),
                            "td-canonical-parts",
                          )}
                          {activityTransformationText(
                            route,
                            variant.kind,
                            payload.displayWord,
                          ).length > 0 &&
                            sharedField(
                              "Transformations shown",
                              activityTransformationText(
                                route,
                                variant.kind,
                                payload.displayWord,
                              ).join("; "),
                              "td-canonical-parts",
                            )}
                        </>
                      )}
                      {variant.kind === "dictation" &&
                        sharedField(
                          "Approved sentences",
                          String(dictationVariants(payload).length),
                          "td-dictation",
                        )}
                      {fields(row.key, variant.kind).map((field) => (
                        <div
                          key={field.key}
                          className="rounded-md bg-[var(--paper)] p-2"
                        >
                          {overviewFields.has(field.key) ? sharedField(field.label,
                            String(route.content[field.key] ?? ""), "td-canonical-parts") : <Editable
                            id={`td-route-${row.key}-${field.key}`}
                            label={field.label}
                            value={String(route.content[field.key] ?? "")}
                            options={field.options}
                            onChange={(value) =>
                              updateRoute(row.key, { [field.key]: value })
                            }
                          />}
                        </div>
                      ))}
                    </div>
                    {variant.kind === "compound_jigsaw" && (
                      <div id={`td-route-${row.key}-components`}>
                        <CompoundPartsEditor
                          components={
                            (route.content.components ?? []) as Parameters<
                              typeof CompoundPartsEditor
                            >[0]["components"]
                          }
                          joins={(route.content.joins ?? []) as string[]}
                          onChange={(components, joins) =>
                            updateRoute(row.key, {
                              components,
                              joins,
                              morphologyProvenance: route.content
                                .morphologyProvenance ?? {
                                source: "Teaching Dictionary admin review",
                              },
                            })
                          }
                        />
                      </div>
                    )}
                    {variant.kind === "dictation" &&
                      [
                        "homophone_word_lab",
                        "comparative_superlative_word_lab",
                      ].includes(row.route.routeId) &&
                      (() => {
                        const preview = lessonPreview?.releaseContentPreview as
                          | {
                              authorityType?: string;
                              content?: Record<string, unknown>;
                            }[]
                          | undefined;
                        const source = preview?.find(
                          (item) =>
                            item.authorityType ===
                            (row.route.routeId === "homophone_word_lab"
                              ? "homophone_lesson_content"
                              : "adjective_degree_families"),
                        )?.content;
                        if (row.route.routeId === "homophone_word_lab") {
                          const lesson = source?.lesson as
                            | { dictationPassages?: PassageSet["passages"] }
                            | undefined;
                          const sets = (route.content
                            .dictationPassageVariants ??
                            source?.dictationPassageVariants ??
                            (lesson?.dictationPassages
                              ? [
                                  {
                                    id: "primary",
                                    passages: lesson.dictationPassages,
                                  },
                                ]
                              : [])) as PassageSet[];
                          return sets.length ? (
                            <PairedDictationEditor
                              sets={sets}
                              onChange={(sets) =>
                                updateRoute(row.key, {
                                  dictationPassageVariants: sets,
                                })
                              }
                            />
                          ) : (
                            <p className="mt-2 text-sm text-amber-900">
                              The reviewed paired passage group is missing.
                            </p>
                          );
                        }
                        const families = source?.families as
                          | {
                              familyKey: string;
                              words: { canonicalWordId: string }[];
                              content: {
                                pairedSentence: PassageSet["passages"][number];
                                pairedSentenceVariants?: PassageSet["passages"];
                              };
                            }[]
                          | undefined;
                        const family = families?.find((f) =>
                          f.words.some(
                            (word) => word.canonicalWordId === props.wordId,
                          ),
                        );
                        const passages = (route.content
                          .pairedSentenceVariants ??
                          family?.content.pairedSentenceVariants ??
                          (family
                            ? [family.content.pairedSentence]
                            : [])) as PassageSet["passages"];
                        return passages.length ? (
                          <PairedDictationEditor
                            sets={passages.map((p) => ({
                              id: p.id,
                              passages: [p],
                            }))}
                            onChange={(sets) =>
                              updateRoute(row.key, {
                                pairedSentenceVariants: sets.flatMap(
                                  (set) => set.passages,
                                ),
                              })
                            }
                          />
                        ) : (
                          <p className="mt-2 text-sm text-amber-900">
                            A reviewed adjective family and paired passage are
                            required.
                          </p>
                        );
                      })()}
                    {variant.kind === "cleaver" &&
                      [
                        "dynamic_prefix_word_lab",
                        "dynamic_affix_word_lab",
                      ].includes(row.route.routeId) && (
                        <>
                          <p className="mt-2 text-xs text-[color:var(--mid)]">
                            Canonical morphology:{" "}
                            {meaningPayload(row.key).canonicalMorphology.wordSum || "Missing"}
                          </p>
                          {JSON.stringify(route.content.teachingSplitParts) !==
                            JSON.stringify(
                              meaningPayload(row.key).canonicalMorphology.parts,
                            ) && (
                            <p className="mt-1 text-xs text-amber-900">
                              The learner cut differs from the shared parts.
                              Review this activity analysis.
                            </p>
                          )}
                          <div className={actions}>
                            <button
                              type="button"
                              className={button}
                              onClick={() => {
                                setSplitSkill(row.key);
                                splitDialog.current?.showModal();
                              }}
                            >
                              Edit activity cut
                            </button>
                          </div>
                        </>
                      )}
                    {variant.kind === "word_build" &&
                      row.route.routeId === "dynamic_prefix_word_lab" && (
                        <fieldset
                          id={`td-route-${row.key}-choiceAudit`}
                          className="mt-2"
                        >
                          <legend className="text-xs">
                            Review the correct prefix choice
                          </legend>
                          <div className="mt-1 flex flex-wrap gap-3">
                            {profile?.choices.map((choice) => {
                              const audit = route.content.choiceAudit as
                                | { choiceVerdicts?: Record<string, boolean> }
                                | undefined;
                              return (
                                <label key={choice} className="text-sm">
                                  <input
                                    type="radio"
                                    name={`choice-${row.key}`}
                                    checked={
                                      audit?.choiceVerdicts?.[choice] === true
                                    }
                                    onChange={() =>
                                      updateRoute(row.key, {
                                        choiceAudit: {
                                          word: payload.displayWord,
                                          choiceVerdicts: Object.fromEntries(
                                            profile.choices.map((form) => [
                                              form,
                                              form === choice,
                                            ]),
                                          ),
                                        },
                                      })
                                    }
                                  />{" "}
                                  {choice}-
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      )}
                    {variant.kind === "cleaver" &&
                      row.route.routeId === "dynamic_affix_word_lab" && (
                        <label
                          id={`td-route-${row.key}-trueMorphologyProvenance`}
                          className="mt-2 flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={
                              (
                                route.content.trueMorphologyProvenance as
                                  { status?: string } | undefined
                              )?.status === "reviewed"
                            }
                            onChange={(event) =>
                              updateRoute(row.key, {
                                trueMorphologyProvenance: {
                                  status: event.target.checked
                                    ? "reviewed"
                                    : "draft_requires_editorial_review",
                                  source:
                                    "Teaching Dictionary editorial review",
                                  reviewNote:
                                    meaningPayload(row.key).canonicalMorphology.reviewNotes ||
                                    "Reviewed canonical parts and activity split",
                                },
                              })
                            }
                          />
                          I have checked the true morphology and the learner
                          cut.
                        </label>
                      )}
                  </details>
                ))}
              {row.preflight && (
                <div className="mt-2 space-y-1 text-sm">
                  {row.preflight.issues
                    .filter(
                      (issue) =>
                        issue.wordId === props.wordId ||
                        issue.category !== "word",
                    )
                    .map((issue, at) => (
                      <p key={at} className="text-amber-900">
                        <a className="underline" href={issue.editHref}>
                          {issue.message}
                        </a>
                      </p>
                    ))}
                </div>
              )}
              {previewError ? <p role="alert" className="text-sm">Lesson preview could not load. <button type="button" className="underline" onClick={retryPreview}>Retry</button></p>
                : lessonPreview ? <CompiledLessonPreview value={lessonPreview.compiledPreview ?? lessonPreview.releaseContentPreview} />
                  : row.preflight && openedLessons.includes(row.key) && <p role="status" className="text-sm">Loading lesson preview…</p>}
              {(!row.ready || dirty) && <div className={actions}>
                {saveButton(
                  `lesson:${row.key}`,
                  "Save and approve lesson details",
                )}
              </div>}
              <form action={launchReviewedAdleLesson} className={actions}>
                <input
                  type="hidden"
                  name="draft_id"
                  value={draftId ?? ""}
                />
                <input
                  type="hidden"
                  name="word_id"
                  value={props.wordId ?? ""}
                />
                <input
                  type="hidden"
                  name="route_id"
                  value={row.route.routeId}
                />
                <input type="hidden" name="micro_skill_key" value={row.key} />
                <input
                  type="hidden"
                  name="preflight_fingerprint"
                  value={row.preflight?.preflightFingerprint ?? ""}
                />
                <ActionSubmitButton
                  pendingLabel="Launching…"
                  disabled={
                    checksState !== "ready" || saving || !row.ready ||
                    row.preflight?.status !== "ready_to_launch"
                  }
                  className={button}
                >
                  Launch lesson
                </ActionSubmitButton>
              </form>
            </div>}
            </LessonPreviewContent>
          </details>
        );
      })}
      <details className={section}>
        <summary className="cursor-pointer p-4 font-semibold">Advanced lesson fields</summary>
        <div className="grid gap-4 px-4 pb-4">
          {payload.routeContents.map((route) => {
            const profile = props.profileOptions.find((item) => item.microSkillKey === route.microSkillKey);
            const lessonSenseId = payload.skillSenseIds?.[route.microSkillKey] || activeSenseId;
            const lessonFamilyKeys = new Set((props.approvedCandidateSenseFacts[lessonSenseId]?.familyLinks ?? [])
              .map(link => link.family_key));
            const lessonFamilies = props.approvedSenseSet && props.approvedSenseSet.senses.length > 1
              ? props.baseFamilies.filter((family) => lessonFamilyKeys.has(family.name))
              : props.baseFamilies.filter((family) => family.words.some(member => member.id === props.wordId));
            const selectedFamily = String(route.content.familyKey ?? "");
            return <div key={route.microSkillKey}
              id={`td-route-${route.microSkillKey}-advanced`} className="text-sm">
              {route.routeId === "base_word_lab" && <label className="mb-2 grid gap-1 text-sm">
                <span className="inline-flex items-center gap-1">Teaching family
                  <FormatHint label="teaching family" format="Choose the approved family this lesson teaches. A word can keep other valid family memberships for different components or senses." example="understand_verb_base_family" />
                </span>
                <select id={`td-route-${route.microSkillKey}-familyKey`} className={input}
                  value={selectedFamily} onChange={(event) => updateRoute(route.microSkillKey,
                    { familyKey: event.target.value })}>
                  <option value="">Choose this lesson’s family</option>
                  {selectedFamily && !lessonFamilies.some((family) => family.name === selectedFamily)
                    && <option value={selectedFamily} disabled>{familyDisplayName({ base: legacyFamilyBase(selectedFamily) })} · review this old selection</option>}
                  {lessonFamilies.map((family) => <option key={family.name} value={family.name}>
                    {family.displayName ?? `${family.name}${family.meaning ? ` · ${family.meaning}` : ""}`}
                  </option>)}
                </select>
              </label>}
              <RouteFactsEditor name={name(route.microSkillKey)} content={routeWithSharedFacts(route, meaningPayload(route.microSkillKey)).content}
                sharedKeys={[...sharedRouteContentKeys(route.routeId, meaningPayload(route.microSkillKey)),
                  ...(route.microSkillKey === "D4_MOR_PREFIXES_IN_IM_IL_IR"
                    && meaningPayload(route.microSkillKey).canonicalMorphology.analysisStatus === "approved"
                    ? ["prefixVariant", "meaningBinKey", "teachingSplitParts", "teachingSplitJoins"] : []),
                  ...(route.routeId === "base_word_lab" ? ["familyKey"] : [])]}
                choices={{ prefixVariant: profile?.choices ?? [], suffixVariant: profile?.choices ?? [],
                  meaningBinKey: profile?.meaningBins.map((bin) => bin.id) ?? [],
                  semanticBaseKind: ["base", "root"],
                  doublingPattern: ["short_cvc", "stressed_final_syllable"] }}
                onChange={(content) => replaceRouteContent(route.microSkillKey, content)} />
            </div>;
          })}
          <div className={actions}>{saveButton("overview")}</div>
        </div>
      </details>
          </div>
          {definitionChanged && (overviewView === "meaning" || overviewView === "pronunciation") && <label className="mt-3 block text-sm font-medium">
            How has this definition changed?
            <select className={input} value={meaningChangeKind} onChange={event => setMeaningChangeKind(event.target.value)}>
              <option value="">Choose the type of change</option>
              <option value="wording">Clearer wording for the same meaning</option>
              <option value="meaning">The meaning has changed</option>
            </select>
          </label>}
          {(dirty || !overviewReviewed || (props.wordId && !activeSense)) &&
            overviewView !== "family" && overviewView !== "parts" && <div className={actions}>
            {dirty && saveButton("draft", "Save draft")}
            {props.wordId && (overviewView === "meaning" || overviewView === "pronunciation")
              ? <ActionSubmitButton form={formId} name="review_section" value={overviewView === "pronunciation" ? "pronunciation" : "meaning"} pending={saving}
                  disabled={definitionChanged && !meaningChangeKind}
                  pendingLabel={overviewView === "pronunciation" ? "Approving pronunciation and syllables…" : "Approving meaning…"} className={button}>{overviewView === "pronunciation" ? "Approve pronunciation and syllables" : "Approve meaning and continue to Word parts"}</ActionSubmitButton>
              : saveButton("overview")}
          </div>}
          </div>
        </div>
      </section>
      {!props.wordId && <dialog
        ref={builder}
        className="w-[min(900px,95vw)] max-h-[85vh] overflow-auto rounded-xl border border-[var(--border)] bg-white p-5 text-[color:var(--ink)] backdrop:bg-black/40"
      >
        <h2 className="mb-3 text-lg font-semibold">Word parts and meanings</h2>
        {props.partSuggestions.length > 0 && (
          <details className="mb-3 rounded border p-3 text-sm">
            <summary className="cursor-pointer">
              Existing analyses to review
            </summary>
            {props.partSuggestions.map((suggestion, index) => (
              <div
                key={index}
                className="mt-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p>{suggestion.label}</p>
                  <p className="text-xs">
                    {generatedWordSum(suggestion.parts, payload.displayWord)}
                  </p>
                  {JSON.stringify(suggestion.parts) !==
                    JSON.stringify(payload.canonicalMorphology.parts) && (
                    <p className="text-xs text-amber-900">
                      Different from the current shared analysis
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    change({
                      canonicalMorphology: {
                        ...payload.canonicalMorphology,
                        parts: structuredClone(suggestion.parts),
                        joins: structuredClone(suggestion.joins),
                        transformations: structuredClone(
                          suggestion.transformations,
                        ),
                        wordSum: generatedWordSum(
                          suggestion.parts,
                          payload.displayWord,
                        ),
                        analysisStatus: "in_review",
                        reviewNotes: `Selected and reviewed: ${suggestion.label}`,
                      },
                    })
                  }
                >
                  Use for review
                </button>
              </div>
            ))}
          </details>
        )}
        <PartSequenceEditor

          label="Morphology parts and cuts"
          word={payload.displayWord}
          parts={payload.canonicalMorphology.parts}
          joins={payload.canonicalMorphology.joins}
          affixMeanings={props.affixMeanings}
          familyBase={selectedFamily ? { lemma: selectedFamily.baseLemma,
            kind: selectedFamily.baseKind === "bound_root" ? "root" : "base", meaning: selectedFamily.meaning } : undefined}
          onChange={(parts, joins) =>
            change({
              canonicalMorphology: {
                ...payload.canonicalMorphology,
                parts,
                joins,
                wordSum: generatedWordSum(parts, payload.displayWord),
                analysisStatus: "approved",
              },
            })
          }
        />
        {morphologyReviewItems.length > 0 &&
          <div role="alert" className="rounded bg-amber-50 p-2 text-sm text-amber-900">
            <p>Review these word parts before approving Overview or joining a family:</p>
            <ul className="mt-1 list-disc pl-5">{morphologyReviewItems.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>}
        {!props.draftId && props.currentMorphologyId && morphologyFormatAudit.status === "safe_range_conversion" &&
          <button type="button" className="mt-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
            onClick={() => change({ canonicalMorphology: { ...payload.canonicalMorphology,
              parts: morphologyFormatAudit.convertedParts ?? payload.canonicalMorphology.parts,
              wordSum: generatedWordSum(morphologyFormatAudit.convertedParts ?? payload.canonicalMorphology.parts,
                payload.displayWord) } })}>
            Fill exact display positions for review
          </button>}
        <div  className="mt-2 text-sm">
          {payload.canonicalMorphology.wordSum}
        </div>
        <TransformationEditor parts={payload.canonicalMorphology.parts}
          value={payload.canonicalMorphology.transformations ?? []}
          onChange={transformations => change({ canonicalMorphology: { ...payload.canonicalMorphology, transformations } })} />
        <label className="mt-3 block text-sm">
          Morphology source / review note
          <FormatHint label="morphology source or review note" format="Name the evidence or editorial decision used to review these word parts." example="Reviewed against the approved scroll family and suffix meaning." />
          <input
            className={`${input} mt-1`}
            value={payload.canonicalMorphology.reviewNotes}
            onChange={(event) =>
              change({
                canonicalMorphology: {
                  ...payload.canonicalMorphology,
                  reviewNotes: event.target.value,
                },
              })
            }
          />
        </label>
        <div className={actions}>
          <button
            type="button"
            className={button}
            onClick={() => builder.current?.close()}
          >
            Done
          </button>
          {saveButton("overview")}
        </div>
      </dialog>}
      <dialog
        ref={splitDialog}
        className="w-[min(900px,95vw)] max-h-[85vh] overflow-auto rounded-xl border border-[var(--border)] bg-white p-5 text-[color:var(--ink)] backdrop:bg-black/40"
      >
        {splitSkill && (
          <>
            <h2 className="mb-3 text-lg font-semibold">
              {name(splitSkill)} · learner cut
            </h2>
            <PartSequenceEditor
              id={`td-route-${splitSkill}-teachingSplitParts`}
              label="Activity parts and boundary"
              word={payload.displayWord}
              parts={
                routeContent(splitSkill)?.content.teachingSplitParts ??
                meaningPayload(splitSkill).canonicalMorphology.parts
              }
              joins={
                routeContent(splitSkill)?.content.teachingSplitJoins ??
                meaningPayload(splitSkill).canonicalMorphology.joins
              }
              affixMeanings={props.affixMeanings}
              onChange={(parts, joins) =>
                updateRoute(splitSkill, {
                  teachingSplitParts: parts,
                  teachingSplitJoins: joins,
                })
              }
            />
            <p className="mt-2 text-xs">
              Reviewed true morphology comes from Overview. This lesson cut is
              a separate teaching presentation.
            </p>
            <div className={actions}>
              <button
                type="button"
                className={button}
                onClick={() => splitDialog.current?.close()}
              >
                Return to lesson (not saved)
              </button>
              {saveButton(
                `lesson:${splitSkill}`,
                "Save and approve lesson details",
              )}
            </div>
          </>
        )}
      </dialog>
      <dialog
        ref={family}
        onClose={() => setFamilyOpen(false)}
        onSubmitCapture={event => {
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          if (submitter instanceof HTMLButtonElement && submitter.dataset.pendingLabel) {
            submitter.textContent = submitter.dataset.pendingLabel;
            submitter.setAttribute("aria-busy", "true");
          }
        }}
        className="w-[min(850px,95vw)] max-h-[85vh] overflow-auto rounded-xl border border-[var(--border)] bg-white p-5 text-[color:var(--ink)] backdrop:bg-black/40"
      >
        <div className="mb-4 grid gap-2 rounded border border-[var(--border)] p-3">
          <label className="grid gap-1 text-sm font-semibold" htmlFor="family-search">
            <span className="inline-flex items-center gap-1">Find an existing word family
              <FormatHint label="family search" format="Search by the approved free base or bound root spelling." example="scroll" />
            </span>
            <input id="family-search" type="search" autoComplete="off" value={familyQuery}
              onChange={event => {
                const value = event.target.value;
                setFamilyQuery(value);
                setFamilyMatches([]);
                setFamilySearchLimited(false);
                setFamilySearchError(false);
                setFamilySearchBusy(value.trim().length >= 2);
              }}
              placeholder="Type a base word or family name, e.g. ingredient"
              className="w-full rounded border border-[var(--border)] bg-white px-3 py-2 font-normal" />
          </label>
          <p className="text-xs text-[color:var(--mid)]">Searches approved dictionary base and root families. Type at least two letters; only matching results are loaded.</p>
          {selectedFamilyLabel && <p className="text-sm">Selected: <strong>{selectedFamilyLabel}</strong></p>}
          {familyQuery.trim().length >= 2 && <div role="status" className="text-sm">
            {familySearchBusy ? "Searching families…" : familySearchError ? "Family search could not load. Try again."
              : familyMatches.length === 0 ? "No matching approved families." : `${familyMatches.length} matching families`}
          </div>}
          {familyQuery.trim().length >= 2 && !familySearchBusy && familyMatches.length > 0 &&
            <ul className="max-h-48 overflow-auto rounded border border-[var(--border)]">
              {familyMatches.map((match) => <li key={`${match.kind}:${match.id}`}>
                <button type="button" className="w-full border-b border-[var(--border)] px-3 py-2 text-left text-sm hover:bg-rose-50"
                  onClick={() => {
                    setSelectedFamilyLabel(`${match.name} · ${match.baseKind === "bound_root" ? "root" : "base"} family`);
                    setSelectedFamily(match);
                    setFamilyQuery("");
                    setFamilyMatches([]);
                    setFamilySearchBusy(false);
                    setFamilySearchLimited(false);
                    void showFamilyReview(match.id);
                  }}>
                  <strong>{match.name}</strong> · {match.baseKind === "bound_root" ? "root family" : "base family"}
                </button>
              </li>)}
            </ul>}
          {familyQuery.trim().length >= 2 && familySearchLimited && <p className="text-xs">Refine the search to see further families.</p>}
          {selectedFamily && <button type="button" className="w-fit rounded border border-[var(--border)] px-3 py-2 text-sm font-semibold"
            onClick={useSelectedFamilyInOverview}>Use this {selectedFamily.baseKind === "bound_root" ? "root" : "base"} in Overview word parts</button>}
        </div>
        {familyLoading ? <p role="status">Loading family suggestions…</p> : familyReview}
        <div className={actions}>
          <button
            type="button"
            className={button}
            onClick={() => family.current?.close()}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
