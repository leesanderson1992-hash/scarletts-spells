import {isIrregularPastSkill} from "./irregular-past-workbook";
import {loadIrregularPastBulkReview} from "./irregular-past-bulk-review";
import {pluralNativeWorkbookEnabled} from './plural-staging-scope';
import {loadPluralBulkReview} from './plural-bulk-review';
import {isEdSoundSkill} from '@/lib/adle/ed-sounds/contracts';
import {loadEdBulkReview} from './ed-bulk-review';
import { loadStagedPrefixReviewWords } from "./prefix-staged-review";
import {canonicalPrefixReviewMessages} from "./prefix-review-status";
import {loadRootBulkReview} from "./root-bulk-workflow";
import {isRootReviewSkill} from "./latin-root-review";
import { isSchwaWorkbookSkill } from "./weak-vowel-workbook";
import { loadSchwaBulkReview } from "./schwa-bulk-review";
import { isHomophoneReviewSkill } from "./homophone-review-contract";
import { loadHomophoneBulkReview } from "./homophone-bulk-review";
import { isCompoundWorkbookSkill } from "./compound-workbook";
import { loadCompoundBulkReview } from "./compound-review";
import { loadPendingPrefixWorkbookQueue } from "./prefix-bulk-review";
import { loadComparativeReview } from "./comparative-review";
import { prefixWorkbookEnabled, prefixWorkbooks } from "./prefix-workbook";
import "server-only";

import { loadTeachingDictionaryEvidenceAuthorityForSkill } from "./evidence-authority";
import { loadLessonReviewRequests } from "./lesson-review-requests";

import { loadWeakVowelSelectionPool } from "@/lib/adle/weak-vowel/readiness-loader";
import { loadComparativeSelectionPool } from "@/lib/adle/inflection/readiness-loader";
import { loadDynamicPrefixProfiles } from "@/lib/adle/morphology/dynamic-prefix-profile-loader";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { excludeDeassignedDynamicPrefixWords } from "@/lib/adle/morphology/dynamic-prefix-pair-eligibility";
import { ingReviewEnvironment } from "./ing-staging-scope";
import type { ComparativeMicroSkill } from "@/lib/adle/inflection/contracts";
import type { WeakVowelMicroSkill } from "@/lib/adle/weak-vowel/lesson";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadIdentifyBaseReview } from "./base-word-review";
import { loadLessonReadiness } from "./lesson-preflight";
import { targetOccurrences } from "./authoring";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import type { WordDraftPayload } from "./contracts";
import { loadLessonRevalidationBundles, loadPublishedPrefixPayloads } from "./lesson-revalidation-source";
import { canonicalPrefixRevalidationEnabled } from "./lesson-revalidation-scope";
import { revalidateLessonFacts } from "./lesson-fact-revalidation";

