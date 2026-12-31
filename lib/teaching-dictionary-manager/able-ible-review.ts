import { reviewedSpellingFamilyMemberships } from "@/lib/teaching-dictionary-manager/spelling-family-memberships";
import { wiseMeaningBin } from "@/lib/adle/morphology/wise-meaning";
import { loadOusTeachingBase } from "./ous-teaching-base";
import { ousTeachingBaseLessonFacts } from "./ous-teaching-base-facts";
import { OUS_SKILL, ousMeaningChoiceKey, type OusMeaningChoice } from "./ous-meaning-activity";
import { loadOusMeaningChoices } from "./ous-meaning-choices";
import { reviewedSuffixWorkbookFacts, reviewedSuffixWorkbookBundle } from "./reviewed-suffix-workbook-facts";
import { loadNestedSuffixBases, nestedSuffixKey } from "./nested-suffix-base";
import { suffixLessonMorphology, nestedSuffixPartId, sameNestedSuffixBaseFacts } from "./nested-suffix-base-facts";
import { MENT_SKILL, MENT_PARTS_MEANING, mentExplanation } from "./ment-lesson-facts";
import { loadMentLessonChoices } from "./ment-lesson-choices";
import { loadReadyLessonPublication } from "./ready-lesson-publication";
import { loadCurrentPairDeassignments } from "@/lib/adle/word-skill-relationships/pair-decision-veto";
import { ingReviewEnvironment } from "./ing-staging-scope";
import { loadSuffixResolverTargets } from "@/lib/adle/morphology/suffix-resolver-targets";
import { canonicalPairKey } from "@/lib/adle/word-skill-relationships/pair-key";
import { loadSuffixPersonBase } from "./suffix-person-base";
import { suffixPersonBaseLessonFacts, suffixPersonBasePreviewFollowup } from "./suffix-person-base-facts";
import { ationVerbIngForm, canonicalAtionActivityMeaning } from "@/lib/adle/morphology/ation-activity-presentation";
import { suffixImmediateBaseLessonFacts, suffixImmediateBaseStressPattern } from "./suffix-immediate-base-facts";
import { loadSuffixImmediateBase } from "./suffix-immediate-base";
import { suffixAdjectiveLessonFacts } from "./suffix-adjective-source-facts";
import { loadSuffixAdjectiveSource } from "./suffix-adjective-source";
import { suffixTeachingPattern } from "@/lib/adle/morphology/suffix-teaching-pattern";
import { suffixReviewFirstEnabled, suffixCurriculumRuntimeEnabled, suffixCurriculumEnabled, suffixCurriculumDefinition } from "@/lib/adle/morphology/suffix-curriculum";
import { canonicalSuffixRevalidationEnabled } from "./lesson-revalidation-scope";
import { loadPublishedSuffixRuntimeFacts } from "./published-suffix-runtime-facts";
import { fingerprintSnapshotValue } from "@/lib/adle/composable-lesson/canonical-fingerprint";
import { draftLessonBundle, lessonFacts } from "./lesson-fact-revalidation";
import "server-only";

import { getSharedAffixProfileMapping } from "@/lib/adle/morphology/shared-affix-profile-registry";
import type { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ABLE_IBLE_ROUTE, ABLE_IBLE_SKILL, FUL_LESS_SKILL, suffixDictionaryOnly, type SuffixWorkbookFacts } from "./able-ible-workbook";
import { isSuffixWorkbookPilot } from "./bulk-review-scope";
import { emptyMetadata, emptyMorphology, DICTIONARY_BANDS, publicationBlockers, routeBlockers,
  routeWithSharedFacts, type WordDraftPayload, type RouteContentDraft } from "./contracts";
import { inheritFamilyPartMeanings } from "./family-part-meanings";
import { loadLessonReadiness } from "./lesson-preflight";
import { loadReviewedMeaningBundles } from "./multi-sense-export";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import { loadDynamicSuffixProfiles } from "@/lib/adle/morphology/dynamic-suffix-profile-loader";
import { loadSuffixReviewCandidates } from "./route-word-status-service";

type Db = ReturnType<typeof createServiceRoleClient>;
const zeroChild = "00000000-0000-4000-8000-000000000001";

