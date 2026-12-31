import { DIA_PREFIX_SKILL, diaSuffixOnlyRemainder } from "./dia-prefix";
import { suffixPayloadMorphology } from "./nested-suffix-base-facts";
import { suffixPersonBaseMeaning, suffixPersonBaseFollowup } from "./suffix-person-base-facts";
import { MENT_SKILL, MENT_PARTS_MEANING, mentExplanation } from "./ment-lesson-facts";
import { isOusWholeWordAnalysis } from "@/lib/adle/morphology/ous-whole-word";
import { ousTeachingBaseMeaning, type OusTeachingBase } from "./ous-teaching-base-facts";
import { suffixImmediateBaseMeaning } from "./suffix-immediate-base-facts";
import type { SuffixSpellingReference } from "./suffix-spelling-reference-facts";
import { suffixAdjectiveMeaning, type SuffixAdjectiveSource } from "./suffix-adjective-source-facts";
import { suffixTeachingPattern } from "@/lib/adle/morphology/suffix-teaching-pattern";
import { suffixCurriculumEnabled, suffixCurriculumDefinition } from "@/lib/adle/morphology/suffix-curriculum";
import { joinedPartSurface } from "@/lib/adle/morphology/part-surface";
import { isRootReviewSkill, rootWorkflow } from "./root-workflow";
import { canonicalStructureBlockers, dictationVariantBlockers, dictationVariants, generatedWordSum, targetOccurrences, writtenSyllableBlockers, type DictationVariant, type ReviewedTransformation } from "./authoring";
import { ADLE_CURRICULUM_ROUTE_REGISTRY, type CurriculumRouteDefinition } from "@/lib/adle/curriculum-readiness/route-registry";
import { weakVowelRouteBlockers } from "./weak-vowel-authoring";
import { auditCanonicalMorphology } from "./canonical-morphology";
import { compoundLessonParts } from "./compound-lesson-parts";
import { PART_OF_SPEECH_OPTIONS } from "./part-of-speech-options";
import { ING_RULE_FOR_SKILL, ingStem, type IngMicroSkill } from "@/lib/adle/ing/contracts";

export const WORD_METADATA_FIELDS = [
  "syllables", "phoneme_hint", "grapheme_notes", "stress_pattern", "morphemes",
  "morphology_notes", "irregularity_notes",
] as const;

/** Approved dictionary bands. Historical values remain readable until review. */
export const DICTIONARY_BANDS = {
  ageBand: ["early_primary", "middle_primary", "upper_primary", "lower_secondary", "mid_secondary", "later_review"],
  frequencyBand: ["high", "medium", "low"],
  complexityBand: ["low", "medium", "high"],
} as const;

export type WordMetadataField = (typeof WORD_METADATA_FIELDS)[number];
export type WordMetadata = Record<WordMetadataField, string> & { has_schwa: boolean | null };

export type RouteContentDraft = {
  routeId: string;
  routeVersion: string;
  microSkillKey: string;
  wordMeaning: string;
  wordSum: string;
  content: Record<string, unknown>;
};

/** Published versions store the route draft wrapper; older submissions store just its facts. */
export function routeContentFromStoredRow(row: {
  route_id: string; route_version: string; micro_skill_key: string; content: unknown;
}): RouteContentDraft {
  const stored = row.content && typeof row.content === "object" && !Array.isArray(row.content)
    ? row.content as Record<string, unknown> : {};
  const facts = stored.content && typeof stored.content === "object" && !Array.isArray(stored.content)
    ? stored.content as Record<string, unknown> : stored;
  return {
    routeId: row.route_id, routeVersion: row.route_version, microSkillKey: row.micro_skill_key,
    wordMeaning: typeof stored.wordMeaning === "string" ? stored.wordMeaning : typeof facts.wordMeaning === "string" ? facts.wordMeaning : "",
    wordSum: typeof stored.wordSum === "string" ? stored.wordSum : typeof facts.wordSum === "string" ? facts.wordSum : "",
    content: facts,
  };
}

export type WordDraftPayload = {
  senseSet?: import("./senses").DictionarySenseSet;
  displayWord: string;
  definition: string;
  dictationSentence: string;
  dictationTargetTokenIndex: number;
  dictationVariants?: DictationVariant[];
  writtenSyllableBreakdown?: string;
  ageBand: string;
  frequencyBand: string;
  complexityBand: string;
  metadata: WordMetadata;
  canonicalMorphology: {
    rawSegmentation: string;
    rawPartOfSpeech: string;
    parts: unknown[];
    featureKeys: unknown[];
    joins: unknown[];
    transformationNotes: string;
    transformations?: ReviewedTransformation[];
    wordSum: string;
    analysisStatus: "in_review" | "approved" | "not_applicable" | "rejected";
    reviewNotes: string;
  };
  provenance: {
    sourceCategory: "internal_authored" | "internal_reviewed_seed" | "public_domain" | "open_licensed" | "licensed_vendor" | "reference_only" | "ai_assisted_draft";
    sourceName: string;
    sourceUrl: string;
    sourceLicence: string;
    sourceUseNote: string;
    confidence: "low" | "medium" | "high";
  };
  skillKeys: string[];
  /** CSV lesson proposals; importing facts does not itself approve these pairs. */
  requestedSkillKeys?: string[];
  /** The reviewed meaning selected for each micro-skill lesson. */
  skillSenseIds?: Record<string, string>;
  /** Immutable approved shared adjective facts used by -ably/-ibly transfer. */
  suffixAdjectiveSource?: SuffixAdjectiveSource;
  suffixImmediateBase?: SuffixAdjectiveSource;
  /** Frozen approved complete-base family; canonical root parts are retained. */
  suffixOusBase?: OusTeachingBase;
  suffixNestedBase?: import("./nested-suffix-base-facts").NestedSuffixBase;
  suffixPersonBase?: SuffixAdjectiveSource;
  /** Approved whole-word reminders, frozen separately from suffix targets. */
  suffixSpellingReferences?: SuffixSpellingReference[];
  rootFamilyReview?: {
    familyKey: string;
    rootDefinition: string;
    originLanguage: string;
    pronunciationApplicability: "reviewed" | "not_applicable";
    pronunciationIpa: string;
  };
  freeBaseFamilyReview?: {
    familyKey: string;
    basePartOfSpeech: string;
  };
  routeContents: RouteContentDraft[];
};