type Db = ReturnType<typeof createServiceRoleClient>;
type PoolWord = { canonicalWordId: string; word: string; base: string; meaning: string; dictationSentence: string; senseId?: string };
export async function loadSpecialistBulkReview(db: Db, skill: string, routeId: string, includeBundles = false) {
  if(pluralNativeWorkbookEnabled(skill))return loadPluralBulkReview(db,includeBundles,skill);
  if(isIrregularPastSkill(skill))return loadIrregularPastBulkReview(db,includeBundles);
  if (isEdSoundSkill(skill)) return loadEdBulkReview(db,skill,includeBundles);
  if (isRootReviewSkill(skill)) return loadRootBulkReview(db,skill);
  if (isSchwaWorkbookSkill(skill)) return loadSchwaBulkReview(db, skill, includeBundles);
  if (isHomophoneReviewSkill(skill)) return loadHomophoneBulkReview(db, skill, includeBundles);
  if (isCompoundWorkbookSkill(skill)) return loadCompoundBulkReview(db, skill, includeBundles);
  const environment = ingReviewEnvironment();
  if (!environment) throw new Error("Bulk review is unavailable.");
  if (routeId === "base_word_lab") {
    const base = await loadIdentifyBaseReview(db, includeBundles, skill);
    return { current: base.current, routeId, skill,
      title: ({
        D4_MOR_BASE_WORDS_BASE_PLUS_PREFIX: "Base plus prefix",
        D4_MOR_BASE_WORDS_BASE_PLUS_SUFFIX: "Base plus suffix",
        D4_MOR_BASE_WORDS_PRESERVE_BASE: "Preserve the base",
      } as Record<string, string>)[skill] ?? "Base Word",
      rows: base.rows.map(row => ({ ...row, href: `/admin/teaching-dictionary/${row.id}#td-base-family` })),
      bundles: base.rows.flatMap(row => row.bundle ? [row.bundle] : []),
    };
  }
  const [[lesson], requests] = await Promise.all([
    // Native comparison/prefix pools and their editorial queues determine this
    // view. Package compilation and database hashing belong to Publish.
    routeId === "comparative_superlative_word_lab"
      ? Promise.resolve([{ words: [], title: "Comparative and superlative", activationEnabled: false }])
      : routeId === "dynamic_prefix_word_lab" && prefixWorkbookEnabled(skill) && canonicalPrefixRevalidationEnabled(skill)
      ? Promise.resolve([{ words: [], title: prefixWorkbooks[skill].title, activationEnabled: false }])
      : loadLessonReadiness({ routeId, microSkillKey: skill }),
    loadLessonReviewRequests(db, skill),
  ]);
  if (!lesson) throw new Error("The lesson could not be loaded.");
  const current: PoolWord[] = [];
  const words = new Map(lesson.words.map(word => [word.id, word.word]));
  for (const row of requests.values()) words.set(row.word_id, row.word);
  const comparativeNotes = new Map<string, string>();
  const pendingPrefixNotes = new Map<string, string>();
  const pendingPrefixBlockers = new Map<string, string[]>();
  let prefixQueue: Awaited<ReturnType<typeof loadPendingPrefixWorkbookQueue>> | undefined;
  let publishedPrefixPayloads = new Map<string, WordDraftPayload>();
  let blockedNote = "Review the word and publish the lesson content from its Micro-skills section.";
  if (routeId === "dynamic_prefix_word_lab") {
    const child = "00000000-0000-4000-8000-000000000001";
    const assignedRead = loadTeachingDictionaryEvidenceAuthorityForSkill(db, environment, skill);
    const [ready, profile, assigned, pending, stagedWords] = await Promise.all([
      loadDynamicPrefixProfiles(db, child, { microSkillKeys: [skill], allowStagingProfiles: environment === "staging" }),
      db.from("canonical_teaching_dictionary_prefix_profiles").select("canonical_teaching_dictionary_prefix_members(canonical_word_id,row_status,assignment_eligible,source_metadata,canonical_teaching_dictionary_words(display_word))")
        .eq("micro_skill_key", skill).eq("row_status", "active").maybeSingle(),
      assignedRead,
      prefixWorkbookEnabled(skill) ? assignedRead.then(assigned => loadPendingPrefixWorkbookQueue(db, skill, {
        assignedWordIds: assigned.map(row => row.canonicalWordId), requests,
      })) : [],
      canonicalPrefixRevalidationEnabled(skill) ? loadStagedPrefixReviewWords(db, skill) : [],
    ]);
    prefixQueue = pending;
    for (const word of stagedWords) words.set(word.id, word.display_word);
    if (profile.error) throw new Error("Could not load the older prefix members.");
    // Assignment does not require a runtime member yet. Keep those words in
    // review until their canonical facts and lesson publication are complete.
    for (const row of pending) {
      words.set(row.wordId, row.payload.displayWord);
      pendingPrefixNotes.set(row.wordId, "Reviewed changes are waiting to be published. Open Preview and publish.");
      pendingPrefixBlockers.set(row.wordId, row.blockers);
    }
    const missingAssignedIds = [...new Set(assigned.map(row => row.canonicalWordId))].filter(id => !words.has(id));
    for (let offset = 0; offset < missingAssignedIds.length; offset += 100) {
      const assignedWords = await db.from("canonical_teaching_dictionary_words").select("id,display_word")
        .in("id", missingAssignedIds.slice(offset, offset + 100)).eq("row_status", "active");
      if (assignedWords.error) throw new Error("Could not load assigned prefix words for review.");
      for (const word of assignedWords.data) words.set(word.id, word.display_word);
    }
    const members = (profile.data?.canonical_teaching_dictionary_prefix_members ?? []) as unknown as {
      canonical_word_id: string; row_status: string; assignment_eligible: boolean;
      source_metadata?: { contentVersionId?: string };
      canonical_teaching_dictionary_words: { display_word: string } | null;
    }[];
    if (canonicalPrefixRevalidationEnabled(skill)) publishedPrefixPayloads = await loadPublishedPrefixPayloads(db, skill,
      members.filter(m => m.row_status === "active" && m.assignment_eligible)
        .map(m => ({ wordId: m.canonical_word_id, contentVersionId: m.source_metadata?.contentVersionId })));
    for (const member of members) {
      const word = member.canonical_teaching_dictionary_words?.display_word;
      if (word && member.row_status === "active" && member.assignment_eligible) words.set(member.canonical_word_id, word);
    }
    const profiles = ready.profiles.filter(profile => profile.productionEnabled);
    const vetoes = await loadCurrentPairDeassignments({ client: db, environmentKey: environment,
      pairs: [...words.keys()].map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) });
    if (canonicalPrefixRevalidationEnabled(skill)) for (const id of words.keys()) {
      if (!vetoes.has(canonicalPairKey(id, skill))) continue;
      words.delete(id);
      pendingPrefixNotes.delete(id);
    }
    const [selectable] = excludeDeassignedDynamicPrefixWords(profiles, vetoes);
    for (const word of selectable && selectable.wordsByCanonicalId.size >= 4 ? selectable.wordsByCanonicalId.values() : []) current.push({
      canonicalWordId: word.canonicalWordId, word: word.displayWord, base: word.baseWord,
      meaning: word.derivedMeaning, dictationSentence: word.dictationSentence,
    });
    blockedNote = "Review the word parts and family in the workbook, then resolve any missing facts in Bulk review before publishing.";
  } else if (routeId === "comparative_superlative_word_lab") {
    const pool = await loadComparativeSelectionPool({ client: db, environmentKey: environment, microSkillKey: skill as ComparativeMicroSkill });
    if (pool.status === "ready") {
      for (const family of pool.families) for (const word of [...family.words, ...(family.supportingWords ?? [])]) words.set(word.canonicalWordId, word.word);
      for (const family of pool.selectableFamilies.length >= 2 ? pool.selectableFamilies : []) for (const word of [...family.words, ...(family.supportingWords ?? [])]) current.push({
        canonicalWordId: word.canonicalWordId, word: word.word, base: family.words[0].word,
        senseId: word.facts?.senseId, meaning: word.facts?.meaning ?? family.meaning, dictationSentence: word.facts?.dictationSentence ?? "",
      });
    }
    const review = await loadComparativeReview(db, skill as ComparativeMicroSkill);
    for (const row of review.families) {
      for (const word of [...row.family.words, ...(row.family.supportingWords ?? [])]) if (!word.canonicalWordId.startsWith("missing:")) words.set(word.canonicalWordId,word.word);
      if (row.active && !row.blockers.length) continue;
      for (const word of [...row.family.words, ...(row.family.supportingWords ?? [])]) comparativeNotes.set(word.canonicalWordId,
        row.blockers.length ? row.blockers.join(" ") : "Publish the complete reviewed adjective set.");
    }
    blockedNote = "Confirm the reviewed base, comparative and superlative forms and publish approvals for all three forms.";
  } else {
    const publications = await db.from("adle_weak_vowel_content_publications").select("canonical_word_id,canonical_teaching_dictionary_words(display_word)")
      .eq("micro_skill_key", skill);
    if (publications.error) throw new Error("Could not load the schwa publications.");
    for (const row of publications.data as unknown as { canonical_word_id: string; canonical_teaching_dictionary_words: { display_word: string } | null }[]) {
      if (row.canonical_teaching_dictionary_words) words.set(row.canonical_word_id, row.canonical_teaching_dictionary_words.display_word);
    }
    if (lesson.activationEnabled) {
      const pool = await loadWeakVowelSelectionPool({ client: db, environmentKey: environment }, skill as WeakVowelMicroSkill);
      for (const word of pool.words.length >= 4 ? pool.words : []) current.push({
        canonicalWordId: word.canonicalWordId, word: word.spelling, base: "", meaning: word.definition, dictationSentence: word.sentence,
      });
    }
    blockedNote = "Check the schwa activity facts and recordings, then publish the word from its lesson section.";
  }
  const active = new Map(current.map(word => [word.canonicalWordId, word]));
  const entries = new Map(lesson.words.map(word => [word.id, word]));
  const facts = new Map<string, MultiSenseCsvBundle>();
  const lessonSenses = new Map<string, string[]>();
  const auditPrefix = prefixWorkbookEnabled(skill);
  const ids = auditPrefix || includeBundles ? [...words.keys()] : [];
  for (let at = 0; at < ids.length; at += 75) {
    const batch = ids.slice(at, at + 75);
    const [bundles, bindings] = await Promise.all([
      canonicalPrefixRevalidationEnabled(skill) && auditPrefix ? loadLessonRevalidationBundles(db, batch) : loadReviewedMeaningBundles(db, batch),
      auditPrefix ? db.from("teaching_dictionary_effective_lesson_sense_bindings")
        .select("canonical_word_id,sense_id").eq("environment_key", environment)
        .eq("micro_skill_key", skill).in("canonical_word_id", batch) : null,
    ]);
    if (bindings?.error) throw new Error("Could not check the prefix teaching meanings.");
    for (const bundle of bundles) facts.set(bundle.wordId, bundle);
    for (const binding of bindings?.data ?? []) lessonSenses.set(binding.canonical_word_id,
      [...(lessonSenses.get(binding.canonical_word_id) ?? []), binding.sense_id]);
  }
  const rows = [...words].flatMap(([id, word]) => {
    const entry = entries.get(id);
    const inPool = active.get(id);
    const issues = comparativeNotes.has(id) ? [comparativeNotes.get(id)!] : auditPrefix && canonicalPrefixRevalidationEnabled(skill) ? (() => {
      const selectedSenseId = requests.get(id)?.sense_id ?? (lessonSenses.get(id)?.length === 1 ? lessonSenses.get(id)![0] : undefined);
      const check = revalidateLessonFacts({ bundle: facts.get(id), skill, selectedSenseId, published: publishedPrefixPayloads.get(id) });
      return canonicalPrefixReviewMessages({state:check.status,issues:check.issues,
        legacyBlockers:entry?.blockers??[],pending:pendingPrefixNotes.has(id),pendingBlockers:pendingPrefixBlockers.get(id)??[]});
    })() : auditPrefix ? prefixReviewIssues(
      facts.get(id), requests.get(id)?.sense_id, lessonSenses.get(id) ?? [], inPool?.base,
    ) : [];
    if (pendingPrefixNotes.has(id) && !canonicalPrefixRevalidationEnabled(skill)) issues.push(pendingPrefixNotes.get(id)!);
    if (inPool && !issues.length) return [];
    return [{ id, word, href: issues.length ? `/admin/teaching-dictionary/${id}#td-overview`
      : entry?.editHref ?? `/admin/teaching-dictionary/${id}#td-route-${skill}`,
      note: [...new Set([...(inPool ? ["Active in the live lesson."] : []), ...issues,
        ...(auditPrefix && canonicalPrefixRevalidationEnabled(skill) ? [] : entry?.blockers ?? []),
        ...(inPool || auditPrefix && canonicalPrefixRevalidationEnabled(skill) ? [] : [blockedNote])])].join(" ") }];
  }).sort((a, b) => a.word.localeCompare(b.word, "en-GB"));
  const bundles: MultiSenseCsvBundle[] = includeBundles ? rows.map(row => facts.get(row.id) ?? ({
    wordId: row.id, displayWord: row.word, sourceSenseReviewedAt: "", analyses: [],
    senseSet: { pronunciations: [], senses: [{ id: "review", definition: "", partOfSpeech: "", pronunciationId: null }] },
  })) : [];
  return { current, rows, bundles, prefixQueue, title: prefixWorkbookEnabled(skill) ? prefixWorkbooks[skill].title : lesson.title, routeId, skill };
}

