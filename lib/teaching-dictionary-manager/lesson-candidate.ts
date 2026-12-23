import {ED_REGULAR_SKILL,ED_DROP_E_SKILL,ED_Y_TO_I_SKILL,ED_DOUBLING_SKILL,isEdWorkbookSkill} from "./ed-workbook-contract";
import { isEdSoundSkill, ED_SKILL_FOR_SOUND } from "@/lib/adle/ed-sounds/contracts";
import { edSoundFromIpa, edVerbPartOfSpeech } from "./ed-overview-recipe";
import { IRREGULAR_COMPARISON_SKILL, irregularGroup, irregularPartOfSpeech, isIrregularComparisonTarget } from "@/lib/adle/inflection/irregular";
import { DIA_PREFIX_SKILL, diaSuffixOnlyRemainder } from "./dia-prefix";
import { suffixLessonMorphology, nestedSuffixPartId, type NestedSuffixBase } from "./nested-suffix-base-facts";
import { suffixCurriculumEnabled, suffixCurriculumDefinition } from "@/lib/adle/morphology/suffix-curriculum";
import { isAlLessonSpelling } from "@/lib/adle/morphology/al-lesson-scope";
import { suffixTeachingPattern } from "@/lib/adle/morphology/suffix-teaching-pattern";
import type { CanonicalPart } from "./canonical-morphology";
import { hasUsefulSpellingConnection } from "@/lib/adle/spelling-family-connection";
import { isHomophoneReviewSkill, homophoneReviewWords } from "./homophone-review-contract";
import { isCompoundWorkbookSkill } from "./compound-workbook";
import { compoundLessonParts } from "./compound-lesson-parts";
import { COMPARATIVE_MICRO_SKILLS, degreeRuleForSkill, type ComparativeMicroSkill } from "@/lib/adle/inflection/contracts";
import { ABLE_IBLE_SKILL } from "./able-ible-workbook";
import { ING_RULE_FOR_SKILL, ingStem, type IngDoublingPattern, type IngMicroSkill } from "@/lib/adle/ing/contracts";
import { SHARED_AFFIX_PROFILE_REGISTRY } from "@/lib/adle/morphology/shared-affix-profile-registry";
import { generatedWordSum } from "./authoring";
import { bulkSenseChoiceError } from "./bulk-sense-approval";
import { auditCanonicalMorphology } from "./canonical-morphology";
import type { DictionarySenseSet } from "./senses";
import { reviewedIngDoublingPattern } from "@/lib/adle/ing/doubling";

// Root-prefix support widens eligibility without invalidating existing approvals.
export const LESSON_CANDIDATE_RULE_REVISION = "reviewed_overview_candidate_v4";
export type CandidateIssue = { code: string; message: string; href: string };
export type CandidateDecision = {
  status: "not_match" | "needs_facts" | "ready" | "legacy_review";
  ruleRevision: string;
  evidence: string[];
  doublingPattern?: IngDoublingPattern;
  issues: CandidateIssue[];
};
export type CandidateMorphology = {
  analysisStatus: string;
  reviewStatus: string;
  parts: unknown;
  joins: unknown;
  wordSum: string | null;
  transformations?: readonly unknown[];
};
export type CandidateFamilyLink = { sense_id: string; family_key: string; component_part_id: string;
  relationship_kind: string };
export type CandidateInput = {
  wordId: string;
  displayWord: string;
  skillKey: string;
  senseId: string | undefined;
  senseSet: DictionarySenseSet | null;
  morphology: CandidateMorphology | null;
  familyLinks: readonly CandidateFamilyLink[];
  suffixNestedBase?: NestedSuffixBase;
};

const ingKeys = new Set(Object.keys(ING_RULE_FOR_SKILL).filter(key=>key!==ED_REGULAR_SKILL&&key!==ED_DROP_E_SKILL&&key!==ED_DOUBLING_SKILL&&key!==ED_Y_TO_I_SKILL));
const suffixForms: Record<string, readonly string[]> = Object.fromEntries(
  SHARED_AFFIX_PROFILE_REGISTRY.filter(profile => profile.position === "after")
    .map(profile => [profile.microSkillKey, profile.forms]));
