import {rootWorkflow, type RootReviewSkill,DEFAULT_ROOT_SKILL} from "./root-workflow";
export {isRootReviewSkill} from "./root-workflow";
import { latinRootWordBlocker, type CanonicalLatinRootFamily, type CanonicalLatinRootWord } from "@/lib/adle/morphology/latin-root-word-facts";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
export const LATIN_ROOT_REVIEW_SKILL = "D4_MOR_ROOTS_COMMON_LATIN_ROOTS";
export const isLatinRootReviewSkill = (skill: unknown): skill is typeof LATIN_ROOT_REVIEW_SKILL => skill === LATIN_ROOT_REVIEW_SKILL;
export const LATIN_ROOT_REVIEW_ROUTE = "latin_root_word_lab";
export type LatinRootReviewFeedback = { spreadsheetFixes: string[]; lessonDevelopment: string[] };
const spreadsheetFeedback = (...spreadsheetFixes: string[]): LatinRootReviewFeedback => ({ spreadsheetFixes, lessonDevelopment: [] });

export function latinRootReviewFeedback(bundle: MultiSenseCsvBundle | undefined, senseId: string | undefined,
  families: readonly CanonicalLatinRootFamily[],skill:RootReviewSkill=DEFAULT_ROOT_SKILL): LatinRootReviewFeedback {
  if (!bundle) return spreadsheetFeedback("Review this word's meaning, British pronunciation and word parts.");
  if (bundle.analyses.length && bundle.senseSet.senses.every(s => s.partOfSpeech!=="root" && bundle.analyses.some(a => a.senseId === s.id && a.parts.length === 1 && a.parts[0].kind === "base")))
    return spreadsheetFeedback("All reviewed meanings use whole base words. Keep their base-word families. Choose No under Use in lesson to leave them out of this upload; remove any stale root-lesson request in the Dictionary. A root lesson would need a separately reviewed root analysis.");
  const sense = bundle.senseSet.senses.find(s=>s.id===senseId);
  if (!sense) {
    const choices=bundle.senseSet.senses.filter(s=>s.partOfSpeech!=="root").map(s=>latinRootReviewFeedback(bundle,s.id,families,skill));
    const shared = (key: keyof LatinRootReviewFeedback) => choices[0]?.[key].filter(issue=>choices.every(choice=>choice[key].includes(issue)))??[];
    return { spreadsheetFixes: ["Choose one reviewed teaching meaning for this word.", ...shared("spreadsheetFixes")], lessonDevelopment: shared("lessonDevelopment") };
  }
  if(sense.partOfSpeech==="root")return spreadsheetFeedback("A root-only teaching entry cannot be a spelling target.");
  const analysis = bundle.analyses.find(a=>a.senseId===senseId);
  if(!analysis)return spreadsheetFeedback("Approve the word parts for this meaning.");
  const family = families.find(f=>f.familyKey===analysis.familyKey || analysis.familyLinks?.some(link=>link.familyKey===f.familyKey));
  if(!family)return spreadsheetFeedback(analysis.parts.some(p=>p.kind==="base")
    ? "This reviewed meaning uses a base-word analysis. Keep the base family, or approve a separate root analysis before assigning this lesson."
    : `Choose an approved ${rootWorkflow(skill).language} root family for this meaning.`);
  const link=analysis.familyLinks?.find(l=>l.familyKey===family.familyKey);
  const pronunciation=bundle.senseSet.pronunciations.find(p=>p.id===sense.pronunciationId);
  const facts:CanonicalLatinRootWord={canonicalWordId:bundle.wordId,spelling:bundle.displayWord,familyKey:family.familyKey,
    senseId:sense.id,definition:sense.definition,partOfSpeech:sense.partOfSpeech,ipa:pronunciation?.ipa??"",
    sentence:sense.dictationSentence??"",targetTokenIndex:sense.dictationTargetTokenIndex??-1,
    reviewStatus:"approved_for_first_exposure",reviewedAt:bundle.sourceSenseReviewedAt,morphologyId:"reviewed",
    componentPartId:link?.componentPartId??analysis.componentPartId,wordSum:analysis.wordSum,
    parts:analysis.parts as CanonicalLatinRootWord["parts"],joins:analysis.joins,transformations:analysis.transformations};
  const blocker=latinRootWordBlocker(facts,family,skill);
  const messages:Record<string,string>={root_family_not_approved_latin:"The selected family needs an approved Latin origin.",root_family_not_approved_greek:"The selected family needs an approved Greek origin.",
    word_meaning_or_parts_not_reviewed:"Approve this meaning and its word parts.",meaning_sentence_target_invalid:"Add a full dictation sentence containing this word once and set its exact position.",
    word_definition_pronunciation_or_sum_missing:"Complete the meaning, British IPA and word sum.",
    unsupported_or_incomplete_reviewed_word_parts:"Review the explicit root, prefix/suffix meanings and spelling. Keep the reviewed underlying forms and the letters visible in the word.",
    reviewed_root_component_mismatch:"The linked component must be the family's explicit root. Preserve existing Base analyses; review nested roots or alternate root forms separately.",
    reviewed_word_joins_invalid:"Review the joins between each word part.",
    reviewed_spelling_change_invalid:"Review each spelling change: link it to the correct part, keep its underlying and visible forms, and include the approved explanation."};
  const issues=blocker?[messages[blocker]??blocker]:[];
  const lessonDevelopment: string[] = [];
  if(!pronunciation?.spokenSyllableCount||!pronunciation.stressPattern?.trim())issues.push("Complete British spoken syllable count and stress.");
  return { spreadsheetFixes: issues, lessonDevelopment };
}

/** Flat compatibility view for existing eligibility and upload gates. */
export function latinRootReviewIssues(bundle: MultiSenseCsvBundle | undefined, senseId: string | undefined,
  families: readonly CanonicalLatinRootFamily[],skill:RootReviewSkill=DEFAULT_ROOT_SKILL): string[] {
  const feedback = latinRootReviewFeedback(bundle, senseId, families,skill);
  return [...feedback.spreadsheetFixes, ...feedback.lessonDevelopment];
}

export function latinRootSpellingReviewEligible(bundle:MultiSenseCsvBundle,families:readonly CanonicalLatinRootFamily[],ordinaryMemberIds:ReadonlySet<string>):boolean{
  return !bundle.senseSet.senses.every(s=>s.partOfSpeech==="root")&&(!families.some(f=>f.rootWordId===bundle.wordId)||ordinaryMemberIds.has(bundle.wordId));
}