export function suffixWorkbookIssues(facts: SuffixWorkbookFacts | undefined) {
  const issues: string[] = [];
  if (!(DICTIONARY_BANDS.ageBand as readonly string[]).includes(facts?.age_band ?? "")) issues.push("Choose the dictionary age band.");
  if (!(DICTIONARY_BANDS.frequencyBand as readonly string[]).includes(facts?.frequency_band ?? "")) issues.push("Choose the dictionary frequency band.");
  if (!(DICTIONARY_BANDS.complexityBand as readonly string[]).includes(facts?.complexity_band ?? "")) issues.push("Choose the dictionary complexity band.");
  if (facts?.has_schwa !== "Yes" && facts?.has_schwa !== "No") issues.push("Choose whether the British pronunciation has a schwa.");
  return issues;
}

export async function prepareAbleIbleWord(db: Db, bundle: MultiSenseCsvBundle, senseId: string, facts: SuffixWorkbookFacts, skill: string = ABLE_IBLE_SKILL) {
  if (!isSuffixWorkbookPilot(skill)) throw new Error("Suffix Bulk review is unavailable.");
  const wordId = bundle.wordId;
  const sense = bundle.senseSet.senses.find(item => item.id === senseId);
  const pronunciation = bundle.senseSet.pronunciations.find(item => item.id === sense?.pronunciationId);
  const analysis = bundle.analyses.find(item => item.senseId === senseId);
  if (!sense || !pronunciation || !analysis || !sense.dictationSentence || !Number.isInteger(sense.dictationTargetTokenIndex))
    throw new Error("Review the selected meaning, its pronunciation, word parts and dictation sentence.");

  const [profile, memberships, existing, word, metadata] = await Promise.all([
    db.from("canonical_teaching_dictionary_suffix_profiles").select("id,source_row_hash,meaning_bins").eq("micro_skill_key", skill)
      .eq("row_status", "active").eq("review_status", "approved_for_first_exposure").single(),
    reviewedSpellingFamilyMemberships(db, { wordIds: [wordId] }).select("family_key,component_part_id,base_meaning")
      .eq("canonical_word_id", wordId).eq("sense_id", senseId),
    db.from("teaching_dictionary_route_content_versions").select("id,draft_id,content")
      .eq("canonical_word_id", wordId).eq("route_id", ABLE_IBLE_ROUTE).eq("micro_skill_key", skill)
      .order("published_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle(),
    db.from("canonical_teaching_dictionary_words").select("source_category,source_name,source_url,source_licence,source_use_note,confidence")
      .eq("id", wordId).single(),
    db.from("canonical_teaching_dictionary_word_metadata").select("grapheme_notes,morphology_notes,irregularity_notes,written_syllable_breakdown")
      .eq("canonical_word_id", wordId).eq("row_status", "active").limit(1).maybeSingle(),
  ]);
  if (profile.error || memberships.error || existing.error || word.error || metadata.error) throw new Error("Could not load the current suffix profile and dictionary facts.");
  // Preserve the lesson's explicit component choice when a word retains more
  // than one approved family, rather than discarding its other root links.
  const savedPart = skill === "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"
    ? (existing.data?.content as RouteContentDraft | undefined)?.content.teachingFamilyPartId : undefined;
  const teachingMemberships = memberships.data.filter(link => analysis.familyKey
    ? link.family_key === analysis.familyKey : typeof savedPart === "string" && link.component_part_id === savedPart);
  if (teachingMemberships.length !== 1) throw new Error("Review the teaching family for this meaning.");
  const bins = profile.data.meaning_bins as { id: string }[];
  const nestedInput = { wordId, displayWord: bundle.displayWord, senseId, parts: analysis.parts, joins: analysis.joins, familyKey: analysis.familyKey, componentPartId: teachingMemberships[0].component_part_id };
  const nested = (await loadNestedSuffixBases(db, skill, [nestedInput])).get(nestedSuffixKey(nestedInput));
  const lessonMorphology = suffixLessonMorphology(bundle.displayWord, { parts: analysis.parts, joins: analysis.joins, transformations: analysis.transformations, wordSum: analysis.wordSum }, nested, skill);
  const lessonParts = lessonMorphology.parts;
  let suffixPart = lessonParts.at(-1);
  let suffix = suffixPart?.sourceText.toLowerCase();
  const mapping = getSharedAffixProfileMapping(skill);
  const sionWithIon = skill === "D4_MOR_SUFFIXES_SION" && suffix === "ion" && bundle.displayWord.endsWith("sion");
  const pattern = suffixCurriculumEnabled() && suffixCurriculumDefinition(skill)
    ? suffixTeachingPattern({ skill, word: bundle.displayWord, partOfSpeech: sense.partOfSpeech, parts: lessonParts,
      ...(["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(skill) ? { teachingFamilyPartId: teachingMemberships[0].component_part_id } : {}) }) : undefined;
  if (pattern?.targetSuffix && !(await loadSuffixResolverTargets(db,[{id:wordId,spelling:bundle.displayWord}],[skill])).has(canonicalPairKey(wordId,skill)))
    throw new Error("Approve an exact resolver mapping for this word and micro-skill. Its later suffix makes it target-only; it cannot be a filler.");
  if (pattern?.targetSuffix) { suffixPart = lessonParts.find(p => p.id === pattern.targetSuffix!.partId); suffix = suffixPart?.sourceText.toLowerCase(); }
  if (pattern?.endingOnly) suffix = pattern.form;
  if (pattern === null || !pattern?.endingOnly && suffixPart?.kind !== "suffix" || !suffix || (!pattern && !mapping?.forms.includes(suffix) && !sionWithIon))
    throw new Error("Check the approved part for the suffix taught in this lesson. Words with a later suffix require an approved resolver mapping and cannot be fillers.");
  const meaningBin = skill === FUL_LESS_SKILL
    ? bins.find(bin => bin.id === (suffix === "ful" ? "full_of" : suffix === "less" ? "without" : null))
    : skill === "D4_MOR_SUFFIXES_WISE" ? bins.find(bin => bin.id === wiseMeaningBin(suffixPart?.gloss))
    : bins.length === 1 ? bins[0] : undefined;
  if (!meaningBin) throw new Error(skill === "D4_MOR_SUFFIXES_WISE"
    ? "Choose In a particular way or direction or When thinking about something for the -wise suffix meaning."
    : "Choose the lesson’s meaning group in the route editor.");
  const parts = inheritFamilyPartMeanings(analysis.parts, memberships.data);
  const payload: WordDraftPayload = {
    displayWord: bundle.displayWord, senseSet: bundle.senseSet, definition: sense.definition,
    ...(nested ? { suffixNestedBase: nested } : {}),
    writtenSyllableBreakdown: metadata.data?.written_syllable_breakdown ?? "",
    dictationSentence: sense.dictationSentence, dictationTargetTokenIndex: sense.dictationTargetTokenIndex!,
    ageBand: facts.age_band, frequencyBand: facts.frequency_band, complexityBand: facts.complexity_band,
    metadata: { ...emptyMetadata(), syllables: String(pronunciation.spokenSyllableCount ?? ""),
      phoneme_hint: pronunciation.ipa, stress_pattern: pronunciation.stressPattern, has_schwa: facts.has_schwa === "Yes",
      grapheme_notes: metadata.data?.grapheme_notes ?? "", morphology_notes: metadata.data?.morphology_notes ?? "",
      irregularity_notes: metadata.data?.irregularity_notes ?? "", morphemes: analysis.wordSum },
    canonicalMorphology: { ...emptyMorphology(), analysisStatus: "approved", parts, joins: analysis.joins,
      transformations: analysis.transformations, wordSum: analysis.wordSum, rawPartOfSpeech: sense.partOfSpeech },
    provenance: { sourceCategory: word.data.source_category as WordDraftPayload["provenance"]["sourceCategory"],
      sourceName: word.data.source_name ?? "", sourceUrl: word.data.source_url ?? "", sourceLicence: word.data.source_licence ?? "",
      sourceUseNote: word.data.source_use_note ?? "", confidence: word.data.confidence as WordDraftPayload["provenance"]["confidence"] },
    skillKeys: [skill], skillSenseIds: { [skill]: senseId }, routeContents: [],
  };
  const targetParts = pattern?.targetSuffix ? lessonParts.slice(0, lessonParts.findIndex(p => p.id === pattern.targetSuffix!.partId) + 1) : lessonParts;
  const targetWord = pattern?.targetSuffix ? bundle.displayWord.slice(0, pattern.targetSuffix.end) : bundle.displayWord;
  // Named spelling reminders belong to the approved teaching pages, not to
  // the publication requirements of each independently reviewed exercise word.
  const needsBaseStress = skill === "D4_MOR_SUFFIXES_ATION" && targetParts.length === 2
    && ationVerbIngForm(targetParts[0].sourceText.toLowerCase(), sense.definition) === null;
  let immediateBaseSelection: { wordId: string; senseId: string } | undefined;
  if (facts.immediate_base_word_id || facts.immediate_base_sense_id) {
    if (!facts.immediate_base_word_id || !facts.immediate_base_sense_id) throw new Error("Choose the complete base word and its approved meaning.");
    immediateBaseSelection = { wordId: facts.immediate_base_word_id, senseId: facts.immediate_base_sense_id };
  } else if ((targetParts.length > 2 || needsBaseStress) && existing.data?.draft_id
    && ["D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(skill)) {
    // Preserve this lesson's explicit connection across revalidation and unchanged imports.
    const previous = await db.from("teaching_dictionary_manager_drafts").select("payload")
      .eq("id", existing.data.draft_id).eq("canonical_word_id", wordId).maybeSingle();
    if (previous.error) throw new Error("Could not read the saved complete-base meaning selection.");
    const source = (previous.data?.payload as WordDraftPayload | undefined)?.suffixImmediateBase;
    if (source) immediateBaseSelection = { wordId: source.wordId, senseId: source.senseId };
  }
  if (["D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(skill) && suffixCurriculumEnabled())
    // A prefixed bound-root analysis need not make a standalone English verb.
    // Reuse a complete reviewed verb when present; retain the canonical parts otherwise.
    payload.suffixImmediateBase = await loadSuffixImmediateBase(db, targetParts, analysis.familyKey,
      skill === "D4_MOR_SUFFIXES_ION_NOUNS" || skill === ABLE_IBLE_SKILL, skill === ABLE_IBLE_SKILL,
      { selection: immediateBaseSelection, includeSimple: needsBaseStress });
  if (skill === MENT_SKILL && parts.some(part => part.kind === "base") && suffixCurriculumEnabled())
    payload.suffixImmediateBase = await loadSuffixImmediateBase(db, targetParts, analysis.familyKey, false, true);
  if (skill === "D4_MOR_SUFFIXES_CIAN_PEOPLE" && suffixCurriculumEnabled())
    payload.suffixPersonBase = await loadSuffixPersonBase(db, targetParts, analysis.familyKey);
  if (skill === "D4_MOR_SUFFIXES_ATION" && !pattern?.targetSuffix) {
    const anchor = parts.find(part => part.kind === "base" || part.kind === "root");
    if (!anchor || anchor.kind === "root" && !payload.suffixImmediateBase)
      throw new Error("Review the complete base verb before publishing this -ation word.");
    if (!canonicalAtionActivityMeaning({ semanticBaseText: payload.suffixImmediateBase?.displayWord ?? anchor.sourceText,
      baseStressPattern: suffixImmediateBaseStressPattern(payload.suffixImmediateBase),
      derivedMeaning: sense.definition, parts: parts.map(part => ({ role: part.kind, sourceText: part.sourceText, gloss: part.gloss })) }))
      throw new Error("Choose The action of, The process of or The result of for the suffix. For an uncertain -ing spelling, resolve the complete base verb's approved pronunciation and stress.");
  }
  if (skill === "D4_MOR_SUFFIXES_LY_ALLY")
    payload.suffixAdjectiveSource = await loadSuffixAdjectiveSource(db, targetParts, analysis.familyKey, targetWord, "ly");
  if (skill === "D4_MOR_SUFFIXES_ITY")
    payload.suffixAdjectiveSource = await loadSuffixAdjectiveSource(db, targetParts, analysis.familyKey, targetWord, "ity");
  if (skill === "D4_MOR_SUFFIXES_ABLY_IBLY")
    payload.suffixAdjectiveSource = await loadSuffixAdjectiveSource(db, targetParts, analysis.familyKey, targetWord);
  if (skill === OUS_SKILL && suffixCurriculumEnabled())
    payload.suffixOusBase = await loadOusTeachingBase(db, targetParts, memberships.data.map(link => link.family_key));
  const ousChoice = skill === OUS_SKILL ? (await loadOusMeaningChoices(db, [wordId])).get(ousMeaningChoiceKey(wordId, senseId)) : undefined;
  if (pattern?.endingOnly && ousChoice?.activity !== "meaning_match") throw new Error("This approved whole-word analysis uses Meaning Match and spelling-ending practice. Choose Meaning Match; its Dictionary parts are retained.");
  if (skill === OUS_SKILL && !ousChoice) throw new Error("Choose Meaning change or Meaning Match in Bulk review or on this word’s Dictionary page. Saved facts and approvals are retained.");
  const previousMent = existing.data?.content as RouteContentDraft | undefined;
  const explanation = skill === MENT_SKILL ? mentExplanation(facts.parts_meaning_explanation
    ?? (previousMent?.content.partsMeaningSenseId === senseId ? previousMent.content.partsMeaningExplanation : "")) : "";
  const route = routeWithSharedFacts({ routeId: ABLE_IBLE_ROUTE, routeVersion: "v3", microSkillKey: skill,
    wordMeaning: "", wordSum: "", content: { meaningBinKey: meaningBin.id, expectedProfileId: profile.data.id,
      ...(ousChoice ? { meaningActivity: ousChoice.activity, meaningActivitySenseId: senseId } : {}),
      ...(skill === MENT_SKILL ? { partsMeaningPresentation: MENT_PARTS_MEANING, partsMeaningSenseId: senseId, partsMeaningExplanation: explanation } : {}),
      expectedSourceRowHash: profile.data.source_row_hash,
      ...(nested ? { teachingFamilyPartId: nestedSuffixPartId(nested) } : {}),
      ...(!nested && (["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(skill) || skill === ABLE_IBLE_SKILL && parts.filter(p => p.kind === "base" || p.kind === "root").length > 1)
        ? { teachingFamilyPartId: teachingMemberships[0].component_part_id } : {}) } }, payload);
  payload.routeContents = [route];
  const issues = [...publicationBlockers(payload, bundle.displayWord.toLowerCase()), ...routeBlockers(route, payload)];
  if (issues.length) throw new Error([...new Set(issues)].join(" "));

  return { payload, existing: existing.data };
}

export function sameSuffixLessonFacts(wordId: string, skill: string, incoming: WordDraftPayload, published: WordDraftPayload) {
  const senseId = incoming.skillSenseIds?.[skill];
  const route = (p: WordDraftPayload) => p.routeContents.find(r => r.routeId === ABLE_IBLE_ROUTE && r.microSkillKey === skill);
  return Boolean(senseId && published.skillSenseIds?.[skill] === senseId &&
    sameNestedSuffixBaseFacts(incoming.suffixNestedBase, published.suffixNestedBase) &&
    (skill !== OUS_SKILL || fingerprintSnapshotValue(ousTeachingBaseLessonFacts(incoming.suffixOusBase, incoming.canonicalMorphology.parts as import("./canonical-morphology").CanonicalPart[])) ===
      fingerprintSnapshotValue(ousTeachingBaseLessonFacts(published.suffixOusBase, published.canonicalMorphology.parts as import("./canonical-morphology").CanonicalPart[]))) &&
    fingerprintSnapshotValue(lessonFacts(draftLessonBundle(wordId, incoming), senseId)) ===
      fingerprintSnapshotValue(lessonFacts(draftLessonBundle(wordId, published), senseId)) &&
    route(incoming)?.content.meaningBinKey === route(published)?.content.meaningBinKey &&
    (skill !== OUS_SKILL || fingerprintSnapshotValue([route(incoming)?.content.meaningActivity ?? null, route(incoming)?.content.meaningActivitySenseId ?? null]) ===
      fingerprintSnapshotValue([route(published)?.content.meaningActivity ?? null, route(published)?.content.meaningActivitySenseId ?? null])) &&
    route(incoming)?.content.suffixVariant === route(published)?.content.suffixVariant &&
    route(incoming)?.content.teachingFamilyPartId === route(published)?.content.teachingFamilyPartId &&
    (skill !== MENT_SKILL || fingerprintSnapshotValue([route(incoming)?.content.partsMeaningPresentation ?? null, route(incoming)?.content.partsMeaningExplanation ?? null]) ===
      fingerprintSnapshotValue([route(published)?.content.partsMeaningPresentation ?? null, route(published)?.content.partsMeaningExplanation ?? null])) &&
    fingerprintSnapshotValue(suffixAdjectiveLessonFacts(incoming.suffixAdjectiveSource)) ===
      fingerprintSnapshotValue(suffixAdjectiveLessonFacts(published.suffixAdjectiveSource)) &&
    fingerprintSnapshotValue(suffixImmediateBaseLessonFacts(incoming.suffixImmediateBase, skill === "D4_MOR_SUFFIXES_ATION")) === fingerprintSnapshotValue(suffixImmediateBaseLessonFacts(published.suffixImmediateBase, skill === "D4_MOR_SUFFIXES_ATION")) &&
    fingerprintSnapshotValue(suffixPersonBaseLessonFacts(incoming.suffixPersonBase)) === fingerprintSnapshotValue(suffixPersonBaseLessonFacts(published.suffixPersonBase)));
}

export async function stageAbleIbleWord(db: Db, actor: string, bundle: MultiSenseCsvBundle, senseId: string, facts: SuffixWorkbookFacts, skill: string = ABLE_IBLE_SKILL, reviewedWorkbook = false) {
  const sourceReference = reviewedWorkbook ? "Reviewed suffix Bulk review" : "Approved suffix dictionary review";
  const wordId = bundle.wordId;
  const { payload, existing } = await prepareAbleIbleWord(db, bundle, senseId, facts, skill);
  const membership = await db.from("canonical_teaching_dictionary_suffix_members").select("source_metadata")
    .eq("suffix_profile_id", payload.routeContents[0].content.expectedProfileId as string)
    .eq("canonical_word_id", wordId).eq("row_status", "active").eq("assignment_eligible", true).maybeSingle();
  if (membership.error) throw new Error("Could not check the current suffix publication.");
  const versionId = (membership.data?.source_metadata as { contentVersionId?: string } | null)?.contentVersionId;
  if (versionId) {
    const published = (await loadPublishedSuffixRuntimeFacts(db, skill, [{ wordId, contentVersionId: versionId }])).get(wordId);
    if (published && sameSuffixLessonFacts(wordId, skill, payload, published.payload)) return;
  }
  const latest = existing?.content as RouteContentDraft | null;
  const rolledBack = existing?.id ? await db.from("teaching_dictionary_route_content_rollbacks")
    .select("content_version_id").eq("content_version_id", existing.id).maybeSingle() : null;
  if (rolledBack?.error) throw new Error("Could not check whether the suffix draft was rolled back.");
  const previous = existing?.draft_id && latest && !rolledBack?.data ? await db.from("teaching_dictionary_manager_drafts").select("id,payload,source_reference")
    .eq("canonical_word_id", wordId).order("created_at", { ascending: false }).limit(1).maybeSingle() : null;
  if (previous?.error) throw new Error("Could not check the latest suffix draft.");
  const { semanticJson } = await import("@/lib/adle/inflection/semantic-json");
  let draftId = previous?.data?.id === existing?.draft_id && (!reviewedWorkbook || previous?.data?.source_reference === sourceReference) &&
    semanticJson(previous?.data?.payload ?? null) === semanticJson(payload) ? existing?.draft_id : undefined;
  if (draftId && existing?.id) {
    const [review, current] = await Promise.all([
      db.from("teaching_dictionary_route_content_reviews").select("dictionary_fingerprint")
        .eq("content_version_id", existing.id).maybeSingle(),
      db.rpc("teaching_dictionary_route_dictionary_fingerprint", { p_word: wordId }),
    ]);
    if (review.error || current.error || !current.data)
      throw new Error("Could not verify the pending suffix review against current Dictionary facts.");
    // A metadata repair can leave the same payload with a stale review receipt.
    // Rebuild from approved facts instead of retrying an immutable old receipt.
    if (review.data?.dictionary_fingerprint !== current.data) draftId = undefined;
  }
  if (!draftId) {
    const draft = await db.from("teaching_dictionary_manager_drafts").insert({
      canonical_word_id: wordId, normalised_word: bundle.displayWord.toLowerCase(), dialect_code: "en-GB", payload,
      source_kind: "manual", source_reference: sourceReference, created_by: actor,
    }).select("id").single();
    if (draft.error) throw new Error("Could not save the reviewed suffix draft.");
    draftId = draft.data.id;
  }
  const overview = await db.rpc("review_teaching_dictionary_overview", { p_draft: draftId, p_actor: actor });
  if (overview.error) throw new Error("Could not record the reviewed dictionary facts.");
  const version = await db.rpc("stage_teaching_dictionary_route_draft", { p_draft: draftId, p_actor: actor });
  if (version.error || !version.data?.[0]) throw new Error("Could not stage the suffix lesson facts.");
  const review = await db.rpc("review_teaching_dictionary_route_content", { p_content_version: version.data[0], p_actor: actor });
  if (review.error) throw new Error("Could not record the suffix lesson approval.");
}

export async function loadAbleIbleActivePool(db: Db, skill: string) {
  if (!isSuffixWorkbookPilot(skill)) throw new Error("Suffix Bulk review is unavailable.");
  const pool = await loadDynamicSuffixProfiles(db, zeroChild, { microSkillKeys: [skill], allowLegacyAbleIble: true });
  return summarizeSuffixPool(pool, skill);
}

function summarizeSuffixPool(pool: Awaited<ReturnType<typeof loadDynamicSuffixProfiles>>, skill: string) {
  const profile = pool.profiles.find(profile => profile.productionEnabled);
  const current = [...(profile?.wordsByCanonicalId.values() ?? [])]
    .filter(word => profile?.preservedLegacyRuntime || !suffixDictionaryOnly(skill) || pool.dictionaryReadyWordIds.has(word.canonicalWordId))
    .map(word => ({
      canonicalWordId: word.canonicalWordId, word: word.displayWord, base: word.semanticBaseText,
      meaning: word.derivedMeaning, dictationSentence: word.dictationSentence,
    }));
  return { current, dictionaryReadyWordIds: pool.dictionaryReadyWordIds };
}

export async function loadAbleIbleReview(db: Db, skill: string = ABLE_IBLE_SKILL) {
  if (!isSuffixWorkbookPilot(skill)) throw new Error("Suffix Bulk review is unavailable.");
  const liveSuffixPool = loadDynamicSuffixProfiles(db, zeroChild, { microSkillKeys: [skill], allowLegacyAbleIble: true });
  const lessonPromise = loadLessonReadiness({
    routeId: ABLE_IBLE_ROUTE, microSkillKey: skill, liveSuffixPool: { skill, result: liveSuffixPool },
  }).then(([lesson]) => lesson);
  const heldForActivation = suffixReviewFirstEnabled() && !suffixCurriculumRuntimeEnabled(skill);
  const [live, lesson, candidates, prepared] = await Promise.all([
    liveSuffixPool,
    lessonPromise,
    loadSuffixReviewCandidates(db, ABLE_IBLE_ROUTE, skill, lessonPromise),
    heldForActivation ? loadDynamicSuffixProfiles(db, zeroChild, { microSkillKeys: [skill], curriculumPreview: true, allowLegacyAbleIble: true }) : Promise.resolve(null),
  ]);
  if (!lesson) throw new Error("Suffix Bulk review requires a registered lesson.");
  const pool = summarizeSuffixPool(live, skill);
  const { current } = pool;
  if (prepared) for (const id of prepared.dictionaryReadyWordIds) pool.dictionaryReadyWordIds.add(id);
  const inPool = new Set(current.map(word => word.canonicalWordId));
  const candidatesById = new Map(candidates.map(word => [word.wordId, word]));
  const entries = new Map(lesson.words.map(word => [word.id, word]));
  const ids = new Set([...inPool, ...entries.keys(), ...candidates.filter(word =>
    word.relationshipApproved || word.familyMeaningReview || word.reviewRequested).map(word => word.wordId)]);
  const environment = ingReviewEnvironment();
  const deassigned = environment ? await loadCurrentPairDeassignments({ client: db, environmentKey: environment,
    pairs: [...ids].map(canonicalWordId => ({ canonicalWordId, microSkillKey: skill })) }) : new Set<string>();
  const rows = [...ids].flatMap(id => {
    if (deassigned.has(canonicalPairKey(id, skill))) return [];
    const entry = entries.get(id);
    const candidate = candidatesById.get(id);
    const currentlyUsed = inPool.has(id);
    const issues = candidate?.overviewCandidate?.status === "not_match" ? ["The selected meaning and parts do not match this lesson."]
      : candidate?.overviewCandidate?.issues.map(issue => issue.message) ?? [];
    const familyIssue = candidate?.familyMeaningReview
      ? `The family meaning for “${candidate.familyMeaningReview}” changed. Confirm the teaching family.` : null;
    const ready = Boolean(entry?.ready && entry.reviewedDraftId && !familyIssue && !issues.length);
    if (!entry?.reviewedDraftId && pool.dictionaryReadyWordIds.has(id) && !familyIssue && !entry?.blockers.length && !issues.length) return [];
    const blockers = [...new Set([...(entry?.blockers ?? []), ...issues, ...(familyIssue ? [familyIssue] : [])])];
    if (!ready && candidate?.overviewCandidate?.status !== "not_match" && !candidate?.overviewCandidate?.evidence.some(fact => fact.includes("linked to a reviewed family")) &&
      !blockers.some(message => message.includes("family"))) blockers.push("Confirm the teaching family for this meaning.");
    if (!ready && !blockers.length) blockers.push("Approve the teaching meaning and publish the word for this micro-skill.");
    return [{ id, currentlyUsed, status: ready ? "Ready to publish" : canonicalSuffixRevalidationEnabled(skill) && candidate?.overviewCandidate?.status === "not_match" ? "Lesson decision needed" : "Needs review",
      note: [currentlyUsed ? "Currently used in ADLE." : "", ready ? "Ready to publish." : blockers.join(" ")].filter(Boolean).join(" "),
      word: candidate?.displayWord ?? entry?.word ?? current.find(word => word.canonicalWordId === id)?.word ?? id }];
  });
  rows.sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.id.localeCompare(b.id));
  const followups = skill === "D4_MOR_SUFFIXES_CIAN_PEOPLE" ? lesson.words.flatMap(word => {
    if (deassigned.has(canonicalPairKey(word.id, skill))) return [];
    const note = suffixPersonBasePreviewFollowup(word.contentPreview);
    return note ? [{ id: word.id, word: word.word, note }] : [];
  }) : [];
  const publication = await loadReadyLessonPublication(db, { routeId: ABLE_IBLE_ROUTE, microSkillKey: skill }, lesson);
  return { lesson: { ...publication.lesson, words: publication.review.words }, current,
    rows: rows.map(row => publication.heldWordIds.includes(row.id) && row.status === "Ready to publish"
      ? { ...row, status: "Needs review", note: "A newer lesson draft is waiting for review. Saved Dictionary approvals are retained." } : row), followups,
    heldReviewCount: publication.heldVersionIds.length, heldForActivation,
    preparedWordCount: prepared ? summarizeSuffixPool(prepared, skill).current.length : 0 };
}

export async function loadAbleIbleWorkbook(db: Db, ids: string[], skill?: string, reviewedDrafts: ReadonlyMap<string, string> = new Map()) {
  if (!ids.length) return { bundles: [], suffixFacts: new Map<string, SuffixWorkbookFacts>(), mentExplanations: new Map<string, string>(), ousMeaningChoices: new Map<string, OusMeaningChoice>() };
  const [reviewed, words, metadata] = await Promise.all([
    loadReviewedMeaningBundles(db, ids),
    db.from("canonical_teaching_dictionary_words").select("id,display_word,age_band,frequency_band,complexity_band").in("id", ids),
    db.from("canonical_teaching_dictionary_word_metadata").select("canonical_word_id,has_schwa").in("canonical_word_id", ids).eq("row_status", "active"),
  ]);
  if (words.error || metadata.error) throw new Error("Could not export the suffix workbook facts.");
  let bundles = ids.flatMap(id => {
    const bundle = reviewed.find(row => row.wordId === id);
    if (bundle) return [bundle];
    const word = words.data.find(row => row.id === id);
    return word ? [{ wordId: id, displayWord: word.display_word, sourceSenseReviewedAt: "",
      senseSet: { senses: [{ id: "review", definition: "", partOfSpeech: "", pronunciationId: "standard" }],
        pronunciations: [{ id: "standard", ipa: "", stressPattern: "", spokenSyllableCount: null }] }, analyses: [] }] : [];
  });
  const suffixFacts = new Map(words.data.map(word => {
    const value = metadata.data.find(row => row.canonical_word_id === word.id)?.has_schwa;
    return [word.id, { age_band: word.age_band ?? "", frequency_band: word.frequency_band ?? "",
      complexity_band: word.complexity_band ?? "", has_schwa: value == null ? "" : value ? "Yes" : "No" }];
  }));
  // Reuse the exact draft already verified by this page's readiness read; never
  // pull an arbitrary newer draft or copy its word parts into the Dictionary.
  const missing = ids.filter(id => { const facts = suffixFacts.get(id); return reviewedDrafts.has(id) && facts
    && (!facts.age_band || !facts.frequency_band || !facts.complexity_band || !facts.has_schwa
      || bundles.find(bundle => bundle.wordId === id)?.analyses.some(analysis => !analysis.familyKey && (analysis.familyLinks?.length ?? 0) > 1)); });
  for (let offset = 0; offset < missing.length; offset += 75) {
    const batch = missing.slice(offset, offset + 75);
    const saved = await db.from("teaching_dictionary_manager_drafts").select("id,payload")
      .in("id", batch.map(id => reviewedDrafts.get(id)!));
    if (saved.error) throw new Error("Could not load the saved workbook bands and schwa reviews.");
    for (const id of batch) {
      const draft = saved.data.find(row => row.id === reviewedDrafts.get(id));
      if (draft) {
        const payload = draft.payload as WordDraftPayload;
        suffixFacts.set(id, reviewedSuffixWorkbookFacts(suffixFacts.get(id)!, payload));
        if (skill) bundles = bundles.map(bundle => bundle.wordId === id ? reviewedSuffixWorkbookBundle(bundle, payload, skill) : bundle);
      }
    }
  }
  const mentChoices = skill === MENT_SKILL ? await loadMentLessonChoices(db, ids) : new Map();
  const mentExplanations = new Map<string, string>();
  for (const [wordId, choice] of mentChoices) if (choice.senseId) mentExplanations.set(`${wordId}:${choice.senseId}`, choice.explanation);
  const ousMeaningChoices = skill === OUS_SKILL ? await loadOusMeaningChoices(db, ids) : new Map<string, OusMeaningChoice>();
  return { bundles, suffixFacts, mentExplanations, ousMeaningChoices };
}
