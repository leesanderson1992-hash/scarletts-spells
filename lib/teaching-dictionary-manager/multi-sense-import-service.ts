import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import {reusablePluralWorkbookFacts} from './plural-workbook-authority';
import {createPluralWorkbookFamily} from './plural-family-resolution';
import {displayPluralWorkbookSaveMessage,isPluralWorkbookSkill,pluralWorkbookSaveMessage,type PluralWorkbookChoice} from './plural-workbook-contract';
import {loadSavedIrregularPluralLinks, savedIrregularPluralLinksEnabled} from './saved-irregular-plural-links';
import {savePluralChoice} from './plural-choices';
import {pluralDefinition} from '@/lib/adle/plurals/definition';
import type {DictionaryPronunciation} from './senses';
import {isIrregularPastSkill,type IrregularPastChoice} from './irregular-past-workbook';
import {preserveApprovedPastMeanings} from './irregular-past-authority';
import {saveIrregularPastChoice} from './irregular-past-choices';
import {isEdWorkbookSkill} from "./ed-workbook-contract";
import {saveEdWorkbookChoice} from './ed-workbook-choices';
import type {EdWorkbookChoice} from './ed-workbook-contract';
import {stageComparativeWorkbookDraft} from "./comparative-drafts";
import type {ComparativeWorkbookFacts} from "./comparative-workbook";
import { OUS_SKILL, parseOusMeaningActivity } from "./ous-meaning-activity";
import { saveOusMeaningChoice } from "./ous-meaning-choices";
import { supportingWorkbookAuthority, assertSupportingPartsPreserved } from "./supporting-workbook-authority";
import { DIA_PREFIX_SKILL } from "./dia-prefix";
import { saveDiaPrefixChoice } from "./prefix-lesson-choices";
import { SUPPORTING_ROW_OFFSET, workbookRowLabel } from "./workbook-row-reference";
import "server-only";
import { baseWordSkillForNewWork } from "@/lib/adle/base-word-skill-merge";

