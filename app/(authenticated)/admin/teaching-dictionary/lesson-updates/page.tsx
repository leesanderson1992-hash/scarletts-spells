import {pluralNativeWorkbookEnabled} from '@/lib/teaching-dictionary-manager/plural-staging-scope';
import {PluralPublishPanel} from './plural-publish-panel';
import {IrregularPastPublishPanel} from "./irregular-past-publish-panel";
import {isIrregularPastSkill} from "@/lib/adle/irregular-past/contracts";
import {isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import {EdPublishPanel} from './ed-publish-panel';
import { Suspense } from "react";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import { DIA_PREFIX_SKILL, DIA_PREFIX_MEANINGS } from "@/lib/teaching-dictionary-manager/dia-prefix";
import { PublicationForm } from "./publication-form";
import { suffixReviewFirstEnabled, suffixCurriculumRuntimeEnabled, SUFFIX_SKILL_SUCCESSORS } from "@/lib/adle/morphology/suffix-curriculum";
import { AtionMeaningPicker } from "./ation-meaning-picker";
import { loadReviewedMeaningBundles as loadAtionMeaningBundles } from "@/lib/teaching-dictionary-manager/multi-sense-export";
import { ApprovedConnectionButton } from "./approved-connection-button";
import { PrefixPublishPanel } from "./prefix-publish-panel";
import { compoundReviewStatusGroups } from "@/lib/teaching-dictionary-manager/compound-review-status";
import { CompoundPublishPanel } from "./compound-publish-panel";
import {rootWorkflow} from "@/lib/teaching-dictionary-manager/root-workflow";
import {isRootReviewSkill} from "@/lib/teaching-dictionary-manager/latin-root-review";
import {prepareRootBulkPublication} from "@/lib/teaching-dictionary-manager/root-bulk-workflow";
import {publishLatinRootWorkbook} from "./latin-root-actions";
import {LatinRootReviewGroups,LatinRootReviewExports} from "./latin-root-review-groups";
import type {LatinRootReviewGroup} from "@/lib/teaching-dictionary-manager/latin-root-review-groups";
import { isSchwaWorkbookSkill } from "@/lib/teaching-dictionary-manager/weak-vowel-workbook";
import { loadSchwaWorkbookQueue } from "@/lib/teaching-dictionary-manager/schwa-bulk-review";
import { SchwaPublishPanel } from "./schwa-publish-panel";
import { saveSchwaWorkbookDetails, generateSchwaWorkbookLesson } from "./schwa-actions";
import { homophoneCanonicalPublishingEnabled, loadCanonicalHomophonePreview } from "@/lib/teaching-dictionary-manager/homophone-canonical-release";
import { publishHomophoneDictionaryLesson, generateHomophoneDictionaryLesson } from "./homophone-actions";
import { isHomophoneReviewSkill } from "@/lib/teaching-dictionary-manager/homophone-review-contract";
import { SavedFamilyReviews } from "./saved-family-reviews";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { isCompoundWorkbookSkill } from "@/lib/teaching-dictionary-manager/compound-workbook";
import { loadPendingCompoundWorkbookQueue } from "@/lib/teaching-dictionary-manager/compound-workbook-draft";
import { saveCompoundWorkbookDetails } from "./compound-actions";
import { FormatHint } from "../format-hint";
import { isComparativeReviewSkill } from "@/lib/teaching-dictionary-manager/lesson-candidate";
import { loadComparativeReview } from "@/lib/teaching-dictionary-manager/comparative-review";
import { publishComparativeSets } from "./comparative-actions";
import { includeActiveWorkbookReview } from "@/lib/teaching-dictionary-manager/active-workbook-review";
import { loadLessonReviewRequests } from "@/lib/teaching-dictionary-manager/lesson-review-requests";
import { loadSpecialistBulkReview } from "@/lib/teaching-dictionary-manager/specialist-bulk-review";
import { suffixReviewTitle } from "@/lib/teaching-dictionary-manager/able-ible-workbook";
import { loadIdentifyBaseReview } from "@/lib/teaching-dictionary-manager/base-word-review";
import { BaseWordPublishPanel } from "./base-word-publish-panel";
import Link from "next/link";
import { requireAdminUser } from "@/lib/admin/access";
import { buildScopedPath } from "@/lib/children-shared";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { canUpdateIngLesson, findPreparedStagingIngRelease, isStagingIngSkill, loadStagingIngUpdate, STAGING_ING_LESSONS } from "@/lib/teaching-dictionary-manager/ing-staging-release";
import { ING_REVIEW_BATCH_SIZE, ingReviewExportRows } from "@/lib/teaching-dictionary-manager/ing-review-export";
import { ActionSubmitButton } from "../action-submit-button";
import { BulkReviewFlow } from "./bulk-review-flow";
import { isSuffixWorkbookPilot, isIdentifyBaseReview, specialistWorkbookRoute } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import { loadAbleIbleReview } from "@/lib/teaching-dictionary-manager/able-ible-review";
import { writtenSyllableBlockers } from "@/lib/teaching-dictionary-manager/authoring";
import { DICTIONARY_BANDS } from "@/lib/teaching-dictionary-manager/contracts";
import { NEGATIVE_PREFIX_SKILL, prefixMeaningFromParts, prefixWorkbookChoice, prefixWorkbookEnabled, prefixWorkbookFieldLabel, PREFIX_PUBLISH_BATCH_SIZE } from "@/lib/teaching-dictionary-manager/prefix-workbook";
import { loadPendingPrefixWorkbookQueue } from "@/lib/teaching-dictionary-manager/prefix-bulk-review";
import { savePrefixWorkbookDetails } from "./prefix-actions";
import { canonicalPrefixRevalidationEnabled } from "@/lib/teaching-dictionary-manager/lesson-revalidation-scope";
import { OUS_SKILL } from "@/lib/teaching-dictionary-manager/ous-meaning-activity";
import { OusMeaningReviewPanel } from "./ous-meaning-review-panel";
import { MentExplanationPanel } from "./ment-explanation-panel";
import { MENT_SKILL, MENT_REVIEW_HELP } from "@/lib/teaching-dictionary-manager/ment-lesson-facts";
import { loadMentExplanationRows } from "@/lib/teaching-dictionary-manager/ment-lesson-choices";
import { SuffixPublishPanel } from "./suffix-publish-panel";
import { chooseIngLessonMeaning, generateIngLesson, publishIngLesson } from "./actions";

const button = "rounded-lg bg-[var(--scarlett)] px-4 py-2 font-semibold text-white";
const card = "space-y-3 rounded-xl border border-[var(--border)] bg-white p-5";

export default async function LessonUpdates({ searchParams }: {
  searchParams: Promise<{ error?: string; published?: string; ment_explanation_saved?: string; skill?: string; cluster?: string; family?: string; view?: string; task?: string }>;
}) {
  const actor = await requireAdminUser();
  const params = await searchParams;
  const db = createServiceRoleClient({ retryDictionaryEditorReads: true });
  const view = params.published || params.error || params.view === "preview" ? "preview"
    : params.view === "families" ? "families" : params.view === "workbook" ? "workbook" : "export";
  const skill = isStagingIngSkill(params.skill) ? params.skill : null;
  const suffixPilot = isSuffixWorkbookPilot(params.skill);
  const baseReview = isIdentifyBaseReview(params.skill);
  const specialistRoute = specialistWorkbookRoute(params.skill);
  const supported = Boolean(specialistRoute) || baseReview || suffixPilot || canUpdateIngLesson() && Boolean(skill);
  const [familyRows, clusterRows, skillRows, result, suffix, base, specialist, otherRequests] = await Promise.all([
    db.from("micro_skill_families").select("skill_family_key,display_name").eq("is_active", true).order("display_name"),
    db.from("micro_skill_clusters").select("skill_cluster_key,skill_family_key,display_name").eq("is_active", true).order("display_name"),
    db.from("micro_skill_catalog").select("micro_skill_key,display_name,skill_cluster_key,skill_family_key")
      .eq("is_active", true).eq("is_assignable", true).order("display_name"),
    supported && skill && (view === "preview" || view === "export")
      ? loadStagingIngUpdate(db, skill, view === "export" ? "pool" : "full").then(update => ({ update, error: null }),
        (error: unknown) => ({ update: null, error: error instanceof Error ? error.message : "Could not load the lesson update." }))
      : Promise.resolve({ update: null, error: null }),
    suffixPilot && (view === "export" || view === "preview") ? loadAbleIbleReview(db, params.skill) : null,
    baseReview && (view === "export" || view === "preview") ? loadIdentifyBaseReview(db) : null,
    specialistRoute && params.skill && (view === "export" || view === "preview") ? loadSpecialistBulkReview(db, params.skill, specialistRoute) : null,
    !supported && params.skill ? loadLessonReviewRequests(db, params.skill) : null,
  ]);
  if (familyRows.error || clusterRows.error || skillRows.error) throw new Error("Could not load the lesson filters.");
  const suffixTitle = suffixReviewTitle(params.skill ?? "");
  const selected = params.skill ?? "";
  const mentExplanationRows = selected === MENT_SKILL && suffix ? await loadMentExplanationRows(db,
    [...new Map([...suffix.current.map(row => ({ id: row.canonicalWordId, word: row.word })), ...suffix.rows]
      .map(row => [row.id, { id: row.id, word: row.word }])).values()]) : [];
  const ousWords = selected === OUS_SKILL && suffix ? [...new Map([...suffix.current.map(row => ({ id: row.canonicalWordId, word: row.word })), ...suffix.rows].map(row => [row.id, { id: row.id, word: row.word }])).values()] : undefined;
  const prefixSkill = prefixWorkbookEnabled(selected) ? selected : null;
  const comparativeSkill = isComparativeReviewSkill(selected) ? selected : null;
  const comparative = comparativeSkill && view === "preview" ? await loadComparativeReview(db, comparativeSkill) : null;
  const compoundSkill = isCompoundWorkbookSkill(selected) ? selected : null;
  const compoundQueue = compoundSkill && view === "preview" ? await loadPendingCompoundWorkbookQueue(db, compoundSkill) : null;
  const readyCompounds = compoundQueue?.filter(row => !row.blockers.length).slice(0, 30) ?? [];
  const latinRoots=isRootReviewSkill(selected);
  const latinGroups=specialist&&"reviewGroups" in specialist&&Array.isArray(specialist.reviewGroups)?specialist.reviewGroups as LatinRootReviewGroup[]:null;
  const latinPreview=latinRoots&&view==="preview"?await prepareRootBulkPublication(db,selected):null;
  const approvedConnections = latinPreview ? latinPreview.rows.flatMap(row => {
    const candidate = "connectionCandidate" in row ? row.connectionCandidate
      : "canonicalVerified" in row && row.canonicalVerified && row.assigned && !row.effectiveMeaningAssigned && !row.excluded;
    return candidate && row.senseId ? [{ id: row.id, word: row.word, senseId: row.senseId }] : [];
  }) : specialist && "connections" in specialist ? specialist.connections : [];
  const initialRootChildren=latinPreview&&latinPreview.skill==="D4_MOR_ROOTS_COMMON_GREEK_ROOTS"&&!latinPreview.headId&&resolveAdleRouteActivationEnvironment()==="staging"?await db.from("children").select("id,first_name").eq("parent_user_id",actor.id).eq("is_archived",false).order("first_name"):null;
  if(initialRootChildren?.error)throw Error("Could not load staging test children.");
  const schwaSkill = isSchwaWorkbookSkill(selected) ? selected : null;
  const schwaQueue = schwaSkill && view === "preview" ? specialist && "queue" in specialist ? specialist.queue : await loadSchwaWorkbookQueue(db, schwaSkill, undefined, false) : null;
  const readySchwa = schwaQueue?.filter(row => !row.blockers.length && !row.published).slice(0, 200) ?? [];
  const blankWorkbookSkill = prefixSkill ?? (latinRoots || suffixPilot || comparativeSkill || compoundSkill || schwaSkill || isHomophoneReviewSkill(selected) || isStagingIngSkill(selected) || isEdSoundSkill(selected) || isIrregularPastSkill(selected) || pluralNativeWorkbookEnabled(selected) ? selected : null);
  const prefixQueue = prefixSkill && view === "preview" && specialist
    ? "prefixQueue" in specialist ? specialist.prefixQueue : await loadPendingPrefixWorkbookQueue(db, prefixSkill) : null;
  const readyPrefixRows = prefixQueue?.filter(row => !row.blockers.length).slice(0, PREFIX_PUBLISH_BATCH_SIZE) ?? [];
  const readyPrefixIds = new Set(prefixQueue?.filter(row => !row.blockers.length).map(row => row.wordId) ?? []);
  const draftWordIds = new Set([...(schwaQueue?.map(row => row.wordId) ?? []),...(prefixQueue?.map(row => row.wordId) ?? []), ...(compoundQueue?.map(row => row.wordId) ?? [])]);
  const homophoneRelease = homophoneCanonicalPublishingEnabled(selected) && view === "preview"
    ? await loadCanonicalHomophonePreview(db, selected) : null;
  const homophoneLearners = homophoneRelease?.content || schwaSkill && resolveAdleRouteActivationEnvironment() === "staging" ? await db.from("children").select("id,first_name")
    .eq("parent_user_id", actor.id).eq("is_archived", false).order("first_name") : null;
  const lessonName = skill ? STAGING_ING_LESSONS[skill] : "";
  const clusterLabels = new Map((clusterRows.data ?? []).map(row => [row.skill_cluster_key, row.display_name]));
  const skills = (skillRows.data ?? []).map(row => ({ key: row.micro_skill_key, label: row.display_name,
    cluster: row.skill_cluster_key, family: row.skill_family_key }));
  const familyLabels = new Map((familyRows.data ?? []).map(row => [row.skill_family_key, row.display_name]));
  // Existing active lessons remain reachable while older catalogues acquire parent labels.
  const families = [...new Set(skills.map(skill => skill.family).filter(Boolean))]
    .map(key => ({ key, label: familyLabels.get(key) ?? key.replace(/^D\d+_/u, "").replaceAll("_", " ") }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const clusters = [...new Set(skills.map(item => item.cluster).filter(Boolean))].map(key => ({
    key,
    family: (clusterRows.data ?? []).find(row => row.skill_cluster_key === key)?.skill_family_key
      ?? skills.find(skill => skill.cluster === key)?.family ?? "",
    label: clusterLabels.get(key) ?? (key === "D4_INF_ING_ENDINGS" ? "-ing endings" : key.replace(/^D\d+_/u, "").replaceAll("_", " ")),
  })).sort((a, b) => a.label.localeCompare(b.label));
  const { update } = result;
  const review = update && view === "export" ? ingReviewExportRows(update) : null;
  const initialReview = specialist?.rows
    ?? base?.rows.map(row => ({ ...row, href: `/admin/teaching-dictionary/${row.id}` }))
    ?? suffix?.rows.map(row => ({ ...row, href: `/admin/teaching-dictionary/${row.id}` }))
    ?? review?.map(row => ({ id: row.wordId, word: row.displayWord, note: row.note,
      href: `/admin/teaching-dictionary/${row.wordId}` }))
    ?? [];
  const compoundGroups = compoundSkill && specialist ? compoundReviewStatusGroups(specialist.rows) : null;
  const activeWords = specialist?.current ?? base?.current ?? suffix?.current ?? update?.current ?? [];
  const wordsToReview = view === "export" && !latinGroups && !isIrregularPastSkill(selected) && !pluralNativeWorkbookEnabled(selected) ? await includeActiveWorkbookReview(db, selected, activeWords, initialReview,
    specialistRoute !== "weak_vowel_word_lab") : initialReview;
  const ationMeaningIds = selected === "D4_MOR_SUFFIXES_ATION"
    ? [...new Set([...initialReview.map(row => row.id), ...activeWords.map(row => row.canonicalWordId)])] : [];
  const ationMeaningBundles = await loadAtionMeaningBundles(db, ationMeaningIds.slice(0, 100));
  const baseReady = base?.rows.filter(row => row.choices.length) ?? [];
  const baseNeedsInformation = base?.rows.filter(row => !row.choices.length) ?? [];
  const reviewIds = new Set(wordsToReview.map(row => row.id));
  const resolvedWords = activeWords.filter(word => !reviewIds.has(word.canonicalWordId))
    .sort((a, b) => a.word.localeCompare(b.word, "en-GB"));
  const [children, prepared] = await Promise.all([
    update && view === "preview" && update.childIds.length ? db.from("children").select("id,first_name").in("id", update.childIds)
      .eq("parent_user_id", actor.id).eq("is_archived", false).order("first_name") : null,
    update && view === "preview" && (update.changes.length || update.retired.length || update.teachingChanged)
      ? findPreparedStagingIngRelease(db, update.skill, update.fingerprint) : null,
  ]);
  const learners = children?.data ?? [];
  const pageError = result.error || (!update ? params.error : undefined) || (children?.error ? "Could not load staging learners." : undefined);
  return <main className="mx-auto max-w-4xl space-y-5 p-6">
    <Link prefetch={false} href="/admin/teaching-dictionary" className="text-sm underline">Teaching Dictionary</Link>
    {selected === "D4_MOR_SUFFIXES_ATION" && ationMeaningBundles.length > 0 && <section className={card}>
      <h2 className="text-lg font-semibold">Choose each word’s suffix meaning</h2>
      <p className="text-sm">These are shared Dictionary word-part meanings. The lesson combines your choice with the base verb’s -ing form. Publish once after completing your review.</p>
      {ationMeaningIds.length > 100 && <p className="text-sm">Showing the first 100 words here. The prefilled workbook includes the full lesson pool.</p>}
      <div className="mt-3 grid gap-3">{ationMeaningBundles.flatMap(bundle => bundle.analyses.filter(analysis =>
        bundle.senseSet.senses.some(sense => sense.id === analysis.senseId && sense.partOfSpeech === "noun")
        && analysis.parts.at(-1)?.kind === "suffix" && ["ation", "ion"].includes(analysis.parts.at(-1)?.sourceText ?? ""))
        .map(analysis => <AtionMeaningPicker key={`${bundle.wordId}:${analysis.senseId}`} wordId={bundle.wordId} word={bundle.displayWord}
          senseId={analysis.senseId} reviewedAt={bundle.sourceSenseReviewedAt} meaning={analysis.parts.at(-1)?.gloss ?? ""} />))}</div>
    </section>}

    <h1 className="text-3xl font-semibold">Bulk review</h1>
    {suffixPilot && suffixReviewFirstEnabled() && !suffixCurriculumRuntimeEnabled(selected) && <section className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm" aria-label="Revised lesson activation">
      <p>Current live lessons stay available while you review. Publish prepares this revised lesson for its first activation. Once activated, later word updates use the normal Publish flow.</p>
      {Object.entries(SUFFIX_SKILL_SUCCESSORS).filter(([, target]) => target === selected).map(([legacy]) => <p key={legacy}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/export/review-workbook?skill=${legacy}&scope=pool`}>Download the current -{legacy.slice("D4_MOR_SUFFIXES_".length).toLowerCase()} lesson pool</Link></p>)}
    </section>}
    {pageError && <p role="alert" className="rounded-lg bg-rose-50 p-3">{pageError}</p>}
    {Boolean(otherRequests?.size) && <section className={card}>
      <h2 className="text-xl font-semibold">Saved lesson requests</h2>
      <p>This micro-skill needs a supported Bulk review workbook and publisher.</p>
      <ul className="list-disc pl-5">{[...otherRequests!.values()].sort((a, b) => a.word.localeCompare(b.word)).map(row =>
        <li key={row.word_id}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${row.word_id}`}>{row.word}</Link></li>)}</ul>
    </section>}
    {selected === MENT_SKILL ? <section className={card} aria-label="Noun-forming -ment guidance"><h2 className="text-xl font-semibold">Noun-forming -ment</h2><p>{MENT_REVIEW_HELP}</p></section> : null}
    <BulkReviewFlow key={selected} families={families} clusters={clusters} skills={skills} selected={selected}
      exportHeading={latinRoots?`Export ${rootWorkflow(selected).language} root review workbook`:undefined}
      exportControls={latinGroups ? <LatinRootReviewExports groups={latinGroups} skill={selected} /> : undefined}
      savedReviews={view === "families" && params.skill && resolveAdleRouteActivationEnvironment() ? <SavedFamilyReviews db={db} environment={resolveAdleRouteActivationEnvironment()!} skill={params.skill} focusedTask={params.task && isUuid(params.task) ? params.task : undefined} /> : null}
      familyGuidance={schwaSkill ? "Family exploration is optional. Link or create a family in this flow when you choose to use it." : undefined}
      familyRequired={!isHomophoneReviewSkill(selected) && !schwaSkill} initialFamily={params.family ?? ""} initialCluster={params.cluster ?? ""} supported={supported} view={view}
      fullPoolSize={specialist && isEdSoundSkill(selected) ? new Set(specialist.current.map(word=>word.canonicalWordId)).size : specialist?.current.length ?? base?.current.length ?? suffix?.current.length ?? update?.current.length ?? null}
      blankWorkbookHref={blankWorkbookSkill ? `/admin/teaching-dictionary/export/review-workbook?skill=${blankWorkbookSkill}&scope=blank` : undefined}
      review={view === "export" ? latinGroups ? <LatinRootReviewGroups groups={latinGroups} skill={selected} /> : <>
        {compoundGroups ? <>{[
          { title: "Ready to publish", rows: compoundGroups.ready },
          { title: "Needs information", rows: compoundGroups.needsInformation },
        ].map(group => <details key={group.title} open={group.rows.length > 0} className={card}>
          <summary className="cursor-pointer font-semibold">{group.title} ({group.rows.length})</summary>
          <ul className="divide-y divide-[var(--border)]">{group.rows.map(row => <li key={row.id} className="py-2">
            <Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link><p className="text-sm">{row.note}</p>
          </li>)}</ul>
        </details>)}</> : wordsToReview.length > 0 && <section className={card}>
          <h2 className="text-xl font-semibold">{base ? `${baseNeedsInformation.length} need information · ${baseReady.length} ready to publish`
            : `${wordsToReview.length} ${wordsToReview.length === 1 ? 'word to review or publish' : 'words to review or publish'}`}</h2>
          <ul className="divide-y divide-[var(--border)]">{wordsToReview.map(row => <li key={row.id} className="py-2">
            <Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link>
            <p className="text-sm">{base && <strong>{baseReady.some(ready => ready.id === row.id) ? 'Ready to publish: ' : 'Needs information: '}</strong>}{row.note}</p>
          </li>)}</ul>
        </section>}
        {update && wordsToReview.length === 0 && <p role="status">All current lesson targets are resolved.</p>}
        <details className={card}>
          <summary className="cursor-pointer font-semibold">{isEdSoundSkill(selected) ? "Resolved meanings" : compoundSkill ? "Active words" : "Resolved words"} ({resolvedWords.length})</summary>
          {resolvedWords.length ? <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {resolvedWords.map(word => <li key={word.canonicalWordId}>
              <Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${word.canonicalWordId}`}>{word.word}</Link>
            </li>)}
          </ul> : <p className="text-sm">No resolved words for this lesson yet.</p>}
        </details>
      </> : null}
      batches={specialist || base || suffix || review ? Math.ceil(wordsToReview.length / ING_REVIEW_BATCH_SIZE) : null}>
    {latinRoots && <p className="my-4"><Link prefetch={false} className="font-semibold underline" href="/admin/teaching-dictionary/root-review">Review dictionary candidates for your 18 roots</Link>{" · "}<Link prefetch={false} className="font-semibold underline" href="/admin/teaching-dictionary/root-review/other">Review other assigned root families</Link></p>}
    {specialist && view === "preview" && <section className={card}>
      <h2 className="text-xl font-semibold">{specialist.title} publish status</h2>
      {pluralNativeWorkbookEnabled(selected)&&<PluralPublishPanel skill={selected}/>}
      {isIrregularPastSkill(selected)&&["staging","production"].includes(resolveAdleRouteActivationEnvironment()??"")&&<IrregularPastPublishPanel/>}
      {isEdSoundSkill(selected)&&["staging","production"].includes(resolveAdleRouteActivationEnvironment()??"")&&<EdPublishPanel skill={selected}/>}
      {isHomophoneReviewSkill(selected) && <p>Review and approve the Dictionary facts for every word in the contrast set. Family assignment is not required for this lesson.</p>}
      {homophoneRelease && <div className="space-y-3 rounded-lg border p-4">
        {params.published && <p role="status">{params.published} words are Active with the approved Dictionary facts.</p>}
        {homophoneRelease.blockers.length > 0 && <div><p>These words stay in review. Complete pairs can still be published.</p><ul className="list-disc pl-5">{homophoneRelease.blockers.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
        {homophoneRelease.content && <>
          <h3 className="font-semibold">Approved Dictionary facts ready to publish</h3>
          {homophoneRelease.content?.sets.flatMap(set => set.members).map(member => <div key={member.canonicalWordId}>
            <strong>{member.word}</strong><p>{member.intendedSense}</p><p className="text-sm">{member.teachingSentence}</p>
          </div>)}
          <PublicationForm skill={selected} action={publishHomophoneDictionaryLesson}>
            <input type="hidden" name="skill" value={selected} /><input type="hidden" name="fingerprint" value={homophoneRelease.fingerprint} />
            <ActionSubmitButton className={button} pendingLabel="Publishing Dictionary facts…">Publish lesson update</ActionSubmitButton>
          </PublicationForm>
          {specialist.current.length > 0 && <form action={generateHomophoneDictionaryLesson} className="space-y-2">
            <input type="hidden" name="skill" value={selected} />
            <label className="grid gap-1">Test learner<select name="child_id" className="rounded border p-2" required>
              <option value="">Choose a test learner</option>{homophoneLearners?.data?.map(child => <option key={child.id} value={child.id}>{child.first_name}</option>)}
            </select></label>
            <ActionSubmitButton className={button} pendingLabel="Generating lesson…">Generate test lesson</ActionSubmitButton>
          </form>}
        </>}
      </div>}
      {latinGroups ? <LatinRootReviewGroups groups={latinGroups} skill={selected} /> : <p>{new Set([...specialist.current.map(word => word.canonicalWordId), ...specialist.rows.map(word => word.id)]).size} words in this flow · {isEdSoundSkill(selected)?new Set(specialist.current.map(word=>word.canonicalWordId)).size:specialist.current.length} Active in ADLE · {compoundGroups ? `${compoundGroups.ready.length} ready to publish · ${compoundGroups.needsInformation.length} need information` : prefixQueue ? `${readyPrefixIds.size} ready to publish · ${specialist.rows.filter(row => !readyPrefixIds.has(row.id)).length} need information` : `${specialist.rows.length} need information`}</p>}
      {compoundGroups && compoundGroups.needsInformation.length > 0 && <details className="rounded-lg border p-3" open>
        <summary className="cursor-pointer font-semibold">Needs information ({compoundGroups.needsInformation.length})</summary>
        <ul className="divide-y">{compoundGroups.needsInformation.map(row => <li key={row.id} className="py-2">
          <Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link><p className="text-sm">{row.note}</p>
        </li>)}</ul>
      </details>}
      {!latinGroups&&specialist.rows.some(row => specialist.current.some(word => word.canonicalWordId === row.id)) &&
        <p className="text-sm text-slate-600">{specialist.rows.filter(row => specialist.current.some(word => word.canonicalWordId === row.id)).length} Active words are also in review for missing facts or unpublished updates. Their existing lesson version stays available.</p>}
      <Link prefetch={false} className="font-semibold underline" href={latinRoots?"#latin-root-publish":`/admin/adle-lesson-readiness?route=${specialist.routeId}&skill=${selected}`}>Open lesson readiness</Link>
      {view === "preview" && approvedConnections.length > 0 && <section className="space-y-3 rounded-xl border p-4">
        <h2 className="text-lg font-semibold">Connect existing approved facts</h2>
        <p>These words can reuse their approved Dictionary facts. Connect them, then refresh Publish preview to run the lesson checks.</p>
        {approvedConnections.map(row => <div key={row.id} className="space-y-2 border-t pt-3">
          <p className="font-semibold">{row.word}</p>
          <ApprovedConnectionButton skill={selected} wordId={row.id} senseId={row.senseId} />
        </div>)}
      </section>}
      {latinPreview&&<section id="latin-root-publish" className="space-y-4 rounded-xl border p-4">
        <h2 className="text-xl font-semibold">{latinPreview.title} · Publish preview</h2>
        {params.published&&<p role="status">Published {params.published} reviewed words. New lessons use this reviewed pool.</p>}
        {params.error&&<p role="alert">{params.error}</p>}
        <p>{selected === "D4_MOR_ROOTS_COMMON_GREEK_ROOTS" ? "Greek lessons use five reviewed words across one or two families, with at least one word per participating family." : "Each Latin root family needs at least two reviewed words. Lessons use five or six words across one or two families."} Existing lessons keep their saved content.</p>
        <table className="w-full text-left text-sm"><thead><tr><th>Root</th><th>Meaning</th><th>Ready words</th><th>Family status</th></tr></thead><tbody>{latinPreview.familySummary.map(f=><tr key={f.familyKey}><td>{f.root}</td><td>{f.meaning}</td><td>{f.ready} of {f.candidates}</td><td>{f.ready>=(selected === "D4_MOR_ROOTS_COMMON_GREEK_ROOTS"?1:2)?"Ready for combined lessons":"Needs more reviewed members"}</td></tr>)}</tbody></table>
        {latinPreview.publication?latinPreview.currentReleaseKey===latinPreview.publication.pkg.manifest.releaseKey
          ? <p role="status">The published {rootWorkflow(latinPreview.skill).language} root pool is up to date. {latinPreview.publication.wordCount} words are already available in {latinPreview.publication.familyCount} families.</p>
          : <PublicationForm skill={selected} action={publishLatinRootWorkbook}>{initialRootChildren&&<label className="block">Staging test child<select name="initial_child" required defaultValue="" className="ml-3 rounded border p-2"><option value="" disabled>Choose a test child</option>{initialRootChildren.data!.map(child=><option key={child.id} value={child.id}>{child.first_name}</option>)}</select><span className="block text-sm">The first Greek lesson release is limited to this child in staging.</span></label>}<input type="hidden" name="root_skill" value={latinPreview.skill}/><input type="hidden" name="preview_hash" value={latinPreview.publication.previewHash}/><input type="hidden" name="head_id" value={latinPreview.headId??""}/><p>The updated pool will contain {latinPreview.publication.wordCount} compatible words in {latinPreview.publication.familyCount} families, including words already live.</p><ActionSubmitButton className={button} pendingLabel="Publishing reviewed roots…">Publish reviewed {rootWorkflow(latinPreview.skill).language} root pool</ActionSubmitButton></PublicationForm>:<p role="status">{latinPreview.publicationError}</p>}
      </section>}
      {schwaSkill && schwaQueue && <div className="space-y-4">
        {params.published && <p role="status">{params.published} words published. Passing words are Active in ADLE.</p>}
        <p>Dictionary meanings, pronunciation and word parts are reused. Review the exact weak vowel and Dictionary spoken syllable divisions below. The spoken syllable count describes the pronunciation. Family exploration is optional and never holds up the core lesson. When selected, it is included automatically in new lessons once enough approved family members are available.</p>
        <SchwaPublishPanel key={schwaSkill} skill={schwaSkill} ready={readySchwa.map(row => ({ id: row.id, word: row.payload.displayWord }))} />
        {schwaQueue.filter(row => !row.published || row.blockers.length).map(row => <form action={saveSchwaWorkbookDetails} key={row.id} className="space-y-3 rounded-lg border p-4">
          <input type="hidden" name="skill" value={schwaSkill} /><input type="hidden" name="word_id" value={row.wordId} /><input type="hidden" name="draft_id" value={row.id} />
          <h3 className="font-semibold">{row.payload.displayWord} · {row.blockers.length ? "Needs facts" : "Ready to publish"}</h3>

          <p className="text-sm text-slate-600">Family exploration: {row.familyState === "deferred" ? "Checked automatically when a new lesson is generated; your saved choice is retained." : row.familyState === "waiting" ? "Waiting for the approved base/root and at least two approved family members. You can publish the core lesson now." : row.familyState === "ready" ? "Ready — included automatically in new lessons." : "Not used."}</p>
          <p>{row.payload.definition}</p><ul className="list-disc pl-5 text-sm">{row.blockers.map(issue => <li key={issue}>{issue}</li>)}</ul>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-sm"><span>Target letter or ending<FormatHint label="weak vowel target" format="One target span containing one written vowel." example="a for about; ar for collar." /></span><input name="weak_vowel_target" defaultValue={row.fields.weak_vowel_target} className="rounded border p-2" maxLength={20} /></label>
            <label className="grid gap-1 text-sm">Occurrence<select name="weak_vowel_occurrence" defaultValue={row.fields.weak_vowel_occurrence || "1"} className="rounded border p-2">{[1,2,3,4].map(i => <option key={i}>{i}</option>)}</select></label>
            <label className="grid gap-1 text-sm">Sound<select name="weak_vowel_sound" defaultValue={row.fields.weak_vowel_sound} className="rounded border p-2"><option value="">Choose</option><option>Schwa</option><option>Other unstressed vowel</option></select></label>
            <label className="grid gap-1 text-sm"><span>Dictionary spoken syllable divisions<FormatHint label="spoken syllable divisions" format="Split the word as it is spoken in the approved British pronunciation, using its normal spelling and middle dots. Do not split by word parts. Saving updates the Dictionary for all Schwa lessons." example="wri·ter" /></span><input name="written_syllable_breakdown" defaultValue={row.fields.written_syllable_breakdown} className="rounded border p-2" maxLength={150} /></label>
            <label className="grid gap-1 text-sm">Activity cut source<select name="activity_cut_source" defaultValue={row.fields.activity_cut_source || "Use dictionary"} className="rounded border p-2"><option>Use dictionary</option><option>Reviewed alternative</option><option>Review conflict</option></select><span className="text-xs">Using approved Dictionary divisions unless a reviewed alternative is selected.</span></label>
            <label className="grid gap-1 text-sm"><span>Alternative activity divisions (optional)<FormatHint label="alternative activity divisions" format="Only fill for Reviewed alternative. Use middle dots. Keep spelling hyphens; separate accepted alternatives with |." example="wri·ter" /></span><input name="activity_syllables" defaultValue={row.fields.activity_syllables} className="rounded border p-2" maxLength={150} /></label>
            {([['age_band', 'Age band', DICTIONARY_BANDS.ageBand], ['frequency_band', 'Frequency', DICTIONARY_BANDS.frequencyBand], ['complexity_band', 'Complexity', DICTIONARY_BANDS.complexityBand], ['has_schwa', 'Pronunciation has schwa', ['Yes', 'No']]] as const).map(([key, title, choices]) => <label className="grid gap-1 text-sm" key={key}>{title}<select name={key} defaultValue={row.fields[key]} className="rounded border p-2"><option value="">Choose</option>{choices.map(choice => <option key={choice}>{choice}</option>)}</select></label>)}
            <label className="grid gap-1 text-sm">Family exploration<select name="family_exploration" defaultValue={row.fields.family_exploration} className="rounded border p-2"><option>Not used</option><option>Use approved family</option></select></label>
          </div>
          <div className="flex flex-wrap gap-3"><ActionSubmitButton className={button} pendingLabel="Saving and checking…">Save and recheck</ActionSubmitButton><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${row.wordId}#td-base-family`}>Open meaning and family</Link></div>
        </form>)}
        {schwaQueue.some(row => row.published && !row.blockers.length) && <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold">Active words · Family exploration status</summary>
          <ul className="mt-3 space-y-2 text-sm">{schwaQueue.filter(row => row.published && !row.blockers.length).map(row => <li key={row.id}>
            <Link prefetch={false} className="font-semibold underline" href={`/admin/teaching-dictionary/${row.wordId}#td-base-family`}>{row.payload.displayWord}</Link> · Active · Family exploration: {row.familyState === "deferred" ? "Checked automatically when a new lesson is generated; your saved choice is retained." : row.familyState === "waiting" ? "Waiting for enough approved family members. It will be included automatically in new lessons when ready." : row.familyState === "ready" ? "Ready — included in new lessons." : "Not used."}
          </li>)}</ul>
        </details>}
        {resolveAdleRouteActivationEnvironment() === "staging" && specialist.current.length >= 4 && <form action={generateSchwaWorkbookLesson} className="grid gap-3 rounded-lg border p-4">
          <h3 className="font-semibold">Generate a staging test lesson</h3><p className="text-sm">Creates a four-word test queue using Active words. Use a fresh staging test learner.</p><input type="hidden" name="skill" value={schwaSkill} />
          <label className="grid gap-1">Test learner<select name="child_id" required className="rounded border p-2"><option value="">Choose a fresh test learner</option>{homophoneLearners?.data?.map(child => <option key={child.id} value={child.id}>{child.first_name}</option>)}</select></label>
          <label className="grid gap-1">Active target<select name="word_id" required className="rounded border p-2">{specialist.current.map(word => <option key={word.canonicalWordId} value={word.canonicalWordId}>{word.word}</option>)}</select></label>
          <ActionSubmitButton className={button} pendingLabel="Generating lesson…">Generate test lesson</ActionSubmitButton>
        </form>}
      </div>}
      {compoundSkill && compoundQueue && <>
        {params.published && <p role="status">{params.published} compound words published and available in ADLE.</p>}
        {compoundQueue.map(row => <form action={saveCompoundWorkbookDetails} key={row.id} className="space-y-3 rounded-lg border p-3">
          <input type="hidden" name="skill" value={compoundSkill} /><input type="hidden" name="word_id" value={row.wordId} /><input type="hidden" name="draft_id" value={row.id} />
          <h3 className="font-semibold">{row.payload.displayWord} · {row.blockers.length ? "Needs facts" : "Ready to publish"}</h3>
          <p>{row.payload.definition}</p><p className="text-sm">{row.payload.canonicalMorphology.wordSum}</p>
          <ul className="list-disc pl-5 text-sm">{row.blockers.map(issue => <li key={issue}>{issue}</li>)}</ul>
          <label className="grid gap-1 text-sm"><span>How the parts make the meaning<FormatHint label="compound explanation" format="One short sentence connecting the component meanings to the whole word." example="A bedroom is a room with a bed, used for sleeping." /></span>
            <textarea name="componentToWholeRelationship" maxLength={1000} defaultValue={String(row.payload.routeContents[0]?.content.componentToWholeRelationship ?? "")} className="rounded border p-2" />
          </label>
          <div className="flex flex-wrap items-center gap-3"><ActionSubmitButton className={button} pendingLabel="Checking compound…">Save and recheck</ActionSubmitButton><Link prefetch={false} className="text-sm underline" href={`/admin/teaching-dictionary/${row.wordId}?draft=${row.id}#td-canonical-parts`}>Open word details</Link></div>
        </form>)}
        <CompoundPublishPanel key={compoundSkill} skill={compoundSkill} draftIds={readyCompounds.map(row => row.id)} />
      </>}
      {prefixSkill && prefixQueue && <>
        {canonicalPrefixRevalidationEnabled(prefixSkill) && <p className="text-sm">Approved Dictionary facts fill these updates automatically. Only listed gaps need input. Publish makes the updated version available to new lessons.</p>}
        {params.published && <p role="status">{params.published} words published and available in ADLE.</p>}
        {prefixQueue.map(row => <form action={savePrefixWorkbookDetails} key={row.id} className="space-y-2 rounded-lg border p-3">
          <input type="hidden" name="skill" value={prefixSkill} />
          <input type="hidden" name="word_id" value={row.wordId} />
          <input type="hidden" name="draft_id" value={row.id} />
          <h3 className="font-semibold">{row.payload.displayWord} · {row.blockers.length ? "Needs facts" : "Ready to publish"}</h3>
          {prefixSkill === DIA_PREFIX_SKILL && <div className="grid gap-2">
            <label className="grid gap-1 text-sm">Prefix meaning group
              <select name="meaningBinKey" className="rounded border p-2" defaultValue={String(row.payload.routeContents[0]?.content.meaningBinKey ?? "")}>
                <option value="">Choose a meaning</option>{DIA_PREFIX_MEANINGS.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Origin and meaning connection
              <textarea name="originExplanation" maxLength={1200} className="rounded border p-2" defaultValue={String(row.payload.routeContents[0]?.content.originExplanation ?? "")} />
            </label>
            <p className="text-sm">Word parts need their own Dictionary review. Saving a category does not change them or activate the lesson.</p>
            {!row.blockers.length && <ActionSubmitButton className={button} pendingLabel="Saving choices…">Save teaching choices</ActionSubmitButton>}
          </div>}
          <p className="text-sm">{row.payload.definition} · {prefixWorkbookFieldLabel(prefixSkill)} {(prefixSkill === NEGATIVE_PREFIX_SKILL ? prefixMeaningFromParts(row.payload.canonicalMorphology.parts) : prefixWorkbookChoice(prefixSkill, row.payload.routeContents[0]?.content.meaningBinKey))?.label ?? "Needs review"}</p>
          {row.blockers.length > 0 && <>
            <ul className="list-disc pl-5 text-sm">{row.blockers.map(issue => <li key={issue}>{issue}</li>)}</ul>
            <div className="grid gap-2 sm:grid-cols-2">
              {([["ageBand", "Age band"], ["frequencyBand", "Frequency band"], ["complexityBand", "Complexity band"]] as const)
                .filter(([key]) => !row.payload[key]).map(([key, label]) => <label key={key} className="grid gap-1 text-sm">
                  {label}<select name={key} defaultValue="" className="rounded border p-2">
                    <option value="">Choose {label.toLowerCase()}</option>
                    {DICTIONARY_BANDS[key].map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
                  </select>
                </label>)}
              {(!row.payload.writtenSyllableBreakdown || writtenSyllableBlockers(row.payload.displayWord, row.payload.writtenSyllableBreakdown).length > 0) && <label className="grid gap-1 text-sm">
                Spoken syllable divisions <input name="writtenSyllableBreakdown" className="rounded border p-2" placeholder="un·fold" />
              </label>}
              {row.payload.metadata.has_schwa == null && <label className="grid gap-1 text-sm">
                Does the British pronunciation have a schwa?
                <select name="hasSchwa" defaultValue="" className="rounded border p-2">
                  <option value="">Choose one</option><option value="yes">Yes</option><option value="no">No</option>
                </select>
              </label>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ActionSubmitButton className={button} pendingLabel="Checking facts…">Save and recheck {row.payload.displayWord}</ActionSubmitButton>
              <Link prefetch={false} className="text-sm underline" href={`/admin/teaching-dictionary/${row.wordId}?draft=${row.id}#td-route-${prefixSkill}`}>Open word details</Link>
            </div>
          </>}
        </form>)}
        {<PrefixPublishPanel key={prefixSkill} skill={prefixSkill} wordIds={readyPrefixRows.map(row => row.wordId)} draftIds={readyPrefixRows.map(row => row.id)} />}
      </>}
      {comparative && <section className="space-y-3">
        <h3 className="text-lg font-semibold">Review complete adjective sets</h3>
        {params.published && <p role="status">{params.published} adjective sets are Active.</p>}
        {comparative.families.map(row => <div key={row.family.familyKey} className="rounded-lg border p-3">
          <p className="font-semibold">{row.family.words.map(word => word.word).join(" → ")}</p>
          {row.blockers.length ? <ul className="list-disc pl-5">
            {row.blockers.map(issue => <li key={issue}>{issue}</li>)}
          </ul> : <p>{row.active ? "Active" : "Ready to publish"}</p>}
          <div className="flex flex-wrap gap-3">{row.family.words.map(word =>
            <Link prefetch={false} className="text-sm underline" key={word.canonicalWordId}
              href={word.canonicalWordId.startsWith("missing:") ? "/admin/teaching-dictionary/lesson-updates?skill="+selected : `/admin/teaching-dictionary/${word.canonicalWordId}`}>Edit {word.word}</Link>)}</div>
        </div>)}
        {comparative.families.some(row => !row.blockers.length && !row.active) && <PublicationForm skill={selected} action={publishComparativeSets}>
          <input type="hidden" name="skill" value={selected} />
          <input type="hidden" name="fingerprint" value={comparative.fingerprint} />
          {comparative.families.filter(row => !row.blockers.length && !row.active).map(row =>
            <input key={row.family.familyKey} type="hidden" name="family_key" value={row.family.familyKey} />)}
          <ActionSubmitButton className={button} pendingLabel="Publishing adjective sets…">Publish ready adjective sets</ActionSubmitButton>
        </PublicationForm>}
      </section>}
      {!latinRoots&&<ul className="divide-y divide-[var(--border)]">{specialist.rows.filter(row => !draftWordIds.has(row.id)).map(row => <li key={row.id} className="py-2">
        <Link prefetch={false} className="font-semibold underline" href={row.href}>{row.word}</Link>
        <p className="text-sm">{row.note}</p>
      </li>)}</ul>}
    </section>}
    {base && base.excluded.length > 0 && <details className={card}>
      <summary className="cursor-pointer font-semibold">Not eligible for this lesson ({base.excluded.length})</summary>
      <p className="text-sm">These historical forms are excluded by the lesson’s spelling-family rules. They are not waiting for approval.</p>
      <ul>{base.excluded.map(row => <li key={row.id}>
        <Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${row.id}`}>{row.word}</Link>
      </li>)}</ul>
    </details>}
    {base && base.support.length > 0 && <details className={card}>
      <summary className="cursor-pointer font-semibold">Supporting bases ({base.support.length})</summary>
      <p className="text-sm">Approved dictionary bases support their families. They do not need a separate Publish action here.</p>
      <ul className="divide-y">{base.support.map(row => <li key={row.id} className="py-2">
        <Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${row.id}`}>{row.word}</Link>
        <p className="text-sm">{row.note}</p>
      </li>)}</ul>
    </details>}
    {base && view === "preview" && <section className={card}>
      <h2 className="text-xl font-semibold">Publish words for Identify the Base</h2>
      {params.published && <p role="status">The published words are Active in Identify the Base.</p>}
      <p>{base.current.length} Active · {baseNeedsInformation.length} need information · {baseReady.length} ready to publish</p>
      {baseNeedsInformation.length > 0 && <details className="rounded-lg border p-3" open>
        <summary className="cursor-pointer font-semibold">Needs information ({baseNeedsInformation.length})</summary>
        <ul className="divide-y">{baseNeedsInformation.map(row => <li key={row.id} className="py-2">
          <Link prefetch={false} className="font-semibold underline" href={`/admin/teaching-dictionary/${row.id}`}>{row.word}</Link>
          <p className="text-sm">{row.note}</p>
        </li>)}</ul>
      </details>}
      {base.rows.length > 0 && !base.rows.some(row => row.choices.length) &&
        <Link prefetch={false} className="font-semibold underline" href="/admin/adle-lesson-readiness?route=base_word_lab&skill=D4_MOR_BASE_WORDS_IDENTIFY_BASE">Open lesson readiness</Link>}
      <BaseWordPublishPanel rows={baseReady.map(({ id, word, choices }) => ({ id, word, choices }))} />
    </section>}
    {selected === OUS_SKILL && <Suspense fallback={<p>Loading meaning activity choices…</p>}><OusMeaningReviewPanel words={ousWords} /></Suspense>}
    {mentExplanationRows.length > 0 && <>
      {params.ment_explanation_saved && <p role="status">Lesson explanation saved. Dictionary approvals are unchanged; Publish applies the update to new lessons.</p>}
      <MentExplanationPanel rows={mentExplanationRows} />
    </>}
    {suffix && view === "preview" && <section className={card}>
      <h2 className="text-xl font-semibold">Preview the {suffixTitle} lesson update</h2>
      {params.error && <p role="alert">{params.error}</p>}
      {params.published && <p role="status">{suffix.heldForActivation ? "Ready words published. The revised lesson is prepared for activation." : "Ready words are Active in ADLE. Blocked words remain in Bulk review."}</p>}
      {suffix.heldForActivation && suffix.preparedWordCount > 0 && <p>{suffix.preparedWordCount} published words prepared for the revised lesson’s activation.</p>}
      <p>{suffix.current.length} active words · {suffix.lesson.reviewedCandidateIds.length} ready updates · {suffix.rows.filter(row => row.status !== "Ready to publish").length} words still need information</p>
      <ul className="list-disc pl-5">{suffix.lesson.words.filter(word => word.reviewedDraftId).map(word =>
        <li key={word.id}><Link prefetch={false} className="underline" href={word.editHref}>{word.word}</Link>
          {word.blockers.length ? ` · ${word.blockers.join(" ")}` : ""}</li>)}</ul>
      {suffix.followups.length > 0 && <aside className="rounded-lg border border-amber-200 bg-amber-50 p-3">
        <h3 className="font-semibold">Teaching base follow-ups · does not block Publish</h3>
        <ul>{suffix.followups.map(word => <li key={word.id}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${word.id}`}>{word.word}</Link> · {word.note}</li>)}</ul>
      </aside>}
      <p>Publish saves the ready words. Words with missing facts stay in Bulk review with their saved approvals.</p>
      {suffix.rows.filter(row => row.status !== "Ready to publish").map(row => <p key={row.id}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${row.id}`}>{row.word}</Link> · {row.note}</p>)}
      {suffix.lesson.blockers.map(blocker => <p key={blocker}>{blocker}</p>)}
      <SuffixPublishPanel key={selected} skill={selected} fingerprint={suffix.lesson.preflightFingerprint} versionIds={suffix.lesson.reviewedCandidateIds}
        ready={suffix.lesson.status === "ready_to_launch"} held={suffix.heldForActivation} />
    </section>}
    {update && view === "preview" && <>
      {update.meaningChoices.length > 0 && <section className={card}>
        <h2 className="text-xl font-semibold">Choose lesson meanings</h2>
        <p>Choose which approved meaning ADLE should teach for this micro-skill. Publish the update to use that meaning in new lessons.</p>
        {update.meaningChoices.map(choice => choice.includedMeanings.length ? <div key={choice.wordId} className="space-y-2 rounded-lg border border-[var(--border)] p-3"><strong>Included meanings for {choice.word}</strong><ul className="list-disc pl-5">{choice.includedMeanings.map(meaning=><li key={meaning}>{meaning}</li>)}</ul><p>ADLE selects one reviewed meaning and its matching sentence per lesson. Both meanings remain available.</p></div> : <form key={choice.wordId} action={chooseIngLessonMeaning}
          className="space-y-2 rounded-lg border border-[var(--border)] p-3">
          <input type="hidden" name="skill" value={selected} />
          <input type="hidden" name="word_id" value={choice.wordId} />
          <label className="grid gap-1"><strong>Lesson meaning for {choice.word}</strong>
            <select name="sense_id" className="rounded border p-2" defaultValue={choice.selectedSenseId ?? ""} required>
              <option value="" disabled>Choose an approved meaning</option>
              {choice.options.map(option => <option key={option.id} value={option.id}>{option.definition}</option>)}
            </select>
          </label>
          {choice.activeMeaning && <p>Currently taught · {choice.activeMeaning}</p>}
          {choice.selectedSenseId && !choice.selectedMeaningReady && <p>Recheck the selected meaning’s lesson approval before publishing.</p>}
          <button className={button}>Save lesson meaning for {choice.word}</button>
        </form>)}
      </section>}
      <section className={card}>
        <h2 className="text-xl font-semibold">Preview the lesson update</h2>
        {update.reviewWords.some(word => word.familyMeaningReview) && <details>
          <summary>Family meanings to review</summary>
          <ul className="mt-2 list-disc pl-5">{update.reviewWords.filter(word => word.familyMeaningReview).map(word =>
            <li key={word.wordId}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${word.wordId}#td-base-family`}>{word.displayWord}</Link>
              {" · Confirm the changed family meaning for "}{word.familyMeaningReview}.</li>)}</ul>
        </details>}
        {params.error && <p role="alert" className="rounded-lg bg-rose-50 p-3">{params.error}</p>}
        {params.published && <p role="status" className="rounded-lg bg-emerald-50 p-3">The updated {lessonName} pool is active.</p>}
        <p><strong>{update.current.length}</strong> words in the live pool · <strong>{update.changes.length}</strong> additions or updates · <strong>{update.retired.length}</strong> removals</p>
        {update.changes.length > 0 && <ul className="list-disc pl-5">{update.changes.map(word =>
          <li key={word.canonicalWordId}><Link prefetch={false} className="underline" href={`/admin/teaching-dictionary/${word.canonicalWordId}`}>{word.word}</Link> · {update.current.some(current => current.canonicalWordId === word.canonicalWordId) ? "Update" : "Add"} · {word.meaning}</li>)}</ul>}
        {update.retired.length > 0 && <p>Remove words whose approval is no longer current. {update.retired.map(word => word.word).join(", ")}.</p>}
        {prepared && <p role="status">The update has been validated and is waiting for activation.</p>}
        {update.teachingChanged && <p role="status">The approved teaching pages have an update. The activity word roster is unchanged.</p>}
        {update.teachingBlockers.length > 0 && <ul className="list-disc pl-5">{update.teachingBlockers.map(reason => <li key={reason}>{reason}</li>)}</ul>}
        {update.changes.length || update.retired.length || update.teachingChanged ? <PublicationForm skill={selected} action={publishIngLesson}>
          <input type="hidden" name="skill" value={selected} />
          <input type="hidden" name="fingerprint" value={update.fingerprint} />
          <ActionSubmitButton className={`${button} disabled:opacity-70`} pendingLabel={`Publishing ${lessonName} update…`}>
            {prepared ? "Resume publishing" : `Publish ${lessonName} update`}
          </ActionSubmitButton>
        </PublicationForm> : <p>The approved words are up to date.</p>}
      </section>
      {update.environment === "staging" && <section className={card}>
        <h2 className="text-xl font-semibold">Generate a staging lesson</h2>
        {learners.length && update.current.length ? <form action={generateIngLesson} className="space-y-4">
          <input type="hidden" name="skill" value={selected} />
          <label className="grid gap-1">Test learner
            <select name="child_id" className="rounded border p-2">{learners.map(learner =>
              <option key={learner.id} value={learner.id}>{learner.first_name}</option>)}</select>
          </label>
          <fieldset>
            <legend>Choose one or two released words to use as targets</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">{update.current.map(word =>
              <label key={word.canonicalWordId} className="flex items-center gap-2">
                <input type="checkbox" name="word_id" value={word.canonicalWordId} /> {word.word}
              </label>)}</div>
          </fieldset>
          <button className={button}>Generate {lessonName} lesson</button>
        </form> : <p>Generation needs an enabled test learner on your account and at least one released word with a current approval.</p>}
        {learners.map(learner => <p key={learner.id}><Link prefetch={false} className="underline"
          href={buildScopedPath("/learn/week/adle", learner.id, "child")}>Open {learner.first_name}’s lesson</Link></p>)}
      </section>}
    </>}
    </BulkReviewFlow>
  </main>;
}