/** Preflight reads historical JSON rows. Check their shape before calling the
 * authoring validators, which expect a complete editor payload. */
export function isStructurallyUsableWordDraftPayload(value: unknown): value is WordDraftPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const metadata = row.metadata as Record<string, unknown> | null;
  const morphology = row.canonicalMorphology as Record<string, unknown> | null;
  const provenance = row.provenance as Record<string, unknown> | null;
  const rootFamilyReview = row.rootFamilyReview as Record<string, unknown> | undefined;
  const freeBaseFamilyReview = row.freeBaseFamilyReview as Record<string, unknown> | undefined;
  return ["displayWord", "definition", "dictationSentence", "ageBand", "frequencyBand", "complexityBand"]
    .every((key) => typeof row[key] === "string")
    && Number.isInteger(row.dictationTargetTokenIndex)
    && Array.isArray(row.skillKeys)
    && (row.requestedSkillKeys === undefined || Array.isArray(row.requestedSkillKeys)
      && row.requestedSkillKeys.every((key: unknown) => typeof key === "string"))
    && Array.isArray(row.routeContents)
    && (row.senseSet === undefined || Boolean(row.senseSet) && typeof row.senseSet === "object"
      && !Array.isArray(row.senseSet)
      && Array.isArray((row.senseSet as Record<string, unknown>).senses)
      && Array.isArray((row.senseSet as Record<string, unknown>).pronunciations))
    && (row.skillSenseIds === undefined || Boolean(row.skillSenseIds) && typeof row.skillSenseIds === "object"
      && !Array.isArray(row.skillSenseIds))
    && Boolean(metadata) && !Array.isArray(metadata)
    && WORD_METADATA_FIELDS.every((key) => typeof metadata?.[key] === "string")
    && (metadata?.has_schwa === null || typeof metadata?.has_schwa === "boolean")
    && Boolean(morphology) && !Array.isArray(morphology)
    && ["parts", "featureKeys", "joins"].every((key) => Array.isArray(morphology?.[key]))
    && ["rawSegmentation", "rawPartOfSpeech", "transformationNotes", "wordSum", "analysisStatus", "reviewNotes"]
      .every((key) => typeof morphology?.[key] === "string")
    && Boolean(provenance) && !Array.isArray(provenance)
    && ["sourceCategory", "sourceName", "sourceUrl", "sourceLicence", "sourceUseNote", "confidence"]
      .every((key) => typeof provenance?.[key] === "string")
    && (rootFamilyReview === undefined || Boolean(rootFamilyReview) && !Array.isArray(rootFamilyReview)
      && ["familyKey", "rootDefinition", "originLanguage", "pronunciationApplicability", "pronunciationIpa"]
        .every((key) => typeof rootFamilyReview[key] === "string"))
    && (freeBaseFamilyReview === undefined || Boolean(freeBaseFamilyReview) && !Array.isArray(freeBaseFamilyReview)
      && ["familyKey", "basePartOfSpeech"].every((key) => typeof freeBaseFamilyReview[key] === "string"));
}

export function normaliseWord(value: string) {
  return value.trim().toLocaleLowerCase("en-GB").replace(/[’ʼ]/g, "'");
}

export function routeForSkill(key: string, definitions: readonly CurriculumRouteDefinition[] = ADLE_CURRICULUM_ROUTE_REGISTRY) {
  if (isRootReviewSkill(key)) return definitions.find(route => route.routeId === rootWorkflow(key).routeId && route.supportedMicroSkillKeys.includes(key)) ?? null;
  return definitions.find((route) => route.routeId === "homophone_contextual_choice"
    && route.supportedMicroSkillKeys.includes(key)) ?? definitions.find((route) => route.routeId !== "generic_composer"
    && route.supportedMicroSkillKeys.includes(key)) ?? null;
}

export function emptyMetadata(): WordMetadata {
  return {
    syllables: "", phoneme_hint: "", grapheme_notes: "", stress_pattern: "",
    morphemes: "", morphology_notes: "", irregularity_notes: "", has_schwa: null,
  };
}

export function emptyMorphology(): WordDraftPayload["canonicalMorphology"] {
  return { rawSegmentation: "", rawPartOfSpeech: "", parts: [], featureKeys: [], joins: [],
    transformationNotes: "", wordSum: "", analysisStatus: "in_review", reviewNotes: "" };
}