export function prefixReviewIssues(bundle: MultiSenseCsvBundle | undefined,
  requestedSense: string | null | undefined, boundSenses: string[], teachingBase?: string) {
  const senses = bundle?.senseSet.senses ?? [];
  const senseId = requestedSense ?? (requestedSense === undefined && boundSenses.length === 1
    ? boundSenses[0] : senses.length === 1 ? senses[0].id : undefined);
  const sense = senses.find(row => row.id === senseId);
  if (!sense && senses.length > 1) return ["Choose the teaching meaning to check its British IPA and family."];
  const issues: string[] = [];
  if (!sense || !bundle?.senseSet.pronunciations.some(row => row.id === sense.pronunciationId && row.ipa?.trim()))
    issues.push("Approve British IPA for the teaching meaning.");
  const sentence = sense?.dictationSentence;
  if (!sense || !bundle || !sentence?.trim() || !targetOccurrences(sentence, bundle.displayWord).includes(sense.dictationTargetTokenIndex ?? -1))
    issues.push("Approve a dictation sentence for the teaching meaning.");
  const analysis = bundle?.analyses.find(row => row.senseId === sense?.id);
  const approvedBase = analysis?.parts.find(part => part.id === analysis.componentPartId
    && (part.kind === "base" || part.kind === "root"));
  if (!analysis?.familyKey || analysis.relationshipKind !== "derived" || !approvedBase || (teachingBase && approvedBase.sourceText !== teachingBase))
    issues.push(teachingBase ? `Confirm the approved ${teachingBase} family for the teaching meaning.`
      : "Confirm the approved base family for the teaching meaning.");
  return issues;
}
