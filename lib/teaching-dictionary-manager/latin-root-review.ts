import { latinRootWordBlocker, type CanonicalLatinRootFamily, type CanonicalLatinRootWord } from "@/lib/adle/morphology/latin-root-word-facts";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";
export const LATIN_ROOT_REVIEW_SKILL = "D4_MOR_ROOTS_COMMON_LATIN_ROOTS";
export const isLatinRootReviewSkill = (skill: unknown): skill is typeof LATIN_ROOT_REVIEW_SKILL => skill === LATIN_ROOT_REVIEW_SKILL;
export const LATIN_ROOT_REVIEW_ROUTE = "latin_root_word_lab";
export type LatinRootReviewFeedback = { spreadsheetFixes: string[]; lessonDevelopment: string[] };
const spreadsheetFeedback = (...spreadsheetFixes: string[]): LatinRootReviewFeedback => ({ spreadsheetFixes, lessonDevelopment: [] });

export function latinRootReviewFeedback(bundle: MultiSenseCsvBundle | undefined, senseId: string | undefined,
  families: readonly CanonicalLatinRootFamily[]): LatinRootReviewFeedback {
  if (!bundle) return spreadsheetFeedback("Review this word's meaning, British pronunciation and word parts.");
  if (bundle.analyses.length && bundle.senseSet.senses.every(s => s.partOfSpeech!=="root" && bundle.analyses.some(a => a.senseId === s.id && a.parts.length === 1 && a.parts[0].kind === "base")))
    return spreadsheetFeedback("All reviewed meanings use whole base words. Keep their base-word families. Choose No under Use in lesson to leave them out of this upload; remove any stale Latin request in the Dictionary. A root lesson would need a separately reviewed root analysis.");
  const sense = bundle.senseSet.senses.find(s=>s.id===senseId);
  if (!sense) {
    const choices=bundle.senseSet.senses.filter(s=>s.partOfSpeech!=="root").map(s=>latinRootReviewFeedback(bundle,s.id,families));
    const shared = (key: keyof LatinRootReviewFeedback) => choices[0]?.[key].filter(issue=>choices.every(choice=>choice[key].includes(issue)))??[];
    return { spreadsheetFixes: ["Choose one reviewed teaching meaning for this word.", ...shared("spreadsheetFixes")], lessonDevelopment: shared("lessonDevelopment") };
  }
  if(sense.partOfSpeech==="root")return spreadsheetFeedback("A root-only teaching entry cannot be a spelling target.");
  const analysis = bundle.analyses.find(a=>a.senseId===senseId);
  if(!analysis)return spreadsheetFeedback("Approve the word parts for this meaning.");
  const family = families.find(f=>f.familyKey===analysis.familyKey || analysis.familyLinks?.some(link=>link.familyKey===f.familyKey));
  if(!family)return spreadsheetFeedback(analysis.parts.some(p=>p.kind==="base")
    ? "This reviewed meaning uses a base-word analysis. Keep the base family, or approve a separate Latin-root analysis before assigning this lesson."
    : "Choose an approved Latin or Latin-derived root family for this meaning.");
  const link=analysis.familyLinks?.find(l=>l.familyKey===family.familyKey);
  const pronunciation=bundle.senseSet.pronunciations.find(p=>p.id===sense.pronunciationId);
  const facts:CanonicalLatinRootWord={canonicalWordId:bundle.wordId,spelling:bundle.displayWord,familyKey:family.familyKey,
    senseId:sense.id,definition:sense.definition,partOfSpeech:sense.partOfSpeech,ipa:pronunciation?.ipa??"",
    sentence:sense.dictationSentence??"",targetTokenIndex:sense.dictationTargetTokenIndex??-1,
    reviewStatus:"approved_for_first_exposure",reviewedAt:bundle.sourceSenseReviewedAt,morphologyId:"reviewed",
    componentPartId:link?.componentPartId??analysis.componentPartId,wordSum:analysis.wordSum,
    parts:analysis.parts as CanonicalLatinRootWord["parts"],joins:analysis.joins,transformations:analysis.transformations};
  const blocker=latinRootWordBlocker(facts,family);
  const messages:Record<string,string>={root_family_not_approved_latin:"The selected family needs an approved Latin origin.",
    word_meaning_or_parts_not_reviewed:"Approve this meaning and its word parts.",meaning_sentence_target_invalid:"Add a full dictation sentence containing this word once and set its exact position.",
    word_definition_pronunciation_or_sum_missing:"Complete the meaning, British IPA and word sum.",
    unsupported_or_incomplete_reviewed_word_parts:"Review the explicit root, prefix/suffix meanings and spelling. This lesson currently needs unchanged, joined word parts.",
    reviewed_root_component_mismatch:"The linked component must be the family's explicit root. Preserve existing Base analyses; review nested roots or alternate root forms separately.",
    reviewed_word_joins_invalid:"Review the joins between each word part."};
  const issues=blocker?[messages[blocker]??blocker]:[];
  const lessonDevelopment: string[] = [];
  if(blocker==="unsupported_or_incomplete_reviewed_word_parts" || blocker==="reviewed_root_component_mismatch" && analysis.parts.filter(p=>p.kind==="root").length>1){
    const specific:string[]=[];
    if(analysis.transformations.length) specific.push(`The reviewed sum includes a spelling change (${analysis.transformations.map(t=>`${t.sourceText} → ${t.surfaceText}`).join("; ")}). The lesson needs support for this change; keep the approved dictionary analysis.`);
    const connectors=analysis.parts.filter(p=>p.kind==="connector");
    if(connectors.length) specific.push(`The reviewed sum uses a linking vowel (${connectors.map(p=>p.sourceText).join(", ")}). The lesson needs connector support.`);
    const roots=analysis.parts.filter(p=>p.kind==="root");
    if(roots.length>1) specific.push(`The reviewed sum contains multiple roots (${roots.map(p=>p.sourceText).join(" + ")}). The lesson needs support for more than one root in a word.`);
    const bases=analysis.parts.filter(p=>p.kind==="base");
    if(bases.length && roots.length) specific.push(`The reviewed sum includes another base (${bases.map(p=>p.sourceText).join(", ")}) alongside the root. The lesson needs support for this combination; keep the approved analysis.`);
    if(bases.length && !roots.length) issues.push(`The reviewed sum uses the base ${bases.map(p=>p.sourceText).join(", ")}. Preserve this analysis; add a separate reviewed root analysis if this word should join the Latin lesson.`);
    if(specific.length) { issues.splice(0,1); lessonDevelopment.push(...specific); }
    if (analysis.parts.some(p=>!p.sourceText.trim() || !p.surfaceText.trim() || !["root","connector"].includes(p.kind) && !p.gloss?.trim()))
      issues.push("Complete each word part's underlying form, visible letters and meaning.");
    if (analysis.parts.map(p=>p.surfaceText).join("") !== bundle.displayWord)
      issues.push("Correct the visible word parts so they reproduce the word's spelling.");
  }
  if(!pronunciation?.spokenSyllableCount||!pronunciation.stressPattern?.trim())issues.push("Complete British spoken syllable count and stress.");
  return { spreadsheetFixes: issues, lessonDevelopment };
}

/** Flat compatibility view for existing eligibility and upload gates. */
export function latinRootReviewIssues(bundle: MultiSenseCsvBundle | undefined, senseId: string | undefined,
  families: readonly CanonicalLatinRootFamily[]): string[] {
  const feedback = latinRootReviewFeedback(bundle, senseId, families);
  return [...feedback.spreadsheetFixes, ...feedback.lessonDevelopment];
}

export function latinRootSpellingReviewEligible(bundle:MultiSenseCsvBundle,families:readonly CanonicalLatinRootFamily[],ordinaryMemberIds:ReadonlySet<string>):boolean{
  return !bundle.senseSet.senses.every(s=>s.partOfSpeech==="root")&&(!families.some(f=>f.rootWordId===bundle.wordId)||ordinaryMemberIds.has(bundle.wordId));
}