const prefixForms: Record<string, readonly string[]> = Object.fromEntries(
  SHARED_AFFIX_PROFILE_REGISTRY.filter(profile => profile.position === "before")
    .map(profile => [profile.microSkillKey, profile.forms]));
const assimilatedInKey = "D4_MOR_PREFIXES_IN_IM_IL_IR";
function expectedInForm(base: string): "in" | "im" | "il" | "ir" {
  if (/^[bmp]/u.test(base)) return "im";
  if (base.startsWith("l")) return "il";
  if (base.startsWith("r")) return "ir";
  return "in";
}
export const IDENTIFY_BASE_SKILL = "D4_MOR_BASE_WORDS_IDENTIFY_BASE";
export const isComparativeReviewSkill = (skill: unknown): skill is ComparativeMicroSkill =>
  COMPARATIVE_MICRO_SKILLS.some(key => key === skill);
export const hasCandidateRule = (skillKey: string) => isEdWorkbookSkill(skillKey) || isHomophoneReviewSkill(skillKey) || isCompoundWorkbookSkill(skillKey) || isComparativeReviewSkill(skillKey) || ingKeys.has(skillKey)
  || Object.hasOwn(suffixForms, skillKey) || Object.hasOwn(prefixForms, skillKey);

/** Rules are evaluated from approved facts. A skill choice is never evidence by itself. */
export function evaluateLessonCandidate(input: CandidateInput): CandidateDecision {
  const href = `/admin/teaching-dictionary/${input.wordId}`;
  const issues: CandidateIssue[] = [];
  const evidence: string[] = [];
  const add = (code: string, message: string, fragment: string) =>
    issues.push({ code, message, href: `${href}#${fragment}` });
  const nested = input.skillKey === ABLE_IBLE_SKILL ? input.suffixNestedBase : undefined;
  let morphology = input.morphology;
  if (nested && morphology && Array.isArray(morphology.parts) && Array.isArray(morphology.joins)) {
    try { morphology = suffixLessonMorphology(input.displayWord, { ...morphology, parts: morphology.parts, joins: morphology.joins, transformations: morphology.transformations as import("./authoring").ReviewedTransformation[] }, nested, input.skillKey); }
    catch { add("NESTED_BASE", "Refresh the lesson from the published complete-base facts.", "td-canonical-parts"); }
  }
  const rawParts = Array.isArray(morphology?.parts) ? morphology.parts : [];
  const parts = rawParts.filter((part): part is Record<string, unknown> =>
    Boolean(part && typeof part === "object" && !Array.isArray(part)));
  let doublingPattern: IngDoublingPattern | undefined;
  const done = (status: CandidateDecision["status"]): CandidateDecision => ({
    status, ruleRevision: LESSON_CANDIDATE_RULE_REVISION, evidence, issues,
    ...(doublingPattern ? { doublingPattern } : {}),
  });
  if (input.senseSet?.senses.find(sense => sense.id === input.senseId)?.partOfSpeech === "root" ||
    input.senseSet?.senses.length && input.senseSet.senses.every(sense => sense.partOfSpeech === "root")) {
    add("ROOT_SUPPORT_ONLY", "Bound-root entries provide teaching support and cannot be ordinary spelling targets.", "td-definition");
    return done("not_match");
  }
  const homophone = isHomophoneReviewSkill(input.skillKey);
  const identifyBase = input.skillKey === IDENTIFY_BASE_SKILL;
  if (!identifyBase && !hasCandidateRule(input.skillKey)) return done("legacy_review");
  const spelling = input.displayWord.toLocaleLowerCase("en-GB").replaceAll("’", "'");
  if (homophone && !homophoneReviewWords(input.skillKey).includes(spelling)) {
    add("HOMOPHONE_SET", "Add this spelling to a reviewed contrast set for this lesson first.", "td-micro-skills");
    return done("not_match");
  }
  if (ingKeys.has(input.skillKey) && !spelling.endsWith("ing")) return done("not_match");
  const acceptedSuffixes = isEdWorkbookSkill(input.skillKey) ? ["ed"] : suffixForms[input.skillKey];
  const acceptedPrefixes = prefixForms[input.skillKey];
  const typedParts = parts.every(p=>typeof p.sourceText === "string" && typeof p.surfaceText === "string" && typeof p.gloss === "string" && p.displayRange);
  const curriculumPattern = suffixCurriculumEnabled() && suffixCurriculumDefinition(input.skillKey) && typedParts
    ? suffixTeachingPattern({ skill: input.skillKey, word: input.displayWord, partOfSpeech: input.senseSet?.senses.find(sense=>sense.id===input.senseId)?.partOfSpeech ?? "", parts:parts as CanonicalPart[] }) : undefined;
  if (acceptedSuffixes && !acceptedSuffixes.some(form => spelling.endsWith(form)) && !curriculumPattern?.targetSuffix) return done("not_match");
  if (acceptedPrefixes && !acceptedPrefixes.some(form => spelling.startsWith(form))) return done("not_match");
  const senseIssue = bulkSenseChoiceError({ wordId: input.wordId, displayWord: input.displayWord,
    senseSet: input.senseSet, senseId: input.senseId });
  if (senseIssue) add("SENSE_FACTS", senseIssue, "td-definition");
  const selectedSense = input.senseSet?.senses.find(sense => sense.id === input.senseId);
  if (input.skillKey === "D4_MOR_SUFFIXES_AL" && !curriculumPattern?.targetSuffix && (!isAlLessonSpelling(spelling, parts)
    || selectedSense && selectedSense.partOfSpeech !== "adjective")) {
    add("AL_LESSON_SCOPE", "This lesson teaches adjective-forming -al only; -ial/-ual suffixes and i/u connectors are outside its scope; retained stem letters are allowed.", "td-canonical-parts");
    return done("not_match");
  }
  if (input.skillKey === "D4_MOR_SUFFIXES_MENT" && !curriculumPattern?.targetSuffix && selectedSense && selectedSense.partOfSpeech !== "noun") return done("not_match");
  if (ingKeys.has(input.skillKey) && selectedSense && selectedSense.partOfSpeech !== "verb")
    return done("not_match");
  const morphologyAudit = morphology ? auditCanonicalMorphology({ parts: morphology.parts,
    joins: morphology.joins, displayWord: input.displayWord,
    linkedToFamily: input.familyLinks.length > 0 }) : null;
  if (!morphology || morphology.analysisStatus !== "approved"
    || morphology.reviewStatus !== "approved_for_first_exposure"
    || morphologyAudit?.status !== "canonical"
    || morphology.wordSum?.trim() !== generatedWordSum(parts, input.displayWord)) {
    const affix = acceptedPrefixes ? parts[0] : parts.at(-1);
    if (morphologyAudit?.reason === "unreviewed_part_fact" && affix?.kind === (acceptedPrefixes ? "prefix" : "suffix")
      && !String(affix.gloss ?? "").trim())
      add(acceptedPrefixes ? "PREFIX_MEANING" : "SUFFIX_MEANING",
        `Choose the reviewed meaning of this ${acceptedPrefixes ? "prefix" : "suffix"}.`, "td-canonical-parts");
    else add("REVIEWED_PARTS", "Approve typed parts and joins that spell this word.", "td-canonical-parts");
    return done("needs_facts");
  }
  if (homophone) {
    if (!selectedSense?.dictationSentence) add("DICTATION", "Approve a dictation sentence for this teaching meaning.", "td-dictation");
    if (selectedSense?.partOfSpeech === "root") add("WORD_SENSE", "Choose a word meaning; bound-root support entries are not homophone targets.", "td-definition");
    evidence.push("Reviewed canonical facts for a member of this lesson’s contrast sets.");
    return done(issues.length ? "needs_facts" : "ready");
  }
  if (isCompoundWorkbookSkill(input.skillKey)) {
    const projected = compoundLessonParts(parts, Array.isArray(morphology?.joins) ? morphology.joins : [], selectedSense?.partOfSpeech ?? "");
    if (!projected) return done("not_match");
    const separated = projected.joins.some(join => join === "space" || join === "hyphen");
    if (input.skillKey.endsWith("CLOSED_COMPOUNDS") === separated) return done("not_match");
    if (!selectedSense?.dictationSentence) add("DICTATION", "Approve a dictation sentence for this compound meaning.", "td-dictation");
    if (!input.familyLinks.some(link => link.sense_id === input.senseId && parts.some(part =>
      part.id === link.component_part_id && ["derived", "free_base"].includes(link.relationship_kind))))
      add("FAMILY_LINK", "Link a component to its reviewed teaching family.", "td-base-family");
    evidence.push("Reviewed component words and joins reproduce the compound spelling.");
    return done(issues.length ? "needs_facts" : "ready");
  }
  if (input.skillKey === IRREGULAR_COMPARISON_SKILL) {
    const group = irregularGroup(spelling);
    if (!group || !isIrregularComparisonTarget(spelling) || selectedSense?.partOfSpeech !== irregularPartOfSpeech(group.base))
      return done("not_match");
    const whole = parts[0];
    if (parts.length !== 1 || whole.kind !== "base" || whole.sourceText !== spelling || whole.surfaceText !== spelling)
      return done("not_match");
    if (!selectedSense.dictationSentence) add("DICTATION", "Approve a dictation sentence for this comparison meaning.", "td-dictation");
    if (!input.familyLinks.some(link => link.sense_id === input.senseId && link.component_part_id === whole.id && link.relationship_kind === "free_base"))
      add("FAMILY_LINK", "Link this complete irregular form to its own approved Dictionary family.", "td-base-family");
    evidence.push("Reviewed whole irregular comparison form; its comparison group is checked by the canonical family publisher.");
    return done(issues.length ? "needs_facts" : "ready");
  }
  if (isComparativeReviewSkill(input.skillKey)) {
    if (selectedSense?.partOfSpeech !== "adjective") return done("not_match");
    if (!selectedSense.dictationSentence) add("DICTATION", "Approve a dictation sentence for this adjective meaning.", "td-dictation");
    const rule = degreeRuleForSkill(input.skillKey);
    if (["regular", "y_to_i"].includes(rule) && parts.length > 2) {
      const ending = parts.at(-1);
      if (ending?.kind !== "suffix" || !["er", "est"].includes(String(ending.sourceText))
        || ending.surfaceText !== ending.sourceText) return done("not_match");
      const predecessorEnding = parts.at(-2);
      if (rule === "y_to_i" && (predecessorEnding?.kind !== "suffix"
        || predecessorEnding.sourceText !== "y" || predecessorEnding.surfaceText !== "i")) return done("not_match");
      if (!input.familyLinks.some(link => link.sense_id === input.senseId
        && (rule === "y_to_i" ? link.relationship_kind === "derived"
          : ["regular_inflection", "derived"].includes(link.relationship_kind))
        && parts.some(part => part.id === link.component_part_id && ["base", "root"].includes(String(part.kind)))))
        add("FAMILY_LINK", "Link this adjective form to its approved complete predecessor family.", "td-base-family");
      evidence.push("Reviewed canonical parts retained; complete predecessor and lexical eligibility checked by the family publisher.");
      return done(issues.length ? "needs_facts" : "ready");
    }
    const [base, ending] = parts;
    if (base?.kind !== "base" || parts.length > 2) return done("not_match");
    const baseText = String(base.sourceText);
    const stem = rule === "drop_e" ? baseText.slice(0, -1)
      : rule === "y_to_i" ? baseText.slice(0, -1) + "i"
        : rule === "double_final_consonant" ? baseText + baseText.slice(-1) : baseText;
    if (parts.length === 1 ? base.surfaceText !== baseText
      : ending?.kind !== "suffix" || !["er", "est"].includes(String(ending.sourceText))
        || ending.surfaceText !== ending.sourceText || base.surfaceText !== stem
        || spelling !== stem + String(ending.sourceText)) return done("not_match");
    const relationship = parts.length === 1 ? "free_base" : "regular_inflection";
    if (!input.familyLinks.some(link => link.sense_id === input.senseId
      && link.component_part_id === base.id && link.relationship_kind === relationship))
      add("FAMILY_LINK", "Link this adjective meaning to the reviewed base family.", "td-base-family");
    evidence.push(`Reviewed adjective form of ${baseText}`);
    return done(issues.length ? "needs_facts" : "ready");
  }
  if (identifyBase) {
    if (!selectedSense?.dictationSentence) add("DICTATION", "Approve a dictation sentence for this meaning.", "td-dictation");
    const base = parts.find(part => part.kind === "base" && input.familyLinks.some(link =>
      link.sense_id === input.senseId && link.component_part_id === part.id &&
      ["free_base", "regular_inflection", "derived", "irregular_inflection"].includes(link.relationship_kind)));
    if (!base) add("FAMILY_LINK", "Link the base part to its reviewed free-base family.", "td-base-family");
    else if (input.familyLinks.some(link => link.sense_id === input.senseId && link.component_part_id === base.id
      && link.relationship_kind === "irregular_inflection") && !hasUsefulSpellingConnection(parts, morphology?.transformations ?? [])) {
      add("IRREGULAR_FORM", "This grammatical relationship does not yet have a reviewed spelling connection for Identify the Base.", "td-canonical-parts");
      return done("not_match");
    }
    return done(issues.length ? "needs_facts" : "ready");
  }

  const suffix = acceptedPrefixes ? undefined : curriculumPattern?.targetSuffix ? parts.find(p => p.id === curriculumPattern.targetSuffix!.partId) : parts.at(-1);
  const suffixSource = String(suffix?.sourceText ?? "").toLocaleLowerCase("en-GB");
  const reviewedSion = input.skillKey === "D4_MOR_SUFFIXES_SION" && suffixSource === "ion"
    && suffix?.surfaceText === "ion" && parts.length === 2 && String(parts[0].surfaceText ?? "").endsWith("s");
  if (acceptedPrefixes) {
    const prefix = parts[0];
    const prefixSource = String(prefix?.sourceText ?? "").toLocaleLowerCase("en-GB");
    if (prefix?.kind !== "prefix" || !acceptedPrefixes.includes(prefixSource))
      add("PREFIX_PART", `Review the ${acceptedPrefixes.map(form => `${form}-`).join("/")} prefix part.`, "td-canonical-parts");
    else if (!String(prefix.gloss ?? "").trim())
      add("PREFIX_MEANING", "Choose the reviewed meaning of this prefix.", "td-canonical-parts");
    else evidence.push(`${prefixSource}: ${String(prefix.gloss)}`);
    if (prefix?.kind === "prefix" && acceptedPrefixes.includes(prefixSource)) {
      const visiblePrefix = String(prefix.surfaceText).toLocaleLowerCase("en-GB");
      if (!acceptedPrefixes.includes(visiblePrefix) || !spelling.startsWith(visiblePrefix))
        return done("not_match");
      if (input.skillKey === assimilatedInKey) {
        const baseSource = String(parts.find(part => part.kind === "base" || part.kind === "root")?.sourceText ?? "")
          .toLocaleLowerCase("en-GB");
        if (!baseSource) add("PREFIX_BASE", "Review the base or bound root after this prefix.", "td-canonical-parts");
        const negativeMeaning = /^not(?:\s|$)/u.test(String(prefix.gloss).trim().toLowerCase());
        if (baseSource && negativeMeaning && visiblePrefix !== expectedInForm(baseSource)) {
          add("PREFIX_FORM", `Use ${expectedInForm(baseSource)}- before ${baseSource[0]} for the not meaning.`, "td-canonical-parts");
          return done("not_match");
        }
        if (prefixSource !== "in" && prefixSource !== visiblePrefix) return done("not_match");
      } else if (visiblePrefix !== prefixSource) return done("not_match");
    }
  } else if (curriculumPattern?.endingOnly) {
    evidence.push("Approved whole-word analysis; ending spelling only, with Meaning Match required at Publish");
  } else if (suffix?.kind !== "suffix" || (ingKeys.has(input.skillKey) ? suffixSource !== "ing"
    : curriculumPattern !== undefined ? !curriculumPattern : !acceptedSuffixes?.includes(suffixSource) && !reviewedSion)) {
    const label = ingKeys.has(input.skillKey) ? "-ing" : acceptedSuffixes?.map(form => `-${form}`).join("/");
    add("SUFFIX_PART", `Review the ${label} suffix part.`, "td-canonical-parts");
  } else if (!String(suffix.gloss ?? "").trim()) {
    add("SUFFIX_MEANING", "Choose the reviewed meaning of this suffix.", "td-canonical-parts");
  } else evidence.push(`${suffixSource}: ${String(suffix.gloss)}`);
  if (input.skillKey === DIA_PREFIX_SKILL && diaSuffixOnlyRemainder(parts)) {
    evidence.push("Reviewed dia- prefix and suffix grouping; no base/root family implied.");
    return done(issues.length ? "needs_facts" : "ready");
  }
  // A complete derived word can retain its reviewed bound-root family.
  const allowsRoot = input.skillKey === ED_REGULAR_SKILL || input.skillKey === ED_DROP_E_SKILL || input.skillKey === ED_DOUBLING_SKILL || input.skillKey === ED_Y_TO_I_SKILL || input.skillKey === ABLE_IBLE_SKILL
    // The -ity publisher verifies the complete approved adjective separately.
    // Keep its deeper root family; a bare root + ity still falls outside this lesson.
    || input.skillKey === "D4_MOR_SUFFIXES_ITY" && parts.length > 2
    || ["D4_MOR_SUFFIXES_MENT", "D4_MOR_SUFFIXES_AL", "D4_MOR_SUFFIXES_ABLY_IBLY", "D4_MOR_SUFFIXES_LY_ALLY", "D4_MOR_SUFFIXES_ATION", "D4_MOR_SUFFIXES_ION_NOUNS", "D4_MOR_SUFFIXES_CIAN_PEOPLE", "D4_MOR_SUFFIXES_OUS_IOUS_EOUS", "D4_MOR_SUFFIXES_ANT_ENT", "D4_MOR_SUFFIXES_AGENT_ER_OR_AR"].includes(input.skillKey) || Boolean(acceptedPrefixes);
  const bases = parts.filter(part => part.kind === "base" || (allowsRoot && part.kind === "root"));
  const links = input.familyLinks.filter(row => row.sense_id === input.senseId);
  const prefixedIng = ingKeys.has(input.skillKey) && parts.length > 2 && parts.slice(0, -2).every(p => p.kind === "prefix");
  const expectedRelationship = curriculumPattern?.endingOnly ? "free_base" : ingKeys.has(input.skillKey) && !prefixedIng ? "regular_inflection" : "derived";
  const base = bases.find(part => links.some(link => (nested ? part.id === nestedSuffixPartId(nested) && link.component_part_id === nested.parentPartId && link.family_key === nested.parentFamilyKey : link.component_part_id === part.id)
    && (isEdWorkbookSkill(input.skillKey) ? ["regular_inflection","derived"].includes(link.relationship_kind) : link.relationship_kind === expectedRelationship)));
  if ((acceptedSuffixes || acceptedPrefixes) && !bases.length && parts.some(part => part.kind === "root"))
    return done("not_match");
  if (!base) add("FAMILY_LINK", `Review a ${expectedRelationship.replaceAll("_", " ")} link to this meaning's ${allowsRoot ? "base or root family" : "free-base family"}.`, "td-base-family");
  else evidence.push(`Base ${String(base.sourceText)} linked to a reviewed family`);
  if (ingKeys.has(input.skillKey) && base) {
    const baseText = (prefixedIng ? parts.slice(0, -1).map(p => String(p.sourceText)).join("") : String(base.sourceText)).toLocaleLowerCase("en-GB");
    const rule = ING_RULE_FOR_SKILL[input.skillKey as IngMicroSkill];
    const expected = `${ingStem(baseText, rule)}ing`;
    if (expected !== spelling) return done("not_match");
    if (rule === "drop_e" && (!baseText.endsWith("e") || baseText.endsWith("ie")))
      return done("not_match");
    if (rule === "ie_to_y" && !baseText.endsWith("ie")) return done("not_match");
    if (rule === "double_final_consonant") {
      if (!/[aeiou][b-df-hj-np-tv-z]$/.test(baseText)) return done("not_match");
      const pronunciation = input.senseSet?.pronunciations.find(item => item.id === selectedSense?.pronunciationId);
      doublingPattern = reviewedIngDoublingPattern(baseText, pronunciation);
      if (!doublingPattern) add("DOUBLING_STRESS",
        "Check the reviewed stress and doubling pattern: short stressed base, stressed final syllable, or British final l. The -ing syllable must be unstressed.",
        "td-pronunciation");
    }
    evidence.push(`${String(base.sourceText)} + ing → ${spelling}`);
  }
  if (acceptedSuffixes && suffix && curriculumPattern === undefined && suffixSource !== spelling.slice(-suffixSource.length))
    return done("not_match");
  if(input.skillKey===ED_REGULAR_SKILL && parts.slice(0,-1).map(p=>p.sourceText).join("")+"ed"!==spelling)return done("not_match");
  if(input.skillKey===ED_DROP_E_SKILL && (parts.slice(0,-1).map(p=>p.sourceText).join("").slice(0,-1)+"ed"!==spelling || !parts.slice(0,-1).map(p=>p.sourceText).join("").endsWith("e")))return done("not_match");
  if(input.skillKey===ED_Y_TO_I_SKILL){
    // Undo only the final inflection. Earlier changes still belong to the
    // complete base: simple + ify has already become simplify.
    const stem=parts.slice(0,-1);
    const base=stem.map((part,index)=>String(index===stem.length-1?part.sourceText:part.surfaceText)).join('');
    if(!/[^aeiou]y$/.test(base)||spelling!==base.slice(0,-1)+'ied')return done('not_match');
  }
  if(input.skillKey===ED_DOUBLING_SKILL){const base=parts.slice(0,-1).map(p=>p.sourceText).join('');if(spelling!==base+base.at(-1)+'ed')return done('not_match');}
  if(isEdSoundSkill(input.skillKey)){
    const pronunciation=input.senseSet?.pronunciations.find(p=>p.id===selectedSense?.pronunciationId);
    const sound=pronunciation?edSoundFromIpa(pronunciation.ipa,String(base?.sourceText??"")):null;
    if(!spelling.endsWith("ed")||parts.at(-1)?.kind!=="suffix"||parts.at(-1)?.sourceText!=="ed"||!selectedSense||!(edVerbPartOfSpeech(selectedSense.partOfSpeech)||selectedSense.partOfSpeech==='adjective'))return done("not_match");
    if(!sound||ED_SKILL_FOR_SOUND[sound]!==input.skillKey){add("ED_SOUND","Review the selected meaning's -ed pronunciation and sound micro-skill.","td-pronunciation");return done("needs_facts");}
  }
  return done(issues.length ? "needs_facts" : "ready");
}