export function validateDraft(payload: WordDraftPayload, normalisedWord: string) {
  const errors: string[] = [];
  if (!normalisedWord || normalisedWord.length > 100 || !/^[\p{L}' -]+$/u.test(normalisedWord)) errors.push("Enter a valid dictionary word.");
  if (!payload.displayWord.trim()) errors.push("Display word is required.");
  if (payload.skillKeys.length !== new Set(payload.skillKeys).size) errors.push("Each micro skill may be selected once.");
  if (payload.skillKeys.some((key) => !/^D[0-9]_[A-Z0-9_]+$/.test(key))) errors.push("A micro skill key is invalid.");
  if (payload.requestedSkillKeys && (payload.requestedSkillKeys.length !== new Set(payload.requestedSkillKeys).size
    || payload.requestedSkillKeys.some((key) => !/^D[0-9]_[A-Z0-9_]+$/.test(key))))
    errors.push("An imported micro skill request is invalid or repeated.");
  if (payload.definition.length > 2000 || payload.dictationSentence.length > 2000) errors.push("Definition or dictation is too long.");
  if (payload.routeContents.some((route) => !route.routeId || !route.routeVersion || !route.microSkillKey)) errors.push("Route identity is incomplete.");
  if (!payload.provenance || !["internal_authored", "internal_reviewed_seed", "public_domain", "open_licensed", "licensed_vendor", "reference_only", "ai_assisted_draft"].includes(payload.provenance.sourceCategory)
    || !["low", "medium", "high"].includes(payload.provenance.confidence)) errors.push("Source provenance is incomplete.");
  if (!payload.canonicalMorphology || !Array.isArray(payload.canonicalMorphology.parts)
    || !Array.isArray(payload.canonicalMorphology.featureKeys) || !Array.isArray(payload.canonicalMorphology.joins)
    || !["in_review", "approved", "not_applicable", "rejected"].includes(payload.canonicalMorphology.analysisStatus)) errors.push("Canonical morphology is invalid.");
  if (payload.rootFamilyReview) {
    const root = payload.rootFamilyReview;
    const rootParts = payload.canonicalMorphology.parts.filter((part) => part && typeof part === "object"
      && (part as Record<string, unknown>).kind === "root");
    if (!/^[a-z0-9_]+$/u.test(root.familyKey) || !root.rootDefinition.trim()
      || !root.originLanguage.trim() || rootParts.length !== 1
      || !["reviewed", "not_applicable"].includes(root.pronunciationApplicability)
      || root.pronunciationApplicability === "reviewed" && !root.pronunciationIpa.trim()
      || root.pronunciationApplicability === "not_applicable" && Boolean(root.pronunciationIpa.trim()))
      errors.push("Complete the reviewed bound-root family entry.");
  }
  if (payload.freeBaseFamilyReview) {
    const family = payload.freeBaseFamilyReview;
    const baseParts = payload.canonicalMorphology.parts.filter((part) => part && typeof part === "object"
      && (part as Record<string, unknown>).kind === "base");
    if (baseParts.length !== 1 || (family.familyKey && !/^[a-z0-9_]+$/u.test(family.familyKey))
      || (family.basePartOfSpeech && !PART_OF_SPEECH_OPTIONS.some((option) => option.value === family.basePartOfSpeech)))
      errors.push("Select one approved free-base family or provide its base part of speech.");
  }
  if (payload.rootFamilyReview && payload.freeBaseFamilyReview)
    errors.push("Choose either a free-base family or a bound-root family.");
  return errors;
}

export function publicationBlockers(payload: WordDraftPayload, normalisedWord: string,
  options: { requireCanonicalParts?: boolean } = {}) {
  const blockers = validateDraft(payload, normalisedWord);
  if (!payload.definition.trim()) blockers.push("Add a dictionary definition.");
  if (!payload.ageBand.trim()) blockers.push("Set the age band.");
  if (!payload.frequencyBand.trim()) blockers.push("Set the frequency band.");
  if (!payload.dictationSentence.trim()) blockers.push("Add a dictation sentence.");
  if (payload.provenance.sourceCategory === "reference_only") blockers.push("Reference-only sources cannot publish a teaching word.");
  if (["open_licensed", "licensed_vendor"].includes(payload.provenance.sourceCategory) && !payload.provenance.sourceLicence.trim()) blockers.push("Record the source licence.");
  if (payload.canonicalMorphology.analysisStatus === "approved" && (!payload.canonicalMorphology.wordSum.trim() || payload.canonicalMorphology.parts.length === 0)) blockers.push("Approved canonical morphology needs a word sum and parts.");
  const tokens = payload.dictationSentence.match(/[\p{L}]+(?:['’ʼ-][\p{L}]+)*/gu) ?? [];
  const targetLength = normalisedWord.split(/\s+/u).length;
  const target = normaliseWord(tokens.slice(payload.dictationTargetTokenIndex,
    payload.dictationTargetTokenIndex + targetLength).join(" "));
  if (payload.dictationSentence.trim() && target !== normalisedWord) {
    blockers.push("The dictation target must be the dictionary word or phrase.");
  }
  blockers.push(...dictationVariantBlockers(normalisedWord, dictationVariants(payload)));
  blockers.push(...canonicalStructureBlockers(payload.canonicalMorphology,payload.displayWord));
  if (options.requireCanonicalParts) {
    for (const [key, label] of [["ageBand", "age"], ["frequencyBand", "frequency"],
      ["complexityBand", "complexity"]] as const) {
      if (!(DICTIONARY_BANDS[key] as readonly string[]).includes(payload[key]))
        blockers.push(`Choose a reviewed ${label} band.`);
    }
    if (payload.canonicalMorphology.analysisStatus === "approved") {
      if (auditCanonicalMorphology({ parts: payload.canonicalMorphology.parts,
        joins: payload.canonicalMorphology.joins, displayWord: payload.displayWord,
        linkedToFamily: false }).status !== "canonical")
        blockers.push("Review word parts in the canonical editor before approval.");
      if (payload.canonicalMorphology.wordSum.trim() !==
        generatedWordSum(payload.canonicalMorphology.parts, payload.displayWord))
        blockers.push("The canonical word sum must match the reviewed word parts and spelling.");
    } else if (payload.canonicalMorphology.analysisStatus === "not_applicable") {
      if (payload.canonicalMorphology.parts.length || payload.canonicalMorphology.joins.length ||
        payload.canonicalMorphology.wordSum.trim())
        blockers.push("Remove word parts and word sum when morphology does not apply.");
    } else blockers.push("Review canonical morphology before approval.");
  }
  if (payload.writtenSyllableBreakdown !== undefined) {
    if (payload.canonicalMorphology.analysisStatus !== "approved" || payload.canonicalMorphology.parts.length === 0) blockers.push("Review the canonical morphology parts.");
    if (!payload.canonicalMorphology.rawPartOfSpeech.trim()) blockers.push("Add the word's part of speech.");
    if (payload.canonicalMorphology.parts.some(raw => !raw || typeof raw !== "object" || !String((raw as Record<string, unknown>).gloss ?? "").trim())) blockers.push("Add a reviewed meaning for each morphology part.");
  }

  if(payload.writtenSyllableBreakdown !== undefined && !payload.writtenSyllableBreakdown.trim())blockers.push("Add reviewed spoken syllable divisions.");
  const primary=dictationVariants(payload)[0];
  if(primary && (primary.sentence!==payload.dictationSentence || primary.targetTokenIndex!==payload.dictationTargetTokenIndex))blockers.push("The primary dictation variant must match the canonical sentence and target.");
  blockers.push(...writtenSyllableBlockers(payload.displayWord, payload.writtenSyllableBreakdown));
  return [...new Set(blockers)];
}

/** Route compilers retain their established payload shape while shared facts
 * always come from the canonical Overview. Teaching-only splits stay in the route. */
export function canonicalBaseFact(parts: readonly unknown[]): { text: string; meaning: string; kind: "base" | "root" } | null {
  const records = parts.filter((part): part is Record<string, unknown> =>
    Boolean(part) && typeof part === "object" && !Array.isArray(part));
  const bases = records.filter((part) => {
    const kind = String(part.kind ?? part.role ?? part.type ?? part.partType ?? "");
    return ["base", "root", "free_base", "bound_base", "bound_root"].includes(kind);
  });
  const base = bases.length === 1 ? bases[0] : null;
  if (!base) return null;
  const baseKind = String(base?.kind ?? base?.role ?? base?.type ?? base?.partType ?? "");
  return { kind: ["root", "bound_base", "bound_root"].includes(baseKind) ? "root" : "base",
    text: String(base.sourceText ?? base.surfaceText ?? base.text ?? ""),
    meaning: String(base.gloss ?? base.meaning ?? "") };
}

export function sharedRouteContentKeys(routeId: string, payload: WordDraftPayload): string[] {
  if (routeId === "ing_endings_word_lab") return ["base", "sourceRefs"];
  const approved = payload.canonicalMorphology.analysisStatus === "approved"
    && payload.canonicalMorphology.parts.length > 0;
  const base = canonicalBaseFact(payload.canonicalMorphology.parts);
  if (routeId === "dynamic_affix_word_lab")
    return approved ? ["suffixVariant", "semanticBaseText", "semanticBaseKind", "baseMeaning"]
      : [...(base?.text ? ["semanticBaseText", "semanticBaseKind"] : []),
        ...(base?.meaning ? ["baseMeaning"] : [])];
  if (["dynamic_prefix_word_lab", "base_word_lab"].includes(routeId))
    return approved ? ["baseWord", "baseMeaning"]
      : [...(base?.text ? ["baseWord"] : []), ...(base?.meaning ? ["baseMeaning"] : [])];
  return [];
}

export function routeWithSharedFacts(route: RouteContentDraft, payload: WordDraftPayload): RouteContentDraft {
  const senseId = payload.skillSenseIds?.[route.microSkillKey];
  const sense = senseId ? payload.senseSet?.senses.find(item => item.id === senseId) : undefined;
  const morphology = route.routeId === "dynamic_affix_word_lab" ? suffixPayloadMorphology(payload, route.microSkillKey) : payload.canonicalMorphology;
  const parts = morphology.parts;
  const joins = morphology.joins;
  const content = { ...route.content };
  const selectedFamilyPart = ["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(route.microSkillKey) && typeof content.teachingFamilyPartId === "string"
    ? parts.filter(part => Boolean(part) && typeof part === "object" && !Array.isArray(part)
      && (part as Record<string, unknown>).id === content.teachingFamilyPartId) : null;
  const base = canonicalBaseFact(selectedFamilyPart ?? parts);
  const approvedParts = payload.canonicalMorphology.analysisStatus === "approved" && parts.length > 0;
  if (route.routeId === "dynamic_prefix_word_lab") {
    const remainder = base ?? (route.microSkillKey === DIA_PREFIX_SKILL ? diaSuffixOnlyRemainder(parts) : null);
    if (!Array.isArray(content.teachingSplitParts) || content.teachingSplitParts.length === 0) content.teachingSplitParts = parts;
    if (!Array.isArray(content.teachingSplitJoins)) content.teachingSplitJoins = joins;
    if (remainder?.text || approvedParts) content.baseWord = remainder?.text ?? "";
    if (remainder?.meaning || approvedParts) content.baseMeaning = remainder?.meaning ?? "";
    if (approvedParts && route.microSkillKey === "D4_MOR_PREFIXES_IN_IM_IL_IR") {
      // Meaning belongs to the approved part; the form-sort uses its spelling.
      content.teachingSplitParts = parts;
      content.teachingSplitJoins = joins;
      const prefix = parts.find((part): part is Record<string, unknown> => part !== null && typeof part === "object"
        && "kind" in part && part.kind === "prefix");
      content.prefixVariant = prefix?.surfaceText ?? "";
      content.meaningBinKey = prefix?.surfaceText ?? "";
    }
  }
  if (route.routeId === "dynamic_affix_word_lab") {
    if (!Array.isArray(content.teachingSplitParts) || content.teachingSplitParts.length === 0) content.teachingSplitParts = parts;
    if (!Array.isArray(content.teachingSplitJoins)) content.teachingSplitJoins = joins;
    content.trueMorphologyParts = parts;
    content.trueMorphologyJoins = joins;
    content.trueMorphologyTransformations = morphology.transformations ?? [];
    const suffixes = parts.filter((part): part is Record<string, unknown> => Boolean(part) && typeof part === "object" && !Array.isArray(part))
      .filter((part) => String(part.kind ?? part.role ?? part.type ?? part.partType ?? "") === "suffix");
    if (suffixes.length === 1 || approvedParts) content.suffixVariant = suffixes.length === 1
      ? String(suffixes[0].surfaceText ?? suffixes[0].text ?? "") : "";
    // Some approved suffix lessons use a visible letter cut distinct from
    // the word's underlying parts. Keep both representations.
    const teachingEnding = route.microSkillKey === "D4_MOR_SUFFIXES_SION" ? "sion"
      : route.microSkillKey === "D4_MOR_SUFFIXES_TION" && payload.displayWord.endsWith("tion") ? "tion" : null;
    if (teachingEnding && content.suffixVariant === "ion" && parts.length === 2
      && payload.displayWord.endsWith(teachingEnding) && (teachingEnding === "sion" || base?.text !== payload.displayWord.slice(0, -3))) {
      const [first, last] = parts as { id: string; kind: string; sourceText: string; surfaceText: string; gloss: string }[];
      const learnerBase = payload.displayWord.slice(0, -teachingEnding.length);
      if (first.kind === "base" && last.kind === "suffix" && learnerBase) {
        content.suffixVariant = teachingEnding;
        content.teachingSplitParts = [
          { ...first, surfaceText: learnerBase, displayRange: { start: 0, end: learnerBase.length } },
          { ...last, sourceText: teachingEnding, surfaceText: teachingEnding,
            displayRange: { start: learnerBase.length, end: payload.displayWord.length } },
        ];
        content.teachingSplitJoins = joins;
      }
    }
    if (approvedParts && suffixCurriculumEnabled() && suffixCurriculumDefinition(route.microSkillKey)) {
      const pattern = suffixTeachingPattern({ skill: route.microSkillKey, word: payload.displayWord,
        partOfSpeech: payload.canonicalMorphology.rawPartOfSpeech, parts: parts as import("./canonical-morphology").CanonicalPart[],
        adjectiveBase: suffixAdjectiveMeaning(payload.suffixAdjectiveSource),
        ...(["D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(route.microSkillKey) && typeof content.teachingFamilyPartId === "string"
          ? { teachingFamilyPartId: content.teachingFamilyPartId } : {}) });
      if (pattern?.endingOnly) content.endingOnly = true; else delete content.endingOnly;
      content.suffixVariant = pattern?.form ?? "";
      content.teachingSplitParts = pattern?.parts ?? [];
      content.teachingSplitJoins = pattern?.joins ?? [];
      if (pattern?.targetSuffix) content.targetSuffix = pattern.targetSuffix; else delete content.targetSuffix;
    }
    if (base?.text || approvedParts) {
      content.semanticBaseText = base?.text ?? "";
      content.semanticBaseKind = base?.kind ?? "";
    }
    if (base?.meaning || approvedParts) content.baseMeaning = base?.meaning ?? "";
    if (["D4_MOR_SUFFIXES_ABLY_IBLY", "D4_MOR_SUFFIXES_ITY", "D4_MOR_SUFFIXES_LY_ALLY"].includes(route.microSkillKey)) {
      const adjective = suffixAdjectiveMeaning(payload.suffixAdjectiveSource);
      if (adjective) { content.semanticBaseText = adjective.text; content.semanticBaseKind = "base"; content.baseMeaning = adjective.meaning; }
    }
    if (["D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_ABLE_IBLE", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS"].includes(route.microSkillKey)) {
      const immediate = suffixImmediateBaseMeaning(payload.suffixImmediateBase);
      if (immediate) { content.semanticBaseText = immediate.text; content.semanticBaseKind = "base"; content.baseMeaning = immediate.meaning; }
    }
    if (route.microSkillKey === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && approvedParts) {
      const complete = ousTeachingBaseMeaning(payload.suffixOusBase, parts as import("./canonical-morphology").CanonicalPart[]);
      if (complete) { content.semanticBaseText = complete.text; content.semanticBaseKind = "base"; content.baseMeaning = complete.meaning; }
    }
    if (route.microSkillKey === "D4_MOR_SUFFIXES_CIAN_PEOPLE") {
      const personBase = suffixPersonBaseMeaning(payload.suffixPersonBase);
      const followup = suffixPersonBaseFollowup(parts, payload.suffixPersonBase);
      if (followup) content.personBaseFollowup = followup;
      else delete content.personBaseFollowup;
      if (personBase) { content.semanticBaseText = personBase.text; content.semanticBaseKind = "base"; content.baseMeaning = personBase.meaning; }
    }
    if (payload.canonicalMorphology.analysisStatus === "approved"
      && auditCanonicalMorphology({ parts, joins, displayWord: payload.displayWord,
        linkedToFamily: false }).status === "canonical"
      && morphology.wordSum.trim() === generatedWordSum(parts, payload.displayWord)) {
      content.trueMorphologyProvenance = {
        source: "approved Teaching Dictionary Overview",
        status: "reviewed",
        ...(payload.canonicalMorphology.reviewNotes.trim()
          ? { reviewNote: payload.canonicalMorphology.reviewNotes.trim() } : {}),
      };
    } else if (payload.canonicalMorphology.analysisStatus === "approved") {
      content.trueMorphologyProvenance = null;
    }
  }
  if (route.routeId === "base_word_lab") {
    content.morphologyParts = parts;
    if (base?.text || approvedParts) content.baseWord = base?.text ?? "";
    if (base?.meaning || approvedParts) content.baseMeaning = base?.meaning ?? "";
  }
  if (route.routeId === "ing_endings_word_lab" && approvedParts) {
    content.base = "";
  }
  if (route.routeId === "ing_endings_word_lab" && base?.kind === "base"
    && payload.canonicalMorphology.analysisStatus === "approved"
    && route.microSkillKey in ING_RULE_FOR_SKILL
    && `${ingStem(base.text.toLocaleLowerCase("en-GB"),
      ING_RULE_FOR_SKILL[route.microSkillKey as IngMicroSkill])}ing` === payload.displayWord.toLocaleLowerCase("en-GB")) {
    content.base = base.text;
    const source = payload.provenance.sourceUrl.trim() || payload.provenance.sourceName.trim();
    content.sourceRefs = source ? [source] : [];
  }
  return {
    ...route,
    wordMeaning: (sense?.definition ?? payload.definition).trim(),
    wordSum: morphology.wordSum.trim(),
    content,
  };
}

export function routeWithSingleProfileDefaults(route: RouteContentDraft, profile: {
  choices: readonly string[];
  meaningBins: readonly { id: string }[];
}): RouteContentDraft {
  const content = { ...route.content };
  if (!content.suffixVariant && profile.choices.length === 1) content.suffixVariant = profile.choices[0];
  if (!content.meaningBinKey && profile.meaningBins.length === 1) content.meaningBinKey = profile.meaningBins[0].id;
  return { ...route, content };
}

/** A selected specialist skill needs a route draft before its activity
 * requirements can be assessed. Create that draft on the server so a save is
 * not dependent on client-side form preparation. */
export function routeContentsForSelectedSkills(payload: WordDraftPayload, definitions: readonly CurriculumRouteDefinition[] = ADLE_CURRICULUM_ROUTE_REGISTRY): RouteContentDraft[] {
  const routeContents = [...payload.routeContents];
  for (const microSkillKey of payload.skillKeys) {
    const route = routeForSkill(microSkillKey, definitions);
    if (!route || routeContents.some((content) => content.microSkillKey === microSkillKey && content.routeId === route.routeId)) continue;
    routeContents.push({
      routeId: route.routeId,
      routeVersion: route.routeVersion,
      microSkillKey,
      wordMeaning: "",
      wordSum: "",
      content: {},
    });
  }
  return routeContents.map((route) => routeWithSharedFacts(route, payload));
}

export function routeBlockers(routeInput: RouteContentDraft, payload: WordDraftPayload, definitions: readonly CurriculumRouteDefinition[] = ADLE_CURRICULUM_ROUTE_REGISTRY) {
  const route = routeWithSharedFacts(routeInput, payload);
  const blockers: string[] = [];
  const selectedSense = payload.senseSet?.senses.find(sense =>
    sense.id === payload.skillSenseIds?.[route.microSkillKey]);
  const selectedPronunciation = payload.senseSet?.pronunciations.find(pronunciation =>
    pronunciation.id === selectedSense?.pronunciationId);
  const lessonPronunciationMetadata = selectedPronunciation
    ? { ...payload.metadata, phoneme_hint: selectedPronunciation.ipa,
        syllables: String(selectedPronunciation.spokenSyllableCount ?? ""),
        stress_pattern: selectedPronunciation.stressPattern }
    : payload.metadata;
  if (selectedSense && !selectedPronunciation && selectedSense.partOfSpeech !== "root")
    blockers.push("Select a reviewed pronunciation for this lesson meaning.");
  const pronunciationDiffers = selectedPronunciation && (
    selectedPronunciation.ipa !== payload.metadata.phoneme_hint ||
    String(selectedPronunciation.spokenSyllableCount ?? "") !== payload.metadata.syllables ||
    selectedPronunciation.stressPattern !== payload.metadata.stress_pattern);
  if (pronunciationDiffers && !["dynamic_prefix_word_lab", "dynamic_affix_word_lab", "ing_endings_word_lab"].includes(route.routeId))
    blockers.push("This lesson route still needs sense-specific pronunciation support.");
  if (selectedSense?.dictationSentence && selectedSense.dictationSentence !== payload.dictationSentence &&
    !["dynamic_prefix_word_lab", "dynamic_affix_word_lab", "base_word_lab", "ing_endings_word_lab"].includes(route.routeId))
    blockers.push("This lesson route still needs the selected meaning's sentence adapter.");
  if (pronunciationDiffers && ["dynamic_prefix_word_lab", "dynamic_affix_word_lab"].includes(route.routeId) &&
    (!selectedSense?.dictationSentence || !Number.isInteger(selectedSense.dictationTargetTokenIndex) ||
      !targetOccurrences(selectedSense.dictationSentence, payload.displayWord)
        .includes(selectedSense.dictationTargetTokenIndex!)))
    blockers.push("Add a reviewed sentence for this meaning and select its target word.");
  const definition = definitions.find((candidate) =>
    candidate.routeId === route.routeId && candidate.routeVersion === route.routeVersion);
  if (!definition) return ["This ADLE route/version has no runtime adapter."];
  if (!definition.supportedMicroSkillKeys.includes(route.microSkillKey)) blockers.push("The micro skill is not supported by this route.");
  if (!route.wordMeaning.trim()) blockers.push("Add the route-specific teaching meaning.");
  if (!route.wordSum.trim() && ["base_word_lab", "dynamic_prefix_word_lab", "dynamic_affix_word_lab"].includes(route.routeId)) blockers.push("Add the word sum.");
  if (!(selectedSense?.dictationSentence ?? payload.dictationSentence).trim())
    blockers.push("Add a sentence for the selected meaning.");
  if (route.routeId === "weak_vowel_word_lab") {
    blockers.push(...weakVowelRouteBlockers(route.content.weakVowel, {
      displayWord: payload.displayWord,
      dictationSentence: payload.dictationSentence,
      definition: route.wordMeaning || payload.definition,
      microSkillKey: route.microSkillKey,
    }));
  }
  if (["dynamic_prefix_word_lab", "dynamic_affix_word_lab"].includes(route.routeId)) {
    if (!payload.ageBand.trim()) blockers.push("Set the dictionary age band.");
    if (!payload.frequencyBand.trim()) blockers.push("Set the dictionary frequency band.");
    if (!payload.complexityBand.trim()) blockers.push("Set the dictionary complexity band.");
    for (const [field, label] of [["syllables", "syllables"], ["phoneme_hint", "phoneme hint"], ["stress_pattern", "stress pattern"]] as const) {
      if (!lessonPronunciationMetadata[field].trim()) blockers.push(`Add dictionary ${label}.`);
    }
    if (payload.metadata.has_schwa == null) blockers.push("Review whether the word has a schwa.");
  }
  if (route.routeId === "dynamic_prefix_word_lab") {
    if (!payload.metadata.morphemes.trim()) blockers.push("Add dictionary morphemes.");
    if (!payload.metadata.morphology_notes.trim()) blockers.push("Add dictionary morphology notes.");
    for (const [field, label] of [["baseWord", "base word"], ["baseMeaning", "base meaning"], ["prefixVariant", "prefix variant"], ["meaningBinKey", "meaning group"], ["teachingSplitParts", "teaching split parts"], ["teachingSplitJoins", "teaching split joins"]] as const) {
      const value = route.content[field];
      if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) blockers.push(`Add ${label}.`);
    }
    if (!route.content.choiceAudit || typeof route.content.choiceAudit !== "object") blockers.push("Add a reviewed prefix-choice audit for this word.");
    if (Array.isArray(route.content.teachingSplitParts) && route.content.teachingSplitParts.length) {
      const surface = joinedPartSurface(route.content.teachingSplitParts, route.content.teachingSplitJoins);
      if (surface !== payload.displayWord) blockers.push("Teaching parts must spell the word.");
      if (Array.isArray(route.content.teachingSplitJoins)
        && route.content.teachingSplitJoins.length !== route.content.teachingSplitParts.length - 1)
        blockers.push("Teaching joins must connect every part.");
    }
  }
  if (route.routeId === "dynamic_affix_word_lab") {
    if (route.content.endingOnly === true && route.content.meaningActivity !== "meaning_match") blockers.push("Whole-word ending practice requires Meaning Match.");
    if (route.microSkillKey === MENT_SKILL && route.content.partsMeaningPresentation !== undefined) {
      if (route.content.partsMeaningPresentation !== MENT_PARTS_MEANING || route.content.partsMeaningSenseId !== payload.skillSenseIds?.[MENT_SKILL])
        blockers.push("Recheck the selected -ment meaning.");
      try { mentExplanation(route.content.partsMeaningExplanation); }
      catch { blockers.push("Keep the -ment explanation to 600 characters or fewer."); }
    }
    if (route.microSkillKey === "D4_MOR_SUFFIXES_AL" && !suffixTeachingPattern({
      skill: route.microSkillKey, word: payload.displayWord,
      partOfSpeech: selectedSense?.partOfSpeech ?? payload.canonicalMorphology.rawPartOfSpeech,
      parts: suffixPayloadMorphology(payload, route.microSkillKey).parts as import("./canonical-morphology").CanonicalPart[],
      ...(typeof route.content.teachingFamilyPartId === "string" ? { teachingFamilyPartId: route.content.teachingFamilyPartId } : {}),
    })) blockers.push("This lesson teaches adjective-forming -al only; -ial and -ual endings are outside its scope, including connector analyses.");
    if ((route.content.trueMorphologyProvenance as { status?: unknown } | null)?.status !== "reviewed") {
      blockers.push("Review true morphology provenance.");
    }
    for (const [field, label] of [["suffixVariant", "suffix form"], ["semanticBaseText", "semantic base"],
      ["semanticBaseKind", "base or root classification"], ["baseMeaning", "base meaning"],
      ["meaningBinKey", "meaning group"], ["teachingSplitParts", "teaching split"],
      ["teachingSplitJoins", "teaching joins"], ["trueMorphologyParts", "true morphology parts"],
      ["trueMorphologyJoins", "true morphology joins"], ["trueMorphologyProvenance", "true morphology provenance"]] as const) {
      const fact = route.content[field];
      if (field === "trueMorphologyJoins" && route.microSkillKey === "D4_MOR_SUFFIXES_OUS_IOUS_EOUS" && route.content.endingOnly === true && isOusWholeWordAnalysis(payload.displayWord, payload.canonicalMorphology.parts) && Array.isArray(fact) && fact.length === 0) continue;
      if (fact == null || fact === "" || (Array.isArray(fact) && fact.length === 0)
        || (typeof fact === "object" && !Array.isArray(fact) && Object.keys(fact).length === 0)) blockers.push(`Add ${label}.`);
    }
    const teaching = route.content.teachingSplitParts;
    const trueMorphology = route.content.trueMorphologyParts;
    const surface = (parts: unknown) => Array.isArray(parts)
      ? parts.map((part) => part && typeof part === "object" ? String((part as Record<string, unknown>).surfaceText ?? (part as Record<string, unknown>).text ?? "") : "").join("") : "";
    if (Array.isArray(teaching) && teaching.length && (route.microSkillKey === "D4_MOR_SUFFIXES_WISE" ? joinedPartSurface(teaching, route.content.teachingSplitJoins) : surface(teaching)) !== payload.displayWord) blockers.push("Teaching parts must spell the word.");
    if (Array.isArray(teaching) && teaching.length) {
      const suffixes = teaching.filter((part) => part && typeof part === "object"
        && (part as Record<string, unknown>).kind === "suffix") as Record<string, unknown>[];
      const targetPattern = suffixTeachingPattern({ skill: route.microSkillKey, word: payload.displayWord,
        partOfSpeech: selectedSense?.partOfSpeech ?? payload.canonicalMorphology.rawPartOfSpeech,
        parts: suffixPayloadMorphology(payload, route.microSkillKey).parts as import("./canonical-morphology").CanonicalPart[],
        adjectiveBase: suffixAdjectiveMeaning(payload.suffixAdjectiveSource),
        ...(typeof route.content.teachingFamilyPartId === "string" ? { teachingFamilyPartId: route.content.teachingFamilyPartId } : {}) });
      if (route.content.targetSuffix ? !targetPattern?.targetSuffix || JSON.stringify(route.content.targetSuffix) !== JSON.stringify(targetPattern.targetSuffix)
        || JSON.stringify(teaching) !== JSON.stringify(targetPattern.parts)
        : suffixes.length !== 1 || suffixes[0]?.surfaceText !== route.content.suffixVariant)
        blockers.push("The learner suffix must match the selected suffix form.");
      if (route.microSkillKey === "D4_MOR_SUFFIXES_TION" && route.content.suffixVariant === "ion") {
        const base = teaching.filter((part) => part && typeof part === "object"
          && (part as Record<string, unknown>).kind !== "suffix")
          .map((part) => String((part as Record<string, unknown>).surfaceText ?? "")).join("");
        const trueParts = Array.isArray(trueMorphology) ? trueMorphology as Record<string, unknown>[] : [];
        if (!base.endsWith("t") || trueParts.length !== 2
          || trueParts[0]?.surfaceText !== base || trueParts[1]?.surfaceText !== "ion"
          || trueParts[1]?.sourceText !== "ion")
          blockers.push("The -ion learner cut needs a reviewed base ending in t and matching true morphology.");
      }
    }
    if (Array.isArray(trueMorphology) && trueMorphology.length && (route.microSkillKey === "D4_MOR_SUFFIXES_WISE" ? joinedPartSurface(trueMorphology, route.content.trueMorphologyJoins) : surface(trueMorphology)) !== payload.displayWord) blockers.push("True morphology parts must spell the word.");
    if (Array.isArray(teaching) && Array.isArray(route.content.teachingSplitJoins)
      && route.content.teachingSplitJoins.length !== teaching.length - 1) blockers.push("Teaching joins must connect every part.");
    if (Array.isArray(trueMorphology) && Array.isArray(route.content.trueMorphologyJoins)
      && route.content.trueMorphologyJoins.length !== trueMorphology.length - 1) blockers.push("True morphology joins must connect every part.");
  }
  if (route.routeId === "base_word_lab") {
    for (const [field, label] of [["familyKey", "base-word family"], ["baseWord", "base word"],
      ["baseMeaning", "base meaning"], ["morphologyParts", "reviewed morphology parts"]] as const) {
      const fact = route.content[field];
      if (fact == null || fact === "" || (Array.isArray(fact) && fact.length === 0)
        || (typeof fact === "object" && !Array.isArray(fact) && Object.keys(fact).length === 0)) blockers.push(`Add ${label}.`);
    }
  }
  if (route.routeId === "compound_word_lab") {
    const projected = compoundLessonParts(payload.canonicalMorphology.parts, payload.canonicalMorphology.joins, payload.canonicalMorphology.rawPartOfSpeech);
    const components = Array.isArray(route.content.components) ? route.content.components as { displaySurface?: string; meaning?: string }[] : [];
    if (payload.canonicalMorphology.analysisStatus === "approved" && projected) {
      if (components.length !== projected.components.length || components.some((component, index) => component.displaySurface !== projected.components[index]?.surfaceText || component.meaning !== projected.components[index]?.gloss))
        blockers.push("Refresh the compound components from the approved Word parts for this meaning.");
      if (JSON.stringify(route.content.joins) !== JSON.stringify(projected.joins))
        blockers.push("Refresh the compound joins from the approved Word parts for this meaning.");
    }
    for (const [field, label] of [["components", "component words and meanings"], ["joins", "component joins"],
      ["componentToWholeRelationship", "component-to-whole explanation"], ["morphologyProvenance", "morphology provenance"]] as const) {
      const fact = route.content[field];
      if (fact == null || fact === "" || (Array.isArray(fact) && fact.length === 0)
        || (typeof fact === "object" && !Array.isArray(fact) && Object.keys(fact).length === 0)) blockers.push(`Add ${label}.`);
    }
  }
  if (route.routeId === "ing_endings_word_lab") {
    if (payload.senseSet && !selectedSense) blockers.push("Choose the reviewed Overview meaning for this lesson.");
    if (selectedSense && payload.canonicalMorphology.analysisStatus !== "approved")
      blockers.push("Approve the Overview word parts before release.");
    if (!route.content.base) blockers.push("Add the unchanged base word.");
    if (route.microSkillKey.endsWith("DOUBLE_FINAL_CONSONANT") && !route.content.doublingPattern) blockers.push("Choose the doubling pattern.");
    if (!Array.isArray(route.content.sourceRefs) || !route.content.sourceRefs.length)
      blockers.push("Add reviewed Overview provenance for the derived form.");
  }
  if (route.routeId === "comparative_superlative_word_lab") {
    for (const [field, label] of [["familyKey", "adjective family"], ["degreeWords", "base, comparative and superlative forms"],
      ["transformations", "two spelling transformations"], ["lexicalVerification", "lexical verification"],
      ["pairedSentence", "paired dictation sentence"], ["sourceRefs", "source references"]] as const) {
      const fact = route.content[field];
      if (fact == null || fact === "" || (Array.isArray(fact) && fact.length === 0)) blockers.push(`Add ${label}.`);
    }
  }
  return blockers;
}