import { suffixSkillForNewWork } from "@/lib/adle/morphology/suffix-curriculum";
import {
  loadActivePrefixImportPayloads,
  prefixImportAlreadyActive,
} from "@/lib/teaching-dictionary-manager/prefix-import-continuity";
import { loadLessonRevalidationBundles } from "@/lib/teaching-dictionary-manager/lesson-revalidation-source";
import { canonicalPrefixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";
import { greekRootReferenceImportIssue } from "@/lib/teaching-dictionary-manager/greek-root-content-prefill";
import { isGreekRootReviewSkill } from "@/lib/teaching-dictionary-manager/greek-root-lesson-review";

import { rootOriginMatches } from "@/lib/teaching-dictionary-manager/root-workflow";
import { loadCanonicalLatinRootFacts } from "@/lib/adle/loaders/latin-root-canonical-loader";
import { isRootReviewSkill } from "@/lib/teaching-dictionary-manager/latin-root-review";
import { saveReviewedSchwaDivisions } from "@/lib/teaching-dictionary-manager/schwa-syllable-authority";
import {
  isSchwaWorkbookSkill,
  type SchwaWorkbookFacts,
} from "@/lib/teaching-dictionary-manager/weak-vowel-workbook";
import {
  stageSchwaWorkbookDraft,
  loadSchwaWorkbookQueue,
} from "@/lib/teaching-dictionary-manager/schwa-bulk-review";

import { isHomophoneReviewSkill } from "@/lib/teaching-dictionary-manager/homophone-review-contract";
import {
  isCompoundWorkbookSkill,
  type CompoundWorkbookFacts,
} from "@/lib/teaching-dictionary-manager/compound-workbook";
import { stageCompoundWorkbookDraft } from "@/lib/teaching-dictionary-manager/compound-workbook-draft";

import { loadReviewedMeaningBundles } from "@/lib/teaching-dictionary-manager/multi-sense-export";
import { semanticJson } from "@/lib/adle/inflection/semantic-json";
import {
  reviewedWorkbookAuthority,
  matchWorkbookIdentity,
  resumeWorkbookFamilies,
} from "@/lib/teaching-dictionary-manager/workbook-authority";

import { createHash, randomUUID } from "node:crypto";
import {
  workbookCheckpointId,
  workbookUploadBatch,
} from "@/lib/teaching-dictionary-manager/workbook-upload-checkpoint";
import { scheduleFamilyDependencyRecheck } from "@/lib/teaching-dictionary-manager/family-dependency-scheduling";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { MAX_DICTIONARY_CSV_BYTES } from "@/lib/teaching-dictionary-manager/csv";
import {
  WorkbookFamilyReviewError,
  approvedWorkbookFamily,
  createWorkbookFamily,
} from "@/lib/teaching-dictionary-manager/workbook-family-resolution";
import {
  readReviewWorkbook,
  type WorkbookFamilyTask,
  type WorkbookFamilyDecision,
} from "@/lib/teaching-dictionary-manager/review-workbook";
import { prepareReviewedCsv } from "@/lib/teaching-dictionary-manager/multi-sense-csv";
import {
  hasCandidateRule,
  isComparativeReviewSkill,
} from "@/lib/teaching-dictionary-manager/lesson-candidate";
import {
  routeForSkill,
  normaliseWord,
} from "@/lib/teaching-dictionary-manager/contracts";
import { loadLessonReadiness } from "@/lib/teaching-dictionary-manager/lesson-preflight";
import {
  canUpdateIngLesson,
  isStagingIngSkill,
  loadStagingIngWordReleaseStatuses,
} from "@/lib/teaching-dictionary-manager/ing-staging-release";
import { type SuffixWorkbookFacts } from "@/lib/teaching-dictionary-manager/able-ible-workbook";
import {isEdSoundSkill} from "@/lib/adle/ed-sounds/contracts";
import { ING_RULE_FOR_SKILL } from "@/lib/adle/ing/contracts";
import { saveIngWorkbookMetadata,workbookMetadataAnalysis } from "./ing-workbook-metadata";
import {
  isSuffixWorkbookPilot,
  isIdentifyBaseReview,
  specialistWorkbookRoute,
  supportsReviewWorkbook,
} from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import {
  stageAbleIbleWord,
  suffixWorkbookIssues,
} from "@/lib/teaching-dictionary-manager/able-ible-review";
import {
  NEGATIVE_PREFIX_SKILL,
  prefixWorkbookChoice,
  prefixWorkbookEnabled,
  prefixWorkbookFieldLabel,
  SUB_INTER_SUPER_PREFIX_SKILL,
} from "@/lib/teaching-dictionary-manager/prefix-workbook";
import { loadPrefixWorkbookQueue } from "@/lib/teaching-dictionary-manager/prefix-bulk-review";
import {
  prefixWorkbookDetails,
  stagePrefixWorkbookDraft,
} from "@/lib/teaching-dictionary-manager/prefix-workbook-draft";
import { saveBulkSkillApprovalsAsActor } from "./bulk-approval-service";

type ImportIssue = {
  word: string;
  rows: number[];
  wordId?: string;
  reason: string;
};
type LessonResult = {
  word: string;
  wordId: string;
  meaning: string;
  skillKey: string;
  approval:
    | "Approved"
    | "Already approved"
    | "Needs review"
    | "Ready to publish";
  release?: string;
  routeId?: string;
  draftId?: string;
};
export type MultiSenseImportState = {
  progress?: { offset: number; nextOffset: number; total: number };
  workbookSummary?: {
    fileName: string;
    meaningRows: number;
    selectedMeanings: number;
    selectedWords: number;
    supportingWords?: number;
    notImportedWords?: {
      word: string;
      rows: number[];
      needsSelection: boolean;
    }[];
  };
  lessons?: LessonResult[];
  familyTasks?: WorkbookFamilyTask[];
  conflicts?: ImportIssue[];
  uploadComplete?: boolean;
  words?: number;
  approved?: number;
  alreadyApproved?: number;
  issues?: ImportIssue[];
  error?: string;
  familyReviewHref?: string;
};

function importIssue(message: string) {
  if (message.includes("MULTI_SENSE_CSV_SOURCE_CHANGED"))
    return "The dictionary changed during this upload. Upload the workbook again to apply your reviewed facts.";
  if (message.includes("REVIEWED_CSV_WORD_EXISTS") || message.includes("23505"))
    return "This spelling already exists. Use its dictionary word ID and current export to update it.";
  if (message.includes("REVIEWED_CSV_IDENTITY_MISMATCH"))
    return "The dictionary word ID does not match this spelling. Use the ID from the word's export.";
  if (message.includes("MULTI_SENSE_CSV_EXISTING_SENSE_MISSING"))
    return "Keep every existing meaning ID. Download a fresh export to see the full list.";
  if (message.includes("MULTI_SENSE_CSV_APPROVED_WORD_REQUIRED"))
    return "Use an active, approved dictionary entry for this update.";
  if (message.includes("SENSE_FAMILY_"))
    return "Check that the family key, base or root part, and relationship match the approved family.";
  if (message.includes("SENSE_MORPHOLOGY_"))
    return "Check the word parts, joins and spelling changes against the spelling.";
  return "The word could not be saved. Check the sheet and retry.";
}

export function workbookBasePartOfSpeech(skill: string) {
  if(isPluralWorkbookSkill(skill))return null;
  if (
    isRootReviewSkill(skill) ||
    isIdentifyBaseReview(skill) ||
    isSchwaWorkbookSkill(skill) ||
    isCompoundWorkbookSkill(skill) ||
    isSuffixWorkbookPilot(skill) ||
    isComparativeReviewSkill(skill) ||
    skill === SUB_INTER_SUPER_PREFIX_SKILL
  )
    return null;
  return skill === NEGATIVE_PREFIX_SKILL ? "adjective" : "verb";
}

export async function importReviewedMultiSenseAsActor(
  actorId: string,
  form: FormData,
): Promise<MultiSenseImportState> {
  const actor = { id: actorId };
  let pronunciationVariants=new Map<string,DictionaryPronunciation[]>();
  let pastFacts=new Map<number,IrregularPastChoice>();
  let pluralFacts=new Map<number,PluralWorkbookChoice>();
  let preservedMeanings=new Map<string,{wordId:string;sourceRevision:string;senseIds:string[]}>();
  let edFacts=new Map<number,EdWorkbookChoice>();
  const workbook = form.get("review_workbook");
  const originalSkill = form.get("workbook_skill");
  const skill =
    typeof originalSkill === "string"
      ? baseWordSkillForNewWork(suffixSkillForNewWork(originalSkill))
      : originalSkill;
  if (workbook && !supportsReviewWorkbook(skill))
    return { error: "Workbook review is unavailable for this lesson." };
  const file = workbook ?? form.get("multi_sense_csv");
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > MAX_DICTIONARY_CSV_BYTES
  )
    return {
      error: workbook
        ? "Choose a workbook smaller than 4 MB."
        : "Choose a CSV smaller than 4 MB.",
    };
  const db = createServiceRoleClient();
  let batch: ReturnType<typeof workbookUploadBatch>;
  let fileHash: string | undefined;
  let familyTasks: WorkbookFamilyTask[] | undefined;
  let dictionaryDivisions = new Map<number, string>();
  let schwaFacts = new Map<number, SchwaWorkbookFacts>();
  let comparativeFacts = new Map<number, ComparativeWorkbookFacts>();
  let compoundFacts = new Map<number, CompoundWorkbookFacts>();
  let prefixMeanings = new Map<number, string>();
  let prefixOrigins = new Map<number, string>();
  let suffixFacts = new Map<number, SuffixWorkbookFacts>();
  let supportingRevisionRows = new Set<number>();
  let entries: ReturnType<typeof prepareReviewedCsv>;
  let workbookSummary: MultiSenseImportState["workbookSummary"];
  try {
    if (workbook && supportsReviewWorkbook(skill)) {
      batch = workbookUploadBatch(form);
      const bytes = await file.arrayBuffer();
      fileHash = batch
        ? createHash("sha256").update(new Uint8Array(bytes)).digest("hex")
        : undefined;
      const rawTarget = form.get("family_target_row");
      const targetRow =
        typeof rawTarget === "string" ? Number(rawTarget) : undefined;
      const rawDecisions = form.get("family_decisions");
      const decisions =
        typeof rawDecisions === "string"
          ? (JSON.parse(rawDecisions) as WorkbookFamilyDecision[])
          : [];
      if (
        (targetRow !== undefined &&
          (!Number.isSafeInteger(targetRow) || targetRow < 4)) ||
        !Array.isArray(decisions) ||
        decisions.length > 20 ||
        decisions.some(
          (item) =>
            !item ||
            !Number.isSafeInteger(item.row) ||
            item.row < 4 ||
            (typeof item.familyKey === "string") ===
              (typeof item.createSenseId === "string") ||
            (item.familyKey?.length ?? 0) > 200 ||
            (item.createSenseId?.length ?? 0) > 200,
        )
      )
        throw new Error("Choose a valid family decision.");
      const {
        csv,
        pronunciationVariants:workbookPronunciationVariants,
        pastFacts:workbookPastFacts,preservedMeanings:workbookPreservedMeanings,
        pluralFacts:workbookPluralFacts,
        edFacts:workbookEdFacts,
        rowNumbers,
        pendingFamilies,
        reviewSummary,
        dictionaryDivisions: workbookDivisions,
        schwaFacts: workbookSchwaFacts,
        compoundFacts: workbookCompoundFacts,
        comparativeFacts: workbookComparativeFacts,
        suffixFacts: workbookSuffixFacts,
        prefixMeanings: workbookPrefixMeanings,
        prefixOrigins: workbookPrefixOrigins,
        supportingRevisionRows: workbookSupportingRevisionRows,
      } = await readReviewWorkbook(bytes, skill, {
        targetRow,
        sourceCacheKey: actor.id + ":" + resolveAdleRouteActivationEnvironment(),
        decisions,
        batch,
        reuseSavedPluralRelationship: savedIrregularPluralLinksEnabled(skill) ? async (wordId, senseId, choice) => {
          const links = await loadSavedIrregularPluralLinks(db, [wordId], skill);
          return links.filter(link => link.sense_id === senseId
            && link.base === choice.plural_teaching_base.toLocaleLowerCase('en-GB')
            && link.base_sense_id === choice.plural_base_sense).length === 1;
        } : undefined,
        resolve: async (base, decision, context) => {
          if (isRootReviewSkill(skill)) {
            if (decision.createSenseId)
              throw new Error("Choose an existing approved root family.");
            const facts = await loadCanonicalLatinRootFacts(
              db,
              [decision.familyKey ?? ""],
              skill,
            );
            const family = facts.families.find(
              (f) =>
                f.root === base &&
                f.reviewStatus === "approved" &&
                rootOriginMatches(f.origin, skill),
            );
            return family
              ? {
                  key: family.familyKey,
                  base: family.root,
                  meaning: family.meaning,
                  partOfSpeech: "root",
                  kind: "bound_root" as const,
                }
              : null;
          }
          if(isPluralWorkbookSkill(skill)&&decision.createSenseId)return createPluralWorkbookFamily(db,actor.id,base,decision.createSenseId);
          return decision.createSenseId
            ? createWorkbookFamily(
                db,
                actor.id,
                base,
                decision.createSenseId,
                workbookBasePartOfSpeech(skill),
              )
            : approvedWorkbookFamily(db, decision.familyKey ?? "", true, context);
        },
      });
      pronunciationVariants=workbookPronunciationVariants;
      pastFacts=workbookPastFacts;preservedMeanings=workbookPreservedMeanings;
      pluralFacts=workbookPluralFacts;
      edFacts=workbookEdFacts;
      supportingRevisionRows = workbookSupportingRevisionRows;
      dictionaryDivisions = workbookDivisions;
      workbookSummary = { fileName: file.name.slice(0, 120), ...reviewSummary };
      supportingRevisionRows = workbookSupportingRevisionRows;
      dictionaryDivisions = workbookDivisions;
      schwaFacts = workbookSchwaFacts;
      compoundFacts = workbookCompoundFacts;
      comparativeFacts = workbookComparativeFacts;
      suffixFacts = workbookSuffixFacts;
      prefixMeanings = workbookPrefixMeanings;
      prefixOrigins = workbookPrefixOrigins;
      familyTasks = pendingFamilies;
      entries = !rowNumbers.length
        ? []
        : prepareReviewedCsv(csv).map((entry) => {
            const rows = entry.rows.map((row) => rowNumbers[row - 2]);
            if (entry.bundle) return { ...entry, rows };
            return {
              ...entry,
              rows,
              error: entry.error.replace(
                /^Row (\d+):/u,
                (_, row) => `${workbookRowLabel(rowNumbers[Number(row) - 2])}:`,
              ),
            };
          });
    } else entries = prepareReviewedCsv(await file.text());
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "The sheet format is invalid.",
      ...(error instanceof WorkbookFamilyReviewError ? {familyReviewHref:error.reviewHref} : {}),
    };
  }
  entries = entries.map((entry) =>
    entry.bundle
      ? {
          ...entry,
          bundle: {
            ...entry.bundle,
            analyses: entry.bundle.analyses.map((analysis) => ({
              ...analysis,
              requestedSkillKeys: [
                ...new Set(
                  analysis.requestedSkillKeys.map(suffixSkillForNewWork),
                ),
              ],
            })),
          },
        }
      : entry,
  );
  const issues: ImportIssue[] = [];
  const conflicts: ImportIssue[] = [];
  const lessons: LessonResult[] = [];
  let words = 0;
  let completedWords = 0;
  let approved = 0;
  let alreadyApproved = 0;
  const changedWords = new Set<string>();
  const batchStarted = Date.now();
  let attemptedWords = 0;
  const attemptedRows = new Set<number>();
  const activePrefixImports = new Map<
    string,
    ReturnType<typeof loadActivePrefixImportPayloads>
  >();
  for (const entry of entries) {
    if (batch && attemptedWords && Date.now() - batchStarted > 20_000) break;
    attemptedWords += 1;
    const { word, rows, error } = entry;
    for (const row of rows) attemptedRows.add(row);
    try {
      const dictionaryOnly = Boolean(workbook && rows.every(row => row > SUPPORTING_ROW_OFFSET));
      const reviewedSupportRevision=dictionaryOnly && rows.some(row=>supportingRevisionRows.has(row));
      const referenceIssue =
        workbook && !dictionaryOnly && isGreekRootReviewSkill(skill)
          ? greekRootReferenceImportIssue(word)
          : null;
      if (referenceIssue) {
        issues.push({ word, rows, reason: referenceIssue });
        continue;
      }
      let bundle = entry.bundle;
      if (!bundle) {
        issues.push({ word, rows, reason: error ?? "Check the word facts." });
        continue;
      }
      const checkpointId =
        batch && fileHash && typeof skill === "string"
          ? workbookCheckpointId(actor.id, fileHash, skill, normaliseWord(word))
          : undefined;
      const checkpoint = checkpointId
        ? await db
            .from("teaching_dictionary_workbook_checkpoints")
            .select("canonical_word_id,completed_result,created_at")
            .eq("request_id", checkpointId)
            .eq("reviewed_by", actor.id)
            .maybeSingle()
        : null;
      if (checkpoint?.error)
        throw new Error(
          "Could not read the upload checkpoint. Saved facts are retained; retry this batch.",
        );
      if (checkpoint?.data?.completed_result) {
        const saved = checkpoint.data.completed_result as MultiSenseImportState;
        words += saved.words ?? 0;
        approved += saved.approved ?? 0;
        alreadyApproved += saved.alreadyApproved ?? 0;
        lessons.push(...(saved.lessons ?? []).map(lesson => ({
          ...lesson,
          release: displayPluralWorkbookSaveMessage(lesson.skillKey, lesson.release),
        })));
        issues.push(...(saved.issues ?? []));
        conflicts.push(...(saved.conflicts ?? []));
        familyTasks = familyTasks?.filter((task) => !rows.includes(task.row));
        completedWords += 1;
        continue;
      }
      const lessonStart = lessons.length,
        issueStart = issues.length,
        conflictStart = conflicts.length;
      const approvedStart = approved,
        alreadyApprovedStart = alreadyApproved;
      if (checkpoint?.data) {
        // Facts already committed, possibly before a lost response. Resume only
        // lesson preparation from CURRENT facts, never replay the older workbook.
        let [current] = await loadReviewedMeaningBundles(db, [
          checkpoint.data.canonical_word_id,
        ]);
        // A bounded retry reuses saved shared facts, but must still commit an
        // explicit family choice made after those facts were checkpointed.
        if (isComparativeReviewSkill(skill) && current) {
          for (const choice of bundle.analyses.filter(a=>a.familyKey)) {
            const saved=current.analyses.find(a=>a.senseId===choice.senseId);
            if (!saved || semanticJson({parts:saved.parts,joins:saved.joins,transformations:saved.transformations}) !== semanticJson({parts:choice.parts,joins:choice.joins,transformations:choice.transformations}))
              throw new Error("The saved word parts changed. Re-export before resolving its family.");
            if (saved.familyKey === choice.familyKey && saved.relationshipKind === choice.relationshipKind) continue;
            if (saved.familyKey && saved.familyKey !== choice.familyKey) throw new Error("A different family was saved. Review the current family choice.");
            const morphology=await db.from("teaching_dictionary_current_sense_morphology").select("id").eq("canonical_word_id",current.wordId).eq("sense_id",choice.senseId).single();
            if(morphology.error)throw new Error("Could not verify the saved word parts.");
            const linked=await db.rpc("review_teaching_dictionary_sense_family_membership",{p_request_id:workbookCheckpointId(actor.id,fileHash!,`${skill}:family:${choice.senseId}`,`${current.wordId}:${choice.familyKey}`),p_word_id:current.wordId,p_sense_id:choice.senseId,p_sense_morphology_id:morphology.data.id,p_family_key:choice.familyKey,p_component_part_id:choice.componentPartId,p_relationship_kind:choice.relationshipKind,p_action:"approve",p_actor:actor.id,p_source_reference:"Resumed comparison workbook family choice"});
            if(linked.error)throw new Error("Could not save the family choice. Retry the original workbook.");
          }
          [current]=await loadReviewedMeaningBundles(db,[current.wordId]);
        }
        if (!current)
          throw new Error(
            "The saved Dictionary review is unavailable. Retry from Bulk review.",
          );
        const requested = new Map(
          bundle.analyses.map((analysis) => [
            analysis.senseId,
            analysis.requestedSkillKeys,
          ]),
        );
        bundle = {
          ...current,
          analyses: current.analyses.map((analysis) => ({
            ...analysis,
            requestedSkillKeys: requested.get(analysis.senseId) ?? [],
          })),
        };
        if (isSuffixWorkbookPilot(skill)) {
          const [word, metadata] = await Promise.all([
            db
              .from("canonical_teaching_dictionary_words")
              .select("age_band,frequency_band,complexity_band")
              .eq("id", bundle.wordId)
              .single(),
            db
              .from("canonical_teaching_dictionary_word_metadata")
              .select("has_schwa,created_at")
              .eq("canonical_word_id", bundle.wordId)
              .eq("row_status", "active")
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle(),
          ]);
          if (word.error || metadata.error)
            throw new Error(
              "Could not load the saved word facts. Retry to resume.",
            );
          // Workbook bands remain the reviewed input until publication. A later
          // approved metadata revision takes precedence over this interrupted file.
          if (
            metadata.data &&
            new Date(metadata.data.created_at) >
              new Date(checkpoint.data.created_at) &&
            word.data.age_band &&
            word.data.frequency_band &&
            word.data.complexity_band
          )
            for (const row of rows)
              suffixFacts.set(row, {
                ...word.data,
                has_schwa: metadata.data.has_schwa ? "Yes" : "No",
              });
        }
      }
      if (workbook && !bundle.wordId) {
        const match = await db
          .from("canonical_teaching_dictionary_words")
          .select("id,normalised_word,dialect_code,row_status")
          .eq("normalised_word", normaliseWord(bundle.displayWord))
          .eq("dialect_code", "en-GB")
          .eq("row_status", "active")
          .maybeSingle();
        if (match.error) {
          issues.push({
            word,
            rows,
            reason:
              "Could not match this spelling to its saved review. Retry the upload.",
          });
          continue;
        }
        bundle = matchWorkbookIdentity(bundle, match.data);
      }
      if (workbook && isSuffixWorkbookPilot(skill)) {
        const blockers = bundle.analyses.flatMap((analysis, index) =>
          analysis.requestedSkillKeys.length
            ? suffixWorkbookIssues(suffixFacts.get(rows[index]))
            : [],
        );
        if (blockers.length) {
          issues.push({ word, rows, reason: [...new Set(blockers)].join(" ") });
          continue;
        }
      }
      if (workbook && (isIrregularPastSkill(skill)||isPluralWorkbookSkill(skill)) && bundle.wordId) {
        const [current] = await loadReviewedMeaningBundles(db, [bundle.wordId]);
        bundle = preserveApprovedPastMeanings(bundle, current, preservedMeanings.get(bundle.displayWord.toLowerCase()));
      }
      if (
        workbook && !dictionaryOnly &&
        (isCompoundWorkbookSkill(skill) || isRootReviewSkill(skill)) &&
        bundle.wordId
      ) {
        const [current] = await loadReviewedMeaningBundles(db, [bundle.wordId]);
        const links = await reviewedSpellingFamilyMemberships(db, { wordIds: [bundle.wordId] })
          .select("sense_id,component_part_id")
          .eq("canonical_word_id", bundle.wordId);
        if (links.error) {
          issues.push({
            word,
            rows,
            reason: "Could not verify existing component family links.",
          });
          continue;
        }
        const changedMultipleFamilies = bundle.analyses.some((analysis) => {
          const prior = current?.analyses.find(
            (row) => row.senseId === analysis.senseId,
          );
          const count = links.data.filter(
            (link) => link.sense_id === analysis.senseId,
          ).length;
          if (
            count < 2 &&
            !(
              isRootReviewSkill(skill) &&
              count > 0 &&
              prior?.parts.some((part) => part.kind === "base")
            )
          )
            return false;

          return (
            !prior ||
            semanticJson(prior.parts) !== semanticJson(analysis.parts) ||
            semanticJson(prior.joins) !== semanticJson(analysis.joins) ||
            semanticJson(prior.transformations) !==
              semanticJson(analysis.transformations)
          );
        });
        if (changedMultipleFamilies) {
          issues.push({
            word,
            rows,
            reason:
              "This meaning already has reviewed family links. Review changed parts on its word page first so those links are preserved.",
          });
          continue;
        }
      }
      if(workbook && isIrregularPastSkill(skill)){
        const variants=pronunciationVariants.get(bundle.displayWord.toLowerCase())??[];
        for(const variant of variants){const saved=bundle.senseSet.pronunciations.find(p=>p.id===variant.id);if(saved&&semanticJson(saved)!==semanticJson(variant))throw Error('A pronunciation variant conflicts with a teaching pronunciation.');if(!saved)bundle.senseSet.pronunciations.push(variant);}
      }
      // The admin-reviewed workbook is the new authority. Rebase onto the current
      // revision, then let the transaction validate facts and catch concurrent edits.
      let replacedFields: string[] = [];
      let reuseSupporting = false;
      let reuseEdFacts = false;
      if (workbook && bundle.wordId) {
        const [current] = await loadReviewedMeaningBundles(db, [bundle.wordId]);
        if (dictionaryOnly && current && !reviewedSupportRevision) for (const row of rows) dictionaryDivisions.delete(row);
        if (dictionaryOnly && !current && !reviewedSupportRevision) {
          const stored = await db.from("canonical_teaching_dictionary_word_morphology").select("morphology_parts")
            .eq("canonical_word_id", bundle.wordId).eq("row_status", "active")
            .eq("review_status", "approved_for_first_exposure").eq("analysis_status", "approved").maybeSingle();
          if (stored.error) throw new Error("Could not verify the supporting entry's existing approved parts.");
          if (stored.data) assertSupportingPartsPreserved(bundle, stored.data.morphology_parts);
        }
        const pending = (familyTasks ?? []).filter((task) =>
          rows.includes(task.row),
        );
        if (pending.length && current) {
          const keys = [
            ...new Set(
              current.analyses
                .filter((analysis) =>
                  pending.some((task) => task.senseId === analysis.senseId),
                )
                .map((analysis) => analysis.familyKey)
                .filter((key): key is string => Boolean(key)),
            ),
          ];
          const approvedFamilies = await Promise.all(
            keys.map((key) => approvedWorkbookFamily(db, key, true)),
          );
          const resumed = resumeWorkbookFamilies(
            bundle,
            current,
            new Set(
              pending
                .map((task) => task.senseId)
                .filter((id): id is string => Boolean(id)),
            ),
            new Set(
              approvedFamilies.filter(Boolean).map((family) => family!.key),
            ),
          );
          bundle = resumed.bundle;
          familyTasks = familyTasks?.filter(
            (task) =>
              !rows.includes(task.row) ||
              !task.senseId ||
              !resumed.resolvedSenseIds.has(task.senseId),
          );
        }
        if (!checkpoint?.data) {
          const support = dictionaryOnly ? supportingWorkbookAuthority(bundle, current, reviewedSupportRevision) : undefined;
          if (support) { bundle = support.bundle; reuseSupporting = !support.addsFacts; }
          const authority = reviewedWorkbookAuthority(bundle, current);
          bundle = authority.bundle;
          replacedFields = authority.replacedFields;
          const pluralReuse=workbook&&isPluralWorkbookSkill(skill)&&!dictionaryOnly?reusablePluralWorkbookFacts(bundle,current,replacedFields,(skill==='D4_INF_PLURALS_IES'||skill==='D4_INF_PLURALS_VES'||skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')):null;
          if(pluralReuse){bundle=pluralReuse;replacedFields=[];}
          else if(workbook&&isPluralWorkbookSkill(skill)&&!dictionaryOnly&&current&&replacedFields.length&&replacedFields.every(field=>field==='family links'))
            throw Error('The approved meaning and parts are unchanged. Review the different family/component explicitly in Family assignment or on the word page; shared facts have not been reapproved.');
          // Connecting an approved meaning or changing only lesson choices is
          // not another canonical review. Native lesson saves are idempotent;
          // retries may repeat those saves without replaying shared facts.
          reuseEdFacts = (isEdWorkbookSkill(skill)||isIrregularPastSkill(skill)||isPluralWorkbookSkill(skill)) && !dictionaryOnly && !!current
            && replacedFields.length === 0;
        }
      }
      const waiting = (familyTasks ?? []).filter((task) =>
        rows.includes(task.row),
      );
      const wordSkill=isEdSoundSkill(skill)?bundle.analyses.flatMap(a=>a.requestedSkillKeys).find(isEdSoundSkill)??skill:skill;
      const importFacts = {
        p_request_id: checkpointId ?? randomUUID(),
        p_word_id: bundle.wordId || null,
        p_display_word: bundle.displayWord,
        p_expected_reviewed_at: bundle.sourceSenseReviewedAt,
        p_sense_set: bundle.senseSet,
        p_analyses: bundle.analyses,
        p_actor: actor.id,
        p_source_reference: `Admin reviewed ${workbook ? "workbook" : "CSV"}: ${file.name.slice(0, 120)}${
          replacedFields.length
            ? `; workbook superseded ${replacedFields.join(", ")}`
            : ""
        }`,
      };
      const divisions = rows
        .map(
          (row) =>
            dictionaryDivisions.get(row) ??
            schwaFacts.get(row)?.written_syllable_breakdown,
        )
        .filter(Boolean) as string[];
      if (new Set(divisions).size > 1) {
        issues.push({
          word,
          rows,
          reason:
            "Use the same Dictionary spoken syllable divisions for all meanings of this spelling.",
        });
        continue;
      }
      const applied = reuseSupporting || reuseEdFacts ? { data: bundle.wordId, error: null } : checkpoint?.data
        ? { data: checkpoint.data.canonical_word_id, error: null }
        : workbook
          ? await db.rpc(
              checkpointId
                ? "save_teaching_dictionary_workbook_checkpoint"
                : "import_teaching_dictionary_partial_review",
              {
                ...importFacts,
                ...(checkpointId
                  ? {
                      p_file_hash: fileHash,
                      p_word_key: normaliseWord(word),
                      p_divisions: divisions[0] ?? "",
                    }
                  : {}),
                p_environment: resolveAdleRouteActivationEnvironment(),
                p_skill: wordSkill,
                p_dependencies: (isPluralWorkbookSkill(skill)?[]:waiting).map((task) => ({
                  senseId: task.senseId,
                  componentPartId: task.componentPartId,
                  context: {
                    prefixMeaning: prefixMeanings.get(task.row),
                    prefixOriginExplanation: prefixOrigins.get(task.row),
                    suffixFacts: suffixFacts.get(task.row),
                    compoundFacts: compoundFacts.get(task.row),
                    comparativeFacts: comparativeFacts.get(task.row),
                    schwaFacts: schwaFacts.get(task.row),
                    edFacts:edFacts.get(task.row),
                  },
                })),
              },
            )
          : await db.rpc(
              "import_reviewed_teaching_dictionary_word",
              importFacts,
            );
      if (applied.error || typeof applied.data !== "string") {
        issues.push({
          word,
          rows,
          reason: importIssue(
            applied.error?.code === "23505"
              ? "23505"
              : (applied.error?.message ?? ""),
          ),
        });
        continue;
      }
      words += 1;
      const wordId = applied.data;
      if (!checkpoint?.data && !reuseSupporting && !reuseEdFacts) changedWords.add(wordId);
      if (workbook && (!checkpointId || reviewedSupportRevision && reuseSupporting) && (!reuseSupporting || reviewedSupportRevision)) {
        if (new Set(divisions).size > 1) {
          issues.push({
            word,
            wordId,
            rows,
            reason:
              "Use the same Dictionary spoken syllable divisions for all meanings of this spelling.",
          });
          continue;
        }
        if (divisions[0])
          try {
            await saveReviewedSchwaDivisions(
              db,
              bundle.displayWord,
              wordId,
              divisions[0],
              actor.id,
            );
          } catch (error) {
            issues.push({
              word,
              wordId,
              rows,
              reason:
                error instanceof Error
                  ? error.message
                  : "Could not save spoken syllable divisions.",
            });
            continue;
          }
      }
      if(workbook && typeof skill === "string" && (skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(skill) || isIrregularPastSkill(skill) || isPluralWorkbookSkill(skill)) && (!reuseSupporting || reviewedSupportRevision)){
        const selected=workbookMetadataAnalysis(bundle,skill);
        if(selected)try{await saveIngWorkbookMetadata(db,actor.id,{...bundle,wordId},selected.senseId,suffixFacts.get(rows[bundle.senseSet.senses.findIndex(s=>s.id===selected.senseId)]),isPluralWorkbookSkill(skill)?(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'?"-irregular-plural":skill==='D4_INF_PLURALS_VES'?"-ves":skill==='D4_INF_PLURALS_IES'?"-ies":skill==='D4_INF_PLURALS_ES'?"-es":"-s"):isEdWorkbookSkill(skill)||isIrregularPastSkill(skill)?"-ed":"-ing",(isIrregularPastSkill(skill)||isPluralWorkbookSkill(skill))&&reuseEdFacts?divisions[0]:undefined);}
        catch(error){issues.push({word,wordId,rows,reason:error instanceof Error?error.message:"Could not save -ing Dictionary metadata."});continue;}
      }
      if(workbook && (skill==='D4_INF_PLURALS_IES'||skill==='D4_INF_PLURALS_VES'||skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')){
        const memberships=bundle.analyses.flatMap(a=>(a.familyLinks??[]).map(link=>({senseId:a.senseId,...link})));
        if(memberships.length){
          const [saved]=await loadReviewedMeaningBundles(db,[wordId]);
          const linked=saved?await db.rpc(`review_plural_${pluralDefinition(skill).ending}_component_memberships_v1`,{p_word:wordId,p_revision:saved.sourceSenseReviewedAt,p_memberships:memberships,p_actor:actor.id,p_environment:resolveAdleRouteActivationEnvironment()}):null;
          if(!linked||linked.error){issues.push({word,wordId,rows,reason:linked?.error?.message??'Could not verify the current component families. Retry this row.'});continue;}
        }
      }
        if(workbook && isIrregularPastSkill(skill)){
        for(const [index,sense] of bundle.senseSet.senses.entries())if(pastFacts.get(rows[index])?.past_family_action==='Create family from this meaning'){
          try{await createWorkbookFamily(db,actor.id,bundle.displayWord.toLowerCase(),sense.id,null);}
          catch(error){issues.push({word,wordId,rows:[rows[index]],reason:error instanceof Error?error.message:'Could not create the reviewed base family.'});}
        }
      }
      if(workbook&&isPluralWorkbookSkill(skill)&&waiting.length){
        try{
          const [saved]=await loadReviewedMeaningBundles(db,[wordId]);if(!saved)throw Error('The approved family source could not be read back.');
          const result=await db.rpc(`record_plural_${pluralDefinition(skill).ending}_workbook_family_dependencies_v2`,{p_environment:resolveAdleRouteActivationEnvironment(),p_word:wordId,p_expected_reviewed_at:saved.sourceSenseReviewedAt,p_file_hash:fileHash??createHash('sha256').update(new Uint8Array(await file.arrayBuffer())).digest('hex'),p_actor:actor.id,
            p_dependencies:waiting.map(task=>({senseId:task.senseId,componentPartId:task.componentPartId,context:{dictionaryOnly:dictionaryOnly||!pluralFacts.has(task.row),pluralFacts:pluralFacts.get(task.row)}}))});
          if(result.error)throw Error(result.error.message);
        }catch(error){issues.push({word,wordId,rows,reason:error instanceof Error?error.message:'The family review could not be saved. Retry this workbook.'});}
      }
      completedWords += 1;
      if (workbook && waiting.length) {
        const synced = await db.rpc("sync_dictionary_family_components", {
          p_environment: resolveAdleRouteActivationEnvironment(),
          p_word: wordId,
          p_skill: wordSkill,
        });
        if (synced.error)
          issues.push({
            word,
            wordId,
            rows,
            reason:
              "Reviewed facts are saved. Refresh Family assignment to recheck the remaining components.",
          });
        if (waiting.length > 1)
          scheduleFamilyDependencyRecheck(undefined, wordId);
      }
      if (replacedFields.length)
        conflicts.push({
          word,
          rows,
          wordId,
          reason: `Workbook accepted as the new authority for ${replacedFields.join(", ")}.`,
        });
      for (const [index, analysis] of bundle.analyses.entries()) {
        for (const skillKey of analysis.requestedSkillKeys) {
          const lesson: LessonResult = {
            word,
            wordId,
            skillKey,
            meaning: bundle.senseSet.senses[index].definition,
            approval: "Needs review",
            routeId: routeForSkill(skillKey)?.routeId,
          };
          lessons.push(lesson);
          if (workbook && skillKey === DIA_PREFIX_SKILL) {
            try {
              await saveDiaPrefixChoice(db, actor.id, wordId, analysis.senseId,
                prefixMeanings.get(rows[index]) ?? "", prefixOrigins.get(rows[index]));
            } catch (error) {
              const reason = error instanceof Error ? error.message : "Retry the prefix teaching choices.";
              lesson.release = reason; issues.push({ word, wordId, rows: [rows[index]], reason });
              continue;
            }
          }
          // Save this decision before family checks. A blocked word can resume
          // without re-uploading or approving shared facts again.
          if (workbook && skillKey === OUS_SKILL) {
            const facts = suffixFacts.get(rows[index]);
            if (parseOusMeaningActivity(facts?.meaning_activity)) try {
              await saveOusMeaningChoice(db, actor.id, { wordId, senseId: analysis.senseId,
                activity: facts!.meaning_activity, expectedRevision: facts!.meaning_activity_revision });
            } catch (error) {
              const reason = error instanceof Error ? error.message : "Resolve the meaning activity in Bulk review.";
              lesson.release = reason; issues.push({ word, wordId, rows: [rows[index]], reason });
              continue;
            }
          }
          if(workbook && isPluralWorkbookSkill(skillKey)){
            if(waiting.some(task=>task.senseId===analysis.senseId)){lesson.release='Reviewed facts saved. Resolve the pending family connection, then publish ready words.';continue;}
            try{
              const [current]=await loadReviewedMeaningBundles(db,[wordId]);
              if(!current)throw Error('The reviewed plural meaning could not be read back.');
              await savePluralChoice(db,actor.id,current,analysis.senseId,pluralFacts.get(rows[index]),skillKey);
              const assigned=await saveBulkSkillApprovalsAsActor({microSkillKey:skillKey,applyWordIds:[wordId],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[wordId]:analysis.senseId},requestId:randomUUID(),sourceKind:'teaching_dictionary_import',workbookReadback:true,allowReassignment:false},actor.id);
              if(!assigned.ok)throw Error(assigned.blocked[0]?.reason??assigned.error??'Resolve the word assignment before Publish.');
              approved+=assigned.approvedCount;alreadyApproved+=assigned.alreadyAssignedCount;
              lesson.approval = 'Ready to publish';
              lesson.release = pluralWorkbookSaveMessage(skillKey);
            }catch(error){issues.push({word,wordId,rows:[rows[index]],reason:error instanceof Error?error.message:'Review the singular/plural connection.'});}
            continue;
          }
          if(workbook && isIrregularPastSkill(skillKey)){
            try{const [current]=await loadReviewedMeaningBundles(db,[wordId]);if(!current)throw Error('The reviewed past meaning could not be read back.');await saveIrregularPastChoice(db,actor.id,current,analysis.senseId,pastFacts.get(rows[index]));const assigned=await saveBulkSkillApprovalsAsActor({microSkillKey:skillKey,applyWordIds:[wordId],excludeWordIds:[],clearWordIds:[],deassignWordIds:[],senseIds:{[wordId]:analysis.senseId},requestId:randomUUID(),sourceKind:'teaching_dictionary_import',workbookReadback:true,allowReassignment:false},actor.id);if(!assigned.ok)throw Error(assigned.blocked[0]?.reason??assigned.error??'Resolve the word assignment before Publish.');approved+=assigned.approvedCount;alreadyApproved+=assigned.alreadyAssignedCount;lesson.approval='Ready to publish';lesson.release='Reviewed irregular past facts and choices saved. Publish the ready roster from Preview.';}
            catch(error){issues.push({word,wordId,rows:[rows[index]],reason:error instanceof Error?error.message:'Review the irregular past choices.'});}
            continue;
          }
          if(workbook && isEdWorkbookSkill(skillKey)){
            try{const [current]=await loadReviewedMeaningBundles(db,[wordId]);if(!current)throw Error('The reviewed -ed meaning could not be read back.');await saveEdWorkbookChoice(db,actor.id,current,skillKey,analysis.senseId,edFacts.get(rows[index])??{ed_teaching_base:'',ed_base_sense:'',ed_grammatical_function:'Use canonical context'});}
            catch(error){const reason=error instanceof Error?error.message:'Review the -ed lesson choices.';issues.push({word,wordId,rows:[rows[index]],reason});continue;}
          }
          if (
            !isSchwaWorkbookSkill(skillKey) &&
            waiting.some((task) => task.senseId === analysis.senseId)
          ) {
            lesson.release =
              "Reviewed facts saved. Waiting for the family; this review can be resumed after leaving the page.";
            continue;
          }
          const prefix = `${skillKey} · ${bundle.senseSet.senses[index].definition}`;
          const report = (reason: string) =>
            issues.push({
              word,
              wordId,
              rows: [rows[index]],
              reason: `${prefix}: ${reason}`,
            });
          if (workbook && isSchwaWorkbookSkill(skillKey)) {
            try {
              lesson.draftId = await stageSchwaWorkbookDraft(
                db,
                actor.id,
                { ...bundle, wordId },
                skillKey,
                analysis.senseId,
                schwaFacts.get(rows[index])!,
                { reviewWrittenDivisions: !checkpoint?.data },
              );
              const [review] = await loadSchwaWorkbookQueue(db, skillKey, [
                wordId,
              ]);
              lesson.approval =
                review && !review.blockers.length
                  ? "Ready to publish"
                  : "Needs review";
              lesson.release =
                review?.blockers.join(" ") ||
                "Reviewed Dictionary facts saved. Publish from Preview.";
            } catch (error) {
              report(
                error instanceof Error
                  ? error.message
                  : "Could not save the Schwa review.",
              );
            }
            continue;
          }
          if (workbook && isIdentifyBaseReview(skillKey)) {
            lesson.release = "Check and publish from the preview step";
            continue;
          }
          const prefixMeaning = prefixMeanings.get(rows[index]);
          if (prefixMeaning && prefixWorkbookEnabled(skillKey)) {
            try {
              const details = prefixWorkbookDetails(
                suffixFacts.get(rows[index]),
              );
              if (canonicalPrefixRevalidationEnabled(skillKey)) {
                if (!activePrefixImports.has(skillKey))
                  activePrefixImports.set(
                    skillKey,
                    loadActivePrefixImportPayloads(db, skillKey),
                  );
                const active = await activePrefixImports.get(skillKey)!;
                const published = active.get(wordId);
                if (published) {
                  const [current] = await loadLessonRevalidationBundles(db, [
                    wordId,
                  ]);
                  if (
                    prefixImportAlreadyActive(
                      current,
                      skillKey,
                      analysis.senseId,
                      published,
                      details,
                    )
                  ) {
                    lesson.approval = "Already approved";
                    lesson.release = "Active";
                    alreadyApproved += 1;
                    continue;
                  }
                }
              }
              lesson.draftId = await stagePrefixWorkbookDraft(
                db,
                actor.id,
                { ...bundle, wordId },
                skillKey,
                analysis.senseId,
                prefixMeaning,
                details,
              );
              const label = prefixWorkbookChoice(
                skillKey,
                prefixMeaning,
              )?.label;
              const [row] = await loadPrefixWorkbookQueue(db, skillKey, [
                wordId,
              ]);
              lesson.approval =
                row && !row.blockers.length
                  ? "Ready to publish"
                  : "Needs review";
              lesson.release =
                row && !row.blockers.length
                  ? `Ready to publish · ${label}`
                  : `Complete missing facts in Preview · ${label}`;
            } catch (error) {
              report(
                error instanceof Error
                  ? error.message
                  : "Could not save the prefix lesson draft.",
              );
              lesson.release = `${prefixWorkbookFieldLabel(skillKey)} needs review`;
            }
            continue;
          }
          if (workbook && isCompoundWorkbookSkill(skillKey)) {
            try {
              lesson.draftId = await stageCompoundWorkbookDraft(
                db,
                actor.id,
                { ...bundle, wordId },
                skillKey,
                analysis.senseId,
                compoundFacts.get(rows[index]) ?? {
                  componentToWholeRelationship: "",
                },
                suffixFacts.get(rows[index]),
              );
              lesson.release =
                "Saved Dictionary facts. Check and publish the compound from Preview.";
            } catch (error) {
              report(
                error instanceof Error
                  ? error.message
                  : "Could not save the compound lesson draft.",
              );
            }
            continue;
          }
          if (workbook && isComparativeReviewSkill(skillKey)) {
            try {
              const [current] = await loadReviewedMeaningBundles(db, [wordId]);
              if (!current) throw new Error("The reviewed Dictionary meaning is unavailable.");
              lesson.draftId = await stageComparativeWorkbookDraft(db, actor.id, current, skillKey, analysis.senseId,
                comparativeFacts.get(rows[index]) ?? {comparison_base:"",comparison_base_sense:"",comparison_eligibility:"",comparison_paired_sentence:""}, suffixFacts.get(rows[index]));
              lesson.release = "Saved Dictionary facts and comparison choices. Publish the complete adjective family from Preview.";
            } catch(error) { report(error instanceof Error ? error.message : "Could not save the comparison choices."); }
            continue;
          }
          if (
            workbook &&
            specialistWorkbookRoute(skillKey) &&
            !hasCandidateRule(skillKey) &&
            !isRootReviewSkill(skillKey)
          ) {
            lesson.release =
              "Review the lesson’s publication requirements in Preview";
            continue;
          }
          if (!hasCandidateRule(skillKey) && !isRootReviewSkill(skillKey)) {
            report(
              "This lesson does not have automatic approval checks yet. Review it in the bulk assigner.",
            );
            continue;
          }
          try {
            const result = await saveBulkSkillApprovalsAsActor(
              {
                microSkillKey: skillKey,
                applyWordIds: [wordId],
                excludeWordIds: [],
                clearWordIds: [],
                deassignWordIds: [],
                senseIds: { [wordId]: analysis.senseId },
                requestId: randomUUID(),
                sourceKind: "teaching_dictionary_import",
                workbookReadback: Boolean(workbook),
                allowReassignment: isSuffixWorkbookPilot(skillKey) || skillKey in ING_RULE_FOR_SKILL || isEdSoundSkill(skillKey)
                  ? false
                  : undefined,
              },
              actor.id,
            );
            if (result.ok) {
              if(workbook&&isEdWorkbookSkill(skillKey))lesson.release='Ready for the shared -ed Publish preview.';
              if (workbook && isSuffixWorkbookPilot(skillKey)) {
                await stageAbleIbleWord(
                  db,
                  actor.id,
                  { ...bundle, wordId },
                  analysis.senseId,
                  suffixFacts.get(rows[index])!,
                  skillKey,
                  true,
                );
                lesson.release = "Ready for publish preview";
              }
              if (isHomophoneReviewSkill(skillKey))
                lesson.release =
                  "Dictionary facts approved. Check contrast-set alignment in Bulk review.";
              lesson.approval = result.approvedCount
                ? "Approved"
                : "Already approved";
              if (isRootReviewSkill(skillKey)) {
                lesson.approval = "Ready to publish";
                lesson.release =
                  "Reviewed root facts saved. Preview family readiness and publish the update.";
              }
              approved += result.approvedCount;
              alreadyApproved += result.alreadyAssignedCount;
            } else
              report(
                result.blocked[0]?.reason ??
                  result.error ??
                  "Recheck this lesson request.",
              );
          } catch (error) {
            report(
              workbook &&
                isSuffixWorkbookPilot(skillKey) &&
                error instanceof Error
                ? error.message
                : "The lesson check could not finish. Recheck the saved request.",
            );
          }
        }
      }
      if (checkpointId && !reuseSupporting && !reuseEdFacts && !waiting.length && issues.length === issueStart) {
        const saved: MultiSenseImportState = {
          words: 1,
          approved: approved - approvedStart,
          alreadyApproved: alreadyApproved - alreadyApprovedStart,
          lessons: lessons.slice(lessonStart),
          conflicts: conflicts.slice(conflictStart),
          issues: [],
        };
        const done = await db
          .from("teaching_dictionary_workbook_checkpoints")
          .update({
            completed_result: saved,
            completed_at: new Date().toISOString(),
          })
          .eq("request_id", checkpointId)
          .eq("reviewed_by", actor.id);
        if (done.error)
          throw new Error(
            "Facts saved; could not acknowledge this batch. Retry to resume safely.",
          );
      }
    } catch (error) {
      issues.push({
        word,
        rows,
        reason:
          error instanceof Error
            ? error.message
            : "The batch was interrupted. Saved facts are retained; retry to resume.",
      });
    }
  }
  if (batch)
    familyTasks = familyTasks?.filter((task) => attemptedRows.has(task.row));
  // Each saved word already has a durable checkpoint. Follow-up work is
  // restricted to its affected base; the cron owns the global waiting queue.
  for (const wordId of changedWords) scheduleFamilyDependencyRecheck(wordId);
  await Promise.all(
    [...new Set(lessons.map((lesson) => lesson.skillKey))].map(
      async (skillKey) => {
        const results = lessons.filter(
          (lesson) => lesson.skillKey === skillKey,
        );
        try {
          if (isStagingIngSkill(skillKey) && canUpdateIngLesson()) {
            const statuses = await loadStagingIngWordReleaseStatuses(
              db,
              skillKey,
              results
                .filter((row) => row.approval !== "Needs review")
                .map((row) => row.wordId),
            );
            for (const row of results)
              row.release =
                row.approval === "Needs review"
                  ? "Release review needed"
                  : (statuses.get(row.wordId) ?? "Release review needed");
            return;
          }
          if (
            workbook &&
            (isSuffixWorkbookPilot(skillKey) ||
              isIdentifyBaseReview(skillKey) ||
              specialistWorkbookRoute(skillKey))
          )
            return;
          const routeId = results[0].routeId;
          const [lesson] = routeId
            ? await loadLessonReadiness({ routeId, microSkillKey: skillKey })
            : [];
          for (const row of results)
            row.release = !lesson
              ? "No lesson release status"
              : !lesson.released
                ? "Lesson awaiting release"
                : !lesson.activationEnabled
                  ? "Lesson released · awaiting activation"
                  : "Lesson active · check word inclusion";
        } catch {
          for (const row of results)
            row.release = "Check current lesson readiness";
        }
      },
    ),
  );
  return {
    words,
    approved,
    alreadyApproved,
    issues,
    lessons,
    familyTasks,
    conflicts,
    workbookSummary,
    progress: batch
      ? {
          offset: batch.offset,
          nextOffset: Math.min(
            batch.offset + attemptedWords,
            workbookSummary?.selectedWords ?? 0,
          ),
          total: workbookSummary?.selectedWords ?? 0,
        }
      : undefined,
    uploadComplete:
      entries.length > 0 && completedWords === entries.length && !issues.length,
  };
}
