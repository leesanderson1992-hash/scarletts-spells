import { familyRelationshipFeedback } from './family-relationship';
import {senseSetErrors,type DictionaryPronunciation} from './senses';
import {IRREGULAR_PLURAL_SKILL,VES_PLURAL_SKILL,hasPluralComponentFamilyColumns,isPluralAuthoringWorkbookSkill,pluralWorkbookFields,PLURAL_MEANING_ACTIVITIES,pluralWorkbookChoice,type PluralWorkbookChoice} from './plural-workbook-contract';
import {isIrregularPastSkill,IRREGULAR_PAST_FIELDS,pastWorkbookLabels,PAST_SUBJECT_LABELS,PAST_BUILD_LABELS,type IrregularPastChoice} from './irregular-past-workbook';
import {PAST_PATTERN_LABELS} from '@/lib/adle/irregular-past/contracts';
import {ED_REGULAR_SKILL,isEdWorkbookSkill,ED_FUNCTION_LABELS,ED_WORKBOOK_FIELDS,type EdWorkbookChoice} from './ed-workbook-contract';
import { IRREGULAR_COMPARISON_SKILL } from "@/lib/adle/inflection/irregular";
import {isEdSoundSkill,edSoundFromIpa,ED_SKILL_FOR_SOUND} from "@/lib/adle/ed-sounds/contracts";
import { COMPARATIVE_FIELDS, COMPARATIVE_ELIGIBILITY, comparativeWorkbookFacts, type ComparativeWorkbookFacts } from "./comparative-workbook";
import { OUS_SKILL, OUS_MEANING_ACTIVITIES, OUS_MEANING_ACTIVITY_HELP, parseOusMeaningActivity, ousMeaningActivityLabel, ousMeaningChoiceKey, type OusMeaningChoice } from "./ous-meaning-activity";
import { workbookSourceCache } from "./workbook-source-cache";
import { SUPPORTING_SHEET, SUPPORTING_ROW_OFFSET, workbookRowLabel } from "./workbook-row-reference";
import { MENT_SKILL, MENT_REVIEW_HELP, mentExplanation } from "./ment-lesson-facts";
import { normaliseWrittenSyllableBreakdown, parseSyllableBreakdown } from "./authoring";
import {isGreekRootReviewSkill} from "./greek-root-lesson-review";
import {addGreekRootChoices, applyGreekRootChoices, greekRootDecisionCatalog} from "./greek-root-decision-choices";
import type {GreekWordContext} from "./greek-root-decision-data";
import type {GreekDraftFieldMap} from "./greek-root-content-prefill";
import {isLatinRootReviewSkill} from "./latin-root-review";
import {isRootReviewSkill} from "./root-workflow";
import type { LatinRootWorkbookReview } from "./latin-root-review-groups";
import { CUT_SOURCES } from "./schwa-syllables";
import type { WorkbookPartPrefill } from "./review-workbook-part-prefill";
import { isSchwaWorkbookSkill, SCHWA_WORKBOOK_FIELDS, SCHWA_SYLLABLE_FIELDS, type SchwaWorkbookFacts } from "./weak-vowel-workbook";
import { isHomophoneReviewSkill } from "./homophone-review-contract";
import { isCompoundWorkbookSkill, type CompoundWorkbookFacts } from "./compound-workbook";
import { isComparativeReviewSkill } from "./lesson-candidate";
import { ING_RULE_FOR_SKILL, type IngMicroSkill, type IngDictionaryWordV1 } from "@/lib/adle/ing/contracts";
import { ABLE_IBLE_SKILL, FUL_LESS_SKILL, isSuffixReviewSkill, type SuffixWorkbookFacts } from "./able-ible-workbook";
import { DICTIONARY_BANDS } from "./contracts";
import { UN_PREFIX_SKILL } from "./prefix-content";
import { isPrefixWorkbookSkill, NEGATIVE_PREFIX_SKILL, negativePrefixForBase, prefixWorkbookFieldLabel,
  prefixWorkbooks, prefixWorkbookForms, inPrefixMeaning, SUB_INTER_SUPER_PREFIX_SKILL } from "./prefix-workbook";
import ExcelJS from "exceljs";
import { baseWordSkillForNewWork, isHistoricalBaseWordSkill } from "@/lib/adle/base-word-skill-merge";
import { DIA_PREFIX_SKILL, diaSuffixOnlyRemainder, prefixOriginExplanation } from "./dia-prefix";
import { AUTO_TRANSFORMATION, TRANSFORMATION_OPTIONS, resolveTransformationType, transformationExplanation } from "./transformations";
import { unzipSync } from "fflate";
import { csvRecords, FLAT_IMPORT_PART_LIMIT } from "./csv";
import type { WorkbookFamily } from "./workbook-family-resolution";
import { COMPONENT_FAMILY_CSV_COLUMNS, MULTI_SENSE_CSV_COLUMNS, renderMultiSenseCsvBundles, type MultiSenseCsvBundle } from "./multi-sense-csv";

/** Historical Base Word files use the current lesson; shared -ed files use the approved IPA. */
export function workbookRequestedSkill(skill:string,row:Record<string,string>):string {
 if(!isEdSoundSkill(skill))return baseWordSkillForNewWork(skill);
 const baseSource=Array.from({length:FLAT_IMPORT_PART_LIMIT},(_,i)=>i+1).filter(i=>row[`part_${i}_kind`]==='base').map(i=>row[`part_${i}_underlying_form`]).at(-1);
 const sound=edSoundFromIpa(row.ipa??'',baseSource);
 if(!sound)throw Error(`Row ${row.workbook_row??''}: the selected British pronunciation must end in /t/, /d/ or /ɪd/.`);
 return ED_SKILL_FOR_SOUND[sound];
}

export type WorkbookFamilyTask = { row: number; word: string; meaning: string; base: string; sentence: string;
  senseId?: string; componentPartId?: string; baseKind?: "free_base" | "bound_root"; baseMeaning?: string; reviewFamilyKey?: string };
export type WorkbookFamilyDecision = { row: number; familyKey?: string; createSenseId?: string };

const isRootReviewWorkbook=(skill:unknown)=>isLatinRootReviewSkill(skill)||isGreekRootReviewSkill(skill);
const sheetName = "Words to review";
const headerRow = 3;
const csvColumns = MULTI_SENSE_CSV_COLUMNS.filter(key => key !== "requested_micro_skills");
const priority = ["display_word", "definition", "part_of_speech", "family_key", "dictation_sentence"];
const reviewKeys = [...priority.slice(0, 3), "use_in_lesson", "needs_review", ...priority.slice(3),
  ...csvColumns.filter(key => !priority.includes(key))];
const suffixFields = ["age_band", "frequency_band", "complexity_band", "has_schwa"] as const;
const prefixMeaningKey = "prefix_meaning_group";
const diaReviewKeys = ["prefix_origin_explanation", "prefix_parts_summary", "prefix_parts_meaning_explanation", "prefix_explanation_review", "prefix_sources", "prefix_review_note"];
const partIndexes = Array.from({ length: FLAT_IMPORT_PART_LIMIT }, (_, index) => index + 1);
const workbookPrefixParts = (row: Record<string, string>, allowed: readonly string[]) => partIndexes.filter(index =>
  row[`part_${index}_kind`] === "prefix" && allowed.includes(row[`part_${index}_underlying_form`]?.toLowerCase()));
const latinGuidanceKeys = ["lesson_review_status", "spreadsheet_fixes", "lesson_development", "publication_requirements"];
const partSummaryKey = "word_parts_summary";
const workbookKeys = (skill: string) => isRootReviewWorkbook(skill) ? [...reviewKeys.slice(0,4), ...(isGreekRootReviewSkill(skill) ? [partSummaryKey] : []), "root_family_root", "root_family_origin", "root_family_meaning", ...latinGuidanceKeys, ...reviewKeys.slice(4), "written_syllable_breakdown"] : isSchwaWorkbookSkill(skill) ? [...reviewKeys.slice(0, 3), "written_syllable_breakdown", ...reviewKeys.slice(3), ...SCHWA_WORKBOOK_FIELDS, "activity_cut_source"] : isCompoundWorkbookSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, "component_to_whole_relationship"]
  : isPluralAuthoringWorkbookSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, ...pluralWorkbookFields(skill), "plural_fact_action"] : isIrregularPastSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, ...IRREGULAR_PAST_FIELDS, "past_fact_action"] : isSuffixReviewSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, ...(skill === MENT_SKILL ? ["parts_meaning_explanation"] : []), ...(skill === OUS_SKILL ? ["meaning_activity", "meaning_activity_revision"] : [])]
  : isPrefixWorkbookSkill(skill) ? [...reviewKeys.slice(0, 4), prefixMeaningKey, ...reviewKeys.slice(4).flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, ...(skill === DIA_PREFIX_SKILL ? diaReviewKeys : [])] : isComparativeReviewSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields, ...COMPARATIVE_FIELDS] : skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(skill) || isIrregularPastSkill(skill) ? [...reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]), ...suffixFields,...(isEdWorkbookSkill(skill)?ED_WORKBOOK_FIELDS:[])] : reviewKeys.flatMap(key => key === "ipa" ? [key, "written_syllable_breakdown"] : [key]);
const hidden = new Set(["meaning_activity_revision", "canonical_word_id", "source_sense_reviewed_at", "sense_id", "pronunciation_id"]);
const label = (key: string) => ({
 plural_accept_regular_variant:'Also accept the alternative in Cover Check and Dictation',plural_number_use:'This noun spelling can be',plural_context_sentence:'Plural dictation sentence',plural_context_target_position:'Plural sentence target position (starting at 1)',plural_regular_variant:'Accepted regular plural alternative',
  plural_accept_s_variant:"Also accept the singular + s spelling", plural_teaching_base:"Complete singular base", plural_base_sense:"Singular base meaning ID (if needed)", plural_meaning_activity:"Plural meaning activity",plural_singular_sort:"Use singular base as a counting example",plural_fact_action:"Plural Dictionary facts",
  ...pastWorkbookLabels, past_fact_action:"Dictionary meaning action",
  ed_teaching_base:"Complete teaching base (optional)", ed_base_sense:"Complete base meaning ID (if needed)", ed_grammatical_function:"What does -ed do in this sentence?",
  prefix_origin_explanation: "Origin and meaning connection", prefix_parts_summary: "Parts proposed for teaching",
  prefix_parts_meaning_explanation: "Draft explanation: how the parts connect to the meaning", prefix_explanation_review: "Explanation review",
  prefix_sources: "Fact sources", prefix_review_note: "Review note",
  comparison_base: "Complete adjective base", comparison_base_sense: "Base meaning ID (only if ambiguous)", comparison_eligibility: "Adjective eligibility", comparison_paired_sentence: "Paired comparison dictation sentence", comparison_paired_sentence_est_first: "Paired dictation context (-est first)",
  meaning_activity: "Meaning activity",
  meaning_activity_revision: "Meaning activity revision (read only)",
  parts_meaning_explanation: "How the parts contribute to the meaning (optional)",
  word_parts_summary: "Word parts and meanings (read only)",
  lesson_review_status:"Review status (read only)", spreadsheet_fixes:"Fix in spreadsheet", lesson_development:"Needs lesson development", publication_requirements:"Other publishing requirements",
  root_family_root:"Associated root",root_family_origin:"Family origin (read only)",root_family_meaning:"Root meaning (read only)",
  written_syllable_breakdown: "Dictionary spoken syllable divisions", activity_cut_source: "Activity cut source", activity_syllables: "Alternative activity divisions (optional)", spoken_syllable_count: "Spoken syllable count",
  saved_plural_relationship: 'Saved relationship (from Dictionary)',
  display_word: "Word", definition: "Meaning", family_key: "Word family",
  component_to_whole_relationship: "How the parts make the meaning", use_in_lesson: "Use in lesson", needs_review: "Needs review", ipa: "IPA",
}[key] ?? key.replace(/^part_(\d+)_/, "Part $1 ").replaceAll("_", " ").replace(/^./, char => char.toUpperCase()));
const workbookLabel = (skill: string, key: string) => key === prefixMeaningKey ? prefixWorkbookFieldLabel(skill) : skill === IRREGULAR_COMPARISON_SKILL ? ({comparison_base:"Complete comparison base", comparison_eligibility:"Comparison eligibility", comparison_paired_sentence_est_first:"Paired dictation context (superlative first)"} as Record<string,string>)[key] ?? label(key) : label(key);

export async function buildReviewWorkbook(input: { skill: string; title: string; bundles: MultiSenseCsvBundle[];
  supportingWordKeys?:ReadonlySet<string>; reviewedSupportingKeys?:ReadonlySet<string>; selectedSenseIds?:ReadonlyMap<string,readonly string[]>;
  savedPluralRelationships?: ReadonlyMap<string,string>;
  pastFacts?: ReadonlyMap<string,IrregularPastChoice>; preservedSenseKeys?:ReadonlySet<string>;
  greekRootChoices?: boolean;
  wordContext?: readonly GreekWordContext[];
  draftFields?: GreekDraftFieldMap;
  nonStandaloneRows?: ReadonlySet<string>;
  notes: ReadonlyMap<string, string>; rootReviewFacts?: ReadonlyMap<string,{root:string;origin:string;meaning:string}>; families: ReadonlyMap<string, string[]>;
  prefixLessonChoices?: ReadonlyMap<string, { meaning: string; origin: string }>;
  wordPartPrefills?: ReadonlyMap<string, WorkbookPartPrefill>; rootFamilyOptions?: readonly string[];
  dictionaryDivisions?: ReadonlyMap<string, string>;
  mentExplanations?: ReadonlyMap<string, string>;
  ousMeaningChoices?: ReadonlyMap<string, OusMeaningChoice>;
  schwaFacts?: ReadonlyMap<string, SchwaWorkbookFacts>; compoundFacts?: ReadonlyMap<string, CompoundWorkbookFacts>; edFacts?:ReadonlyMap<string,EdWorkbookChoice>; pluralFacts?:ReadonlyMap<string,PluralWorkbookChoice>; suffixFacts?: ReadonlyMap<string, SuffixWorkbookFacts>; requestedSenses?: ReadonlyMap<string, string | null>;
  rootLessonReview?: ReadonlyMap<string, LatinRootWorkbookReview>;
  comparativeFacts?: ReadonlyMap<string, ComparativeWorkbookFacts>;
  affixChoices?: {prefix:Record<string,string[]>;suffix:Record<string,string[]>};
  latinRootReview?: ReadonlyMap<string, LatinRootWorkbookReview> }) {
  const keys: string[] = [...workbookKeys(input.skill), ...(hasPluralComponentFamilyColumns(input.skill) ? COMPONENT_FAMILY_CSV_COLUMNS : [])];
  const savedRelationships = new Map<string, string>(input.bundles.flatMap(bundle => bundle.analyses.flatMap(analysis =>
    analysis.familyRelationships?.length ? [[`${bundle.wordId}:${analysis.senseId}`,
      analysis.familyRelationships.map(link => familyRelationshipFeedback(link, bundle.displayWord)).join('\n')] as const] : [])));
  for (const [key, value] of input.savedPluralRelationships ?? []) savedRelationships.set(key, value);
  for(const bundle of input.bundles)for(const sense of bundle.senseSet.senses){
    const past=input.pastFacts?.get(`${bundle.wordId}:${sense.id}`);
    if(past?.past_base&&past.past_base_family&&past.past_build_mode)savedRelationships.set(`${bundle.wordId}:${sense.id}`,
      `${past.past_base} → ${bundle.displayWord} · Saved irregular past · ${past.past_build_mode==='unchanged'?'Spelling unchanged':'Learn the changed spelling'} · Lesson requirements checked separately`);
  }
  if (savedRelationships.size) keys.splice(isPluralAuthoringWorkbookSkill(input.skill) ? keys.indexOf('plural_teaching_base') : keys.length, 0, 'saved_plural_relationship');
  const workbook = new ExcelJS.Workbook();
  if(isGreekRootReviewSkill(input.skill))workbook.calcProperties.fullCalcOnLoad=true;
  if(input.greekRootChoices && isGreekRootReviewSkill(input.skill))addGreekRootChoices(workbook);
  const sheet = workbook.addWorksheet(sheetName, { views: [{ state: "frozen", xSplit: 1, ySplit: headerRow }] });
  sheet.columns = keys.map(key => ({ key, width: key === "parts_meaning_explanation" ? 64 : key === partSummaryKey ? 54 : ["spreadsheet_fixes", "lesson_development", "publication_requirements"].includes(key) ? 54 : key === "definition" || key === "needs_review" || key === "written_syllable_breakdown" ? 43
    : key === 'saved_plural_relationship' ? 55 : key === "family_key" || key === "dictation_sentence" ? 36 : 23, hidden: hidden.has(key) || isRootReviewWorkbook(input.skill) && key === "needs_review" || isHomophoneReviewSkill(input.skill) && ["family_key", "component_part_id", "relationship_kind"].includes(key) }));
  sheet.getCell("A1").value = input.title;
  sheet.getCell("A1").font = { bold: true, size: 15, color: { argb: "FF0F172A" } };
  sheet.getCell("A2").value = input.skill;
  sheet.getRow(2).hidden = true;
  sheet.getRow(headerRow).values = keys.map(key => workbookLabel(input.skill, key));
  sheet.getRow(headerRow).height = isRootReviewWorkbook(input.skill)?60:44;
  sheet.getRow(headerRow).alignment = { vertical: "middle", wrapText: true };
  sheet.getRow(headerRow).eachCell(cell => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
  });
  const familyOptions = workbook.addWorksheet("Family options", { state: "veryHidden" });
  const suffixWorkbook = isSuffixReviewSkill(input.skill);
  const prefixWorkbook = isPrefixWorkbookSkill(input.skill) ? prefixWorkbooks[input.skill] : null;
  const blankPrefixWorkbook = Boolean(prefixWorkbook && !input.bundles.length);
  const list = (choices: readonly string[], allowBlank = true): ExcelJS.DataValidation => ({
    type: "list", allowBlank, formulae: [`"${choices.join(",")}"`],
    showErrorMessage: true, error: "Choose a value from the list.",
  });
  const commonDropdowns: Record<string, ExcelJS.DataValidation> = {
    ...(isIrregularPastSkill(input.skill)?{past_pattern:list(Object.values(PAST_PATTERN_LABELS)),past_subject:list(Object.values(PAST_SUBJECT_LABELS)),past_build_mode:list(Object.values(PAST_BUILD_LABELS)),past_family_action:list(["Reuse approved family","Create family from this meaning"]),past_fact_action:list(["Save reviewed facts","Reuse this approved meaning"],false)}:{}),
    ...(input.skill === OUS_SKILL ? { meaning_activity: list(OUS_MEANING_ACTIVITIES) } : {}),
    ...(isComparativeReviewSkill(input.skill) ? {comparison_eligibility: list([COMPARATIVE_ELIGIBILITY[0], COMPARATIVE_ELIGIBILITY[input.skill === IRREGULAR_COMPARISON_SKILL ? 2 : 1]])} : {}),
    use_in_lesson: list(["Review", "Yes", "No"], false),
    part_of_speech: list(["verb", "noun", "adjective", "adverb", "pronoun", "preposition", "conjunction", "determiner", "interjection", "numeral", "contraction", "root"]),
  };
  if (isPluralAuthoringWorkbookSkill(input.skill) || suffixWorkbook || prefixWorkbook || input.skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(input.skill) || isIrregularPastSkill(input.skill) || isComparativeReviewSkill(input.skill) || isCompoundWorkbookSkill(input.skill) || isSchwaWorkbookSkill(input.skill)) {
    Object.assign(commonDropdowns, {
      age_band: list(DICTIONARY_BANDS.ageBand),
      frequency_band: list(DICTIONARY_BANDS.frequencyBand),
      complexity_band: list(DICTIONARY_BANDS.complexityBand),
      has_schwa: list(["Yes", "No"]),
    });
  }
  if (isSchwaWorkbookSkill(input.skill)) Object.assign(commonDropdowns, { activity_cut_source: list(CUT_SOURCES), weak_vowel_sound: list(["Schwa", "Other unstressed vowel"]), family_exploration: list(["Not used", "Use approved family"]), weak_vowel_occurrence: list(["1", "2", "3", "4"]) });
  if (prefixWorkbook) commonDropdowns[prefixMeaningKey] = list(prefixWorkbook.choices.map(choice => choice.label));
  if(input.skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS'){commonDropdowns.plural_accept_regular_variant=list(['Yes','No'],false);commonDropdowns.plural_number_use=list(['Plural only','Singular and plural'],false);commonDropdowns.plural_regular_variant=list(['None','Singular + s','Singular + es'],false);}
  if(isPluralAuthoringWorkbookSkill(input.skill)){commonDropdowns.plural_meaning_activity=list(Object.values(PLURAL_MEANING_ACTIVITIES),false);commonDropdowns.plural_singular_sort=list(['Yes','No'],false);commonDropdowns.plural_fact_action=list(['Save reviewed facts','Reuse this approved meaning'],false);}
  if(isEdWorkbookSkill(input.skill))commonDropdowns.ed_grammatical_function=list(["Use canonical context",...Object.values(ED_FUNCTION_LABELS)]);
  commonDropdowns.relationship_kind = list(["derived", "free_base", "regular_inflection", "irregular_inflection", "contraction", "historical_relative"]);
  if(input.skill===VES_PLURAL_SKILL)commonDropdowns.plural_accept_s_variant=list(["Yes","No"],false);
  for (let index = 1; index <= FLAT_IMPORT_PART_LIMIT; index++) {
    commonDropdowns[`part_${index}_kind`] = list(isCompoundWorkbookSkill(input.skill) ? ["base", "suffix"] : ["prefix", "base", "root", "suffix", "connector"]);
    commonDropdowns[`part_${index}_spelling_change_type`] = list([AUTO_TRANSFORMATION, ...TRANSFORMATION_OPTIONS.map(option => option.label)]);
    if (index > 1) commonDropdowns[`part_${index}_join_before`] = list(["none", "space", "hyphen"]);
    if (hasPluralComponentFamilyColumns(input.skill)) commonDropdowns[`part_${index}_family_relationship`] = commonDropdowns.relationship_kind;
  }
  const affixSheet = input.affixChoices ? workbook.addWorksheet("Affix meanings", {state:"veryHidden"}) : null;
  if (affixSheet && input.affixChoices) {
    affixSheet.addRow(["Kind and form", "Meaning list", "Prefix forms", "Suffix forms"]);
    for (const kind of ["prefix","suffix"] as const) {
      const forms=Object.keys(input.affixChoices[kind]).sort();
      const column=kind==="prefix"?3:4;
      forms.forEach((form,index)=>{affixSheet.getCell(index+2,column).value=form;});
      workbook.definedNames.add(`'Affix meanings'!$${column===3?"C":"D"}$2:$${column===3?"C":"D"}$${Math.max(2,forms.length+1)}`,kind==="prefix"?"ReviewedPrefixForms":"ReviewedSuffixForms");
      for (const form of forms) {
        const row=affixSheet.addRow([`${kind}:${form}`, `AffixMeanings${affixSheet.rowCount+1}`]);
        const values=[...new Set(input.affixChoices[kind][form])];
        values.forEach((meaning,index)=>{row.getCell(index+5).value=meaning;});
        const last=affixSheet.getColumn(values.length+4).letter;
        workbook.definedNames.add(`'Affix meanings'!$E$${row.number}:$${last}$${row.number}`,String(row.getCell(2).value));
      }
    }
    workbook.definedNames.add(`'Affix meanings'!$A$2:$B$${Math.max(2,affixSheet.rowCount)}`,"ReviewedAffixMeaningLists");
    workbook.definedNames.add("'Affix meanings'!$A$2000", "NoAffixChoices");
  }
  const addDropdowns = (row: ExcelJS.Row) => {
    for (const [key, validation] of Object.entries(commonDropdowns)) row.getCell(key).dataValidation = validation;
    if (affixSheet) for (const index of partIndexes) {
      const kind=`$${sheet.getColumn(`part_${index}_kind`).letter}${row.number}`;
      const source=`$${sheet.getColumn(`part_${index}_underlying_form`).letter}${row.number}`;
      row.getCell(`part_${index}_underlying_form`).dataValidation={type:"list",allowBlank:true,formulae:[`INDIRECT(IF(${kind}="prefix","ReviewedPrefixForms",IF(${kind}="suffix","ReviewedSuffixForms","NoAffixChoices")))`],showErrorMessage:false};
      row.getCell(`part_${index}_meaning`).dataValidation={type:"list",allowBlank:true,formulae:[`INDIRECT(IFERROR(VLOOKUP(${kind}&":"&${source},ReviewedAffixMeaningLists,2,FALSE),"NoAffixChoices"))`],showErrorMessage:false};
      row.getCell(`part_${index}_meaning`).note="Choose a reviewed meaning for this affix and this word. A different reviewed meaning may be entered as text; do not use the whole word definition.";
    }
    // Preserve literal apostrophes and prevent Excel coercing editable word forms.
    for (const index of partIndexes) for (const field of ["underlying_form", "visible_letters"])
      row.getCell(`part_${index}_${field}`).numFmt = "@";
  };
  const [headers, ...rows] = csvRecords(renderMultiSenseCsvBundles(input.bundles, { componentFamilies: hasPluralComponentFamilyColumns(input.skill) }));
  for (const values of rows) {
    const entry = Object.fromEntries(headers.map((key, i) => [key, (values[i] ?? "").replace(/^'(?=[=+@\-\t\r])/u, "")]));
    const rootContext=input.rootReviewFacts?.get(entry.canonical_word_id);
    const partPrefill = input.wordPartPrefills?.get(`${entry.canonical_word_id}:${entry.sense_id}`);
    for (const [key, value] of Object.entries(partPrefill?.fields ?? {})) if (!entry[key] || /^part_\d+_id$/u.test(key)) entry[key] = value;
    for (const index of partIndexes) {
      if(rootContext&&entry[`part_${index}_kind`]==="root"&&entry[`part_${index}_underlying_form`]===rootContext.root&&entry[`part_${index}_id`]===entry.component_part_id)entry[`part_${index}_meaning`]=rootContext.meaning;
      const prefix = `part_${index}_`;
      const source = entry[`${prefix}underlying_form`], surface = entry[`${prefix}visible_letters`];
      if (!source || !surface || source === surface) continue;
      const type = resolveTransformationType(entry[`${prefix}spelling_change_type`], source, surface);
      entry[`${prefix}spelling_change_type`] = TRANSFORMATION_OPTIONS.find(option => option.type === type)?.label ?? "Other reviewed change";
      entry[`${prefix}spelling_change_explanation`] ||= type ? transformationExplanation(type, source, surface) : "";
    }
    const schwa = input.schwaFacts?.get(entry.canonical_word_id);
    const nonStandalone=input.nonStandaloneRows?.has(`${entry.canonical_word_id||entry.display_word.toLowerCase()}:${entry.sense_id}`)??false;
    const notes = [
      ...(isSchwaWorkbookSkill(input.skill) ? [!schwa?.written_syllable_breakdown ? "Review Dictionary spoken syllable divisions." : "",
        schwa?.activity_cut_source === "Review conflict" ? "Activity cuts conflict with Dictionary divisions. Choose the cut source." : ""] : []),
      input.notes.get(entry.canonical_word_id || entry.display_word.toLowerCase()),
      !nonStandalone && entry.part_of_speech !== "root" && !entry.dictation_sentence ? "Add a dictation sentence for this meaning." : "",
      ...(partPrefill?.issues ?? (!entry.part_1_kind ? ["Review the word parts."] : [])),
      !isIrregularPastSkill(input.skill) && !isHomophoneReviewSkill(input.skill) && !isSchwaWorkbookSkill(input.skill) && !entry.family_key ? "Choose the teaching family for this meaning." : "",
      !nonStandalone && (!entry.ipa || !entry.spoken_syllable_count || !entry.stress_pattern)
        ? "Check pronunciation, syllable count and stress." : "",
    ].filter(Boolean).join(" ");
    if (prefixWorkbook) {
      const parts = workbookPrefixParts(entry, prefixWorkbookForms(input.skill as keyof typeof prefixWorkbooks));
      if (parts.length === 1) {
        const prefix = entry[`part_${parts[0]}_underlying_form`].toLowerCase();
        const gloss = entry[`part_${parts[0]}_meaning`]?.trim().toLowerCase();
        const choices = input.skill === NEGATIVE_PREFIX_SKILL ? prefixWorkbook.choices : prefixWorkbook.choices.filter(choice => choice.prefix === prefix);
        entry[prefixMeaningKey] = (choices.length === 1 ? choices[0] : choices.find(choice => choice.gloss === gloss))?.label ?? "";
      }
    }
    const savedPrefix = input.prefixLessonChoices?.get(`${entry.canonical_word_id}:${entry.sense_id}`);
    if (input.skill === DIA_PREFIX_SKILL && savedPrefix) {
      entry[prefixMeaningKey] = prefixWorkbook?.choices.find(choice => choice.id === savedPrefix.meaning)?.label ?? "";
      entry.prefix_origin_explanation = savedPrefix.origin;
    }
    const rootFacts=input.rootReviewFacts?.get(entry.canonical_word_id);
    const latinReview=(input.rootLessonReview?.get(entry.canonical_word_id)||input.rootLessonReview?.get(entry.display_word.toLowerCase()))||input.latinRootReview?.get(entry.canonical_word_id);
    const ousChoice = input.ousMeaningChoices?.get(ousMeaningChoiceKey(entry.canonical_word_id, entry.sense_id));
    const row = sheet.addRow({ ...entry, saved_plural_relationship: savedRelationships.get(entry.canonical_word_id+':'+entry.sense_id) ?? '', ...input.pastFacts?.get(`${entry.canonical_word_id||entry.display_word.toLowerCase()}:${entry.sense_id}`),plural_fact_action:input.preservedSenseKeys?.has(`${entry.canonical_word_id}:${entry.sense_id}`)?"Reuse this approved meaning":"Save reviewed facts",past_fact_action:input.preservedSenseKeys?.has(`${entry.canonical_word_id}:${entry.sense_id}`)?"Reuse this approved meaning":"Save reviewed facts", ...input.comparativeFacts?.get(entry.canonical_word_id || entry.display_word.toLowerCase()), meaning_activity: ousMeaningActivityLabel(ousChoice?.activity), meaning_activity_revision: ousChoice?.revision ?? "", parts_meaning_explanation: input.mentExplanations?.get(`${entry.canonical_word_id}:${entry.sense_id}`) ?? "", written_syllable_breakdown: input.dictionaryDivisions?.get(entry.canonical_word_id || entry.display_word.toLowerCase()) ?? "", root_family_root:rootFacts?.root??"",root_family_origin:rootFacts?.origin??"",root_family_meaning:rootFacts?.meaning??"", ...input.schwaFacts?.get(entry.canonical_word_id), ...input.suffixFacts?.get(entry.canonical_word_id || entry.display_word.toLowerCase()), ...input.edFacts?.get(`${entry.canonical_word_id||entry.display_word.toLowerCase()}:${entry.sense_id}`), ...input.pluralFacts?.get(`${entry.canonical_word_id||entry.display_word.toLowerCase()}:${entry.sense_id}`), component_to_whole_relationship: input.compoundFacts?.get(entry.canonical_word_id)?.componentToWholeRelationship ?? "", use_in_lesson: latinReview?.status === "Excluded" ? "No" : (input.selectedSenseIds?.get(entry.canonical_word_id || entry.display_word.toLowerCase())?.includes(entry.sense_id)||input.requestedSenses?.get(entry.canonical_word_id || entry.display_word.toLowerCase()) === entry.sense_id) ? "Yes" : "Review", needs_review: notes,
      lesson_review_status:latinReview?.status??"", spreadsheet_fixes:latinReview?.spreadsheetFixes.join("\n")??"",
      lesson_development:latinReview?.lessonDevelopment.join("\n")??"", publication_requirements:latinReview?.publicationRequirements.join("\n")??"" });
    if(isPluralAuthoringWorkbookSkill(input.skill)){const value=row.getCell("plural_meaning_activity").text as keyof typeof PLURAL_MEANING_ACTIVITIES;row.getCell("plural_meaning_activity").value=PLURAL_MEANING_ACTIVITIES[value]??value;}
    if(isEdWorkbookSkill(input.skill)){
      const value=row.getCell('ed_grammatical_function').text as keyof typeof ED_FUNCTION_LABELS;
      row.getCell('ed_grammatical_function').value=ED_FUNCTION_LABELS[value]??value??'Use canonical context';
    }
    const guidanceLength=latinReview?Math.max(...[latinReview.spreadsheetFixes,latinReview.lessonDevelopment,latinReview.publicationRequirements].map(items=>items.join("\n").length)):notes.length;
    row.height = (input.skill === ED_REGULAR_SKILL || isPluralAuthoringWorkbookSkill(input.skill)) ? Math.max(64, Math.min(140, Math.ceil(notes.length / 48) * 14 + 12)) : isRootReviewWorkbook(input.skill)?Math.max(64,Math.min(350,Math.ceil(guidanceLength/50)*14+24)):32;
    row.alignment = { vertical: "middle", wrapText: true };
    addDropdowns(row);
    if (latinReview) for (const key of latinGuidanceKeys) {
      row.getCell(key).font = { color: { argb: "FF475569" } };
      if (key === "lesson_development" && latinReview.lessonDevelopment.length)
        row.getCell(key).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF4D6" } };
      if (key === "spreadsheet_fixes" && latinReview.spreadsheetFixes.length)
        row.getCell(key).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDEDF7" } };
    }
    for (const key of partPrefill?.missingFields ?? []) {
      row.getCell(key).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDEDF7" } };
      row.getCell(key).note = partPrefill!.issues.join("\n");
    }
    if(isRootReviewWorkbook(input.skill)){
      const required=nonStandalone?["definition"]:["definition","part_of_speech","ipa","spoken_syllable_count","stress_pattern","dictation_sentence","dictation_target_token_index","family_key","component_part_id","relationship_kind"];
      for(const index of partIndexes)if(entry[`part_${index}_underlying_form`]||index===1)required.push(...["kind","underlying_form","visible_letters","meaning"].map(field=>`part_${index}_${field}`),...(index>1?[`part_${index}_join_before`]:[]));
      for(const key of required)if(!entry[key]){row.getCell(key).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFFDEDF7"}};row.getCell(key).note=`Complete this teaching fact before assigning the word to Common ${isGreekRootReviewSkill(input.skill)?"Greek":"Latin"} roots.`;}
      if(!nonStandalone&&!input.draftFields&&!partIndexes.some(index=>entry[`part_${index}_kind`]==="root")){
        row.getCell("family_key").fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFFDEDF7"}};
        const bases=partIndexes.filter(index=>entry[`part_${index}_kind`]==="base");
        for(const index of bases.length?bases:[1]){
          row.getCell(`part_${index}_kind`).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFFDEDF7"}};
          row.getCell(`part_${index}_kind`).note="Confirm the exact reviewed root component. Existing base roles have been retained; keep an intended base-word analysis.";
        }
      }
    }
    const familyPart = Array.from({ length: FLAT_IMPORT_PART_LIMIT }, (_, index) => index + 1)
      .find(index => (entry[`part_${index}_id`] || `part_${index}`) === entry.component_part_id
        || (!entry.component_part_id && ["base", "root"].includes(entry[`part_${index}_kind`])));
    const familyChoices = input.families.get(entry[`part_${familyPart}_underlying_form`]) ?? [];
    const options = [...new Set([...familyChoices, ...((isSchwaWorkbookSkill(input.skill)||isRootReviewWorkbook(input.skill)) ? input.rootFamilyOptions ?? [] : []), entry.family_key, "Needs family review"].filter(Boolean))];
    const start = familyOptions.rowCount + 1;
    for (const family of options) familyOptions.addRow([family]);
    const rangeName = `FamilyChoices${row.number}`;
    workbook.definedNames.add(`'Family options'!$A$${start}:$A$${familyOptions.rowCount}`, rangeName);
    row.getCell("family_key").dataValidation = { type: "list", allowBlank: true, formulae: [rangeName] };
    if (hasPluralComponentFamilyColumns(input.skill)) for (const index of partIndexes) {
      const choices = [...new Set([...(input.families.get(entry[`part_${index}_underlying_form`]) ?? []), entry[`part_${index}_family_key`], "Needs family review"].filter(Boolean))];
      const first = familyOptions.rowCount + 1;
      for (const choice of choices) familyOptions.addRow([choice]);
      const name = `ComponentFamily${row.number}Part${index}`;
      workbook.definedNames.add(`'Family options'!$A$${first}:$A$${familyOptions.rowCount}`, name);
      row.getCell(`part_${index}_family_key`).dataValidation = { type: "list", allowBlank: true, formulae: [name] };
    }
    for (const key of ["use_in_lesson", "family_key", "definition", "part_of_speech", "dictation_sentence"]) {
      if (key !== "use_in_lesson" && entry[key]) continue;
      row.getCell(key).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDEDF7" } };
    }
    const drafted=input.draftFields?.get(`${entry.canonical_word_id||entry.display_word.toLowerCase()}:${entry.sense_id}`);
    for(const key of drafted??[])if(keys.includes(key))row.getCell(key).font={color:{argb:"FF2563EB"}};
    if(isGreekRootReviewSkill(input.skill)){
      const parts=partIndexes.filter(index=>entry[`part_${index}_underlying_form`]);
      const result=parts.map(index=>`${entry[`part_${index}_underlying_form`]} = ${entry[`part_${index}_meaning`]||"Meaning needs review"}`).join("\n");
      // Derive the review view from the editable part cells so it follows edits.
      const terms=partIndexes.map((index,i)=>{
        for(const field of ["underlying_form","meaning"])if(!entry[`part_${index}_${field}`])row.getCell(`part_${index}_${field}`).value=null;
        const form=row.getCell(`part_${index}_underlying_form`).address;
        const meaning=row.getCell(`part_${index}_meaning`).address;
        return `IF(${form}="","",${i?'CHAR(10)&':''}${form}&" = "&IF(${meaning}="","Meaning needs review",${meaning}))`;
      });
      const cell=row.getCell(partSummaryKey);
      cell.value={formula:terms.join("&"),result};
      cell.font={color:{argb:drafted?.size?"FF2563EB":"FF0F172A"}};
      row.height=Math.max(row.height??64,parts.length*18+20);
    }
  }
  {
    const rootOptions = (isSchwaWorkbookSkill(input.skill)||isRootReviewWorkbook(input.skill)) ? input.rootFamilyOptions ?? [] : [];
    let blankFamilyValidation = list(["Needs family review"]);
    if (rootOptions.length) {
      const start = familyOptions.rowCount + 1;
      for (const option of [...rootOptions, "Needs family review"]) familyOptions.addRow([option]);
      workbook.definedNames.add(`'Family options'!$A$${start}:$A$${familyOptions.rowCount}`, "ReviewedRootFamilyChoices");
      blankFamilyValidation = { type: "list", allowBlank: true, formulae: ["ReviewedRootFamilyChoices"] };
    }
    const firstBlankRow = headerRow + rows.length + 1;
    for (let number = firstBlankRow; number < firstBlankRow + 100; number++) {
      const row = sheet.getRow(number);
      addDropdowns(row);
      row.getCell("family_key").dataValidation = blankFamilyValidation;
    }
  }
  sheet.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: keys.length } };
  const rule = ING_RULE_FOR_SKILL[input.skill as IngMicroSkill];
  const wordPartsExample = input.skill === ABLE_IBLE_SKILL ? "For washable, enter wash as the base and able as the suffix." : input.skill === FUL_LESS_SKILL ? "For helpful, enter help as the base and ful as the suffix."
    : suffixWorkbook ? "Use the full base spelling and the final suffix taught in this lesson."
      : rule === "ie_to_y" ? "For tying, enter tie as the underlying form and ty as the visible letters."
    : rule === "double_final_consonant" ? "For hopping, enter hop as the underlying form and hopp as the visible letters."
      : rule === "regular" ? "For walking, enter walk as both forms."
        : rule === "drop_e" ? "For caring, enter care as the underlying form and car as the visible letters."
          : input.skill === UN_PREFIX_SKILL ? "For unkind, enter un as the prefix and kind as the base."
            : input.skill === NEGATIVE_PREFIX_SKILL ? "For illegal, enter il as the prefix and legal as the base."
            : input.skill === SUB_INTER_SUPER_PREFIX_SKILL ? "For subsoil, enter sub as the prefix and soil as the base."
            : prefixWorkbook ? "For misread, enter mis as the prefix and read as the base."
              : "Enter the underlying form and visible letters for each part.";
  const spellingChangeExample = input.skill === ABLE_IBLE_SKILL ? "For noticeable, retain notice as the underlying form and visible letters." : rule === "ie_to_y" ? "For tying, change the final ie to y before adding -ing."
    : rule === "double_final_consonant"
      ? "For beginning, the final syllable of begin has primary stress. Enter unstressed-primary-unstressed for beginning."
      : rule === "regular" ? "For walking, the base walk stays the same."
        : rule === "drop_e" ? "For caring, drop the final e before adding -ing."
          : "Keep the underlying base and enter the letters visible in the word.";
  const guide = workbook.addWorksheet("Field guide");
  guide.columns = [{ width: 27 }, { width: 104 }];
  guide.addRows([
    ["Field", "How to fill it in"],
    ["Use in lesson", "Choose Yes on the intended meaning. Keep all existing meaning rows. Words with no Yes stay out of this upload."],
    ["Word family", isRootReviewWorkbook(input.skill) ? isGreekRootReviewSkill(input.skill) ? "Choose an approved Greek bound-root family for the exact reviewed component. Preserve every current family link. Alternate forms need their own reviewed authority." : "Choose a reviewed Latin or Latin-derived bound-root family. Origin and root meaning are read-only context, inherited from the family. Preserve existing Base analyses; alternate and nested root forms need separate review." : isHomophoneReviewSkill(input.skill) ? "Not required for this homophone lesson. Existing family links are retained; no new family approval is requested." : "Choose the approved family that matches the meaning. Leave the family blank or choose Needs family review to resolve it after uploading."],
    ["Meaning and pronunciation", "Confirm the definition, part of speech, IPA, syllable count and stress. Use the same pronunciation ID for identical pronunciations."],
    ["Word parts", `Keep the full base and its visible letters in separate fields. ${wordPartsExample} Use none for a join with no space.`],
    ["Spelling change", `Choose a standard rule from the dropdown, or leave blank / choose ${AUTO_TRANSFORMATION} to infer a clear change on upload. Standard explanations are filled automatically. Other reviewed change requires your explanation. ${spellingChangeExample} Keep the suffix separate: force → forc uses Drop final e; ible is a separate suffix part.`],
    ["Contractions and apostrophes", "Choose Contraction for will → 'll, had → 'd, is → 's, are → 're, and similar shortened forms. Enter the full underlying word and include the apostrophe in Visible letters. The explanation is filled automatically. In Excel, type two apostrophes (''ll) to store and display one ('ll), or put a space before 'll; surrounding spaces are removed on upload. Set Join before to none."],
    ["Family relationship", "Selecting a family for a single base links that base. For words with multiple bases, specify the component part ID."],
    ["Dictation", "Use the word once. Count from zero for the target position. In She is caring for a sick bird, caring is position 2."],
    ["Existing facts", "Confirm any facts copied from older Dictionary or lesson records. Keep the hidden IDs and source revision supplied in the workbook."],
  ]);
  if (input.skill === OUS_SKILL) guide.addRow(["Meaning activity", OUS_MEANING_ACTIVITY_HELP]);
  if(isComparativeReviewSkill(input.skill))guide.addRow(["Paired dictation contexts","Supply two reviewed contexts per group: the first has the comparative before the superlative, and the second has the superlative before the comparative. Each form occurs exactly once. One context is selected per group per lesson and remains frozen on reload. Existing issued lessons retain their original content."]);
  if (!isSchwaWorkbookSkill(input.skill) && !isRootReviewWorkbook(input.skill) && !prefixWorkbook) guide.addRow(["Dictionary spoken syllable divisions", "Review the split as the word is spoken, for example bed·room. Use ordinary spelling and middle dots, not word parts or IPA. Separator hyphens are normalised on upload. Choosing Yes under Use in lesson approves the supplied divisions and updates the Teaching Dictionary. A blank preserves the existing divisions."]);
  if (prefixWorkbook) guide.addRows([
    ["Dictionary spoken syllable divisions", "Enter the spoken divisions using ordinary letters and middle dots, for example im·port. Separator hyphens are converted on upload. The divisions must rejoin to the spelling and match Spoken syllable count. Choosing Yes approves the supplied Dictionary divisions for reuse across lessons; a blank preserves the saved divisions."],
    ["Age, frequency and complexity", "Choose a value from each dropdown. Existing Dictionary values are prefilled. Reviewed changes are saved in the draft and applied to the Dictionary when published."],
    ["Has schwa", "Choose Yes if the selected pronunciation contains the weak vowel /ə/, otherwise No. The diphthong /əʊ/ does not count as schwa. A blank preserves the existing choice."],
    ["Canonical facts and publication", "Meaning, dictation, pronunciation and word parts come from the reviewed Dictionary meaning. Publish rebuilds the lesson content from those facts. Upload does not make words Active; complete family resolution and publish the ready words."],
  ]);
  if(input.greekRootChoices)guide.addRows([
    ["Word parts and meanings", "The breakdown beside each word reads from its editable Part 1, Part 2 and later fields. Each part has its own meaning. Change those part fields to correct an analysis; the summary updates when the workbook recalculates."],
    ["Blue draft facts", "Blue text in the editable meaning, UK IPA, sentence and part fields is an editorial draft. Review it before upload. Check workbook saves complete reviewed facts through the existing flow; Include/Hold/Exclude remains a separate word choice. Saved facts and original approval wording are retained in Word context. Root/prefix references need no standalone IPA, sentence or recording."],
    ["Root choices", "Edit Include/Hold/Exclude on Root choices. Blue recommendations are not your approval. Include chooses a sole ordinary meaning automatically; for several meanings choose Yes on one Words to review row. Hold/Exclude skip this upload and do not deassign saved words. Include in any group selects the word once; groups never create family memberships."],
    ["Missing facts", "Pink cells are missing teaching facts. Complete the selected meaning's definition, pronunciation, sentence and parts before uploading. Root groups without an approved family remain proposals. Family resolution and Preview show what remains before assignment or publishing."],
    ["Word sums and memberships", "The sum is reconstructed from the exact underlying parts and spelling changes. Root grouping is a proposal only. Word family and component part ID specify a reviewed membership; existing multiple links are retained by the upload guard. Exact saved/proposed sums and all membership links are in Word context."],
  ]);
  if (isRootReviewSkill(input.skill)) guide.addRows([
    ["Existing Dictionary facts", "Missing export fields are prefilled from existing Dictionary records for a single teaching meaning. Copied facts and historical word parts still need confirmation. Existing base/root roles are retained. Missing part meanings and spelling-change explanations stay highlighted. Words with several meanings keep their separate reviewed records."],
    ["Spoken syllable divisions", "Review the Dictionary spoken divisions using a middle dot, for example por·ta·ble. Hyphens used as syllable separators are normalised on upload. A blank preserves the existing divisions; this field updates Dictionary facts, not a separate lesson copy."],
    ["Affix choices", "Choose prefix or suffix, then select its underlying form and the meaning used in this word. Meaning choices follow that affix. Existing reviewed meanings are retained; review a new meaning before typing it."],
    ["Export scope", "The default export contains Needs attention words only. Already live, Ready to publish and Excluded are separate optional exports. Keep every meaning row for an exported word, even when only one meaning needs a lesson selection."],
    ["Fix in spreadsheet", "Complete the listed facts using the existing fields and dropdowns. Choose Yes under Use in lesson for one reviewed teaching meaning. Choose No to leave a word out of this upload; No does not remove a saved lesson request or deassign the word."],
    ["Needs lesson development", "Reviewed spelling changes, linking vowels, multiple roots and root-plus-base structures are supported. Only a genuine remaining lesson limitation appears here. Keep the approved word analysis."],
    ["Other publishing requirements", "These requirements include family size, combined lesson capacity and route availability. Adding reviewed family members can help capacity; enabling a route is an admin action. Uploading this workbook does not publish automatically."],
    ["Review guidance", "Review status and the three action columns describe the export snapshot. They are ignored on upload and recalculated on the website after review. Family origin and root meaning are read-only context. Excluded exports start with No and stay excluded unless explicitly approved again."],
  ]);
  if (isCompoundWorkbookSkill(input.skill)) guide.addRows([
    ["Compound components", "Enter each whole component as a base, with its approved meaning. Use none, space or hyphen for every join. The visible parts and joins must reproduce the exact spelling."],
    ["How the parts make the meaning", "One plain sentence explaining the compound meaning. Example: A bedroom is a room with a bed, used for sleeping. Existing reviewed explanations are prefilled."],
    ["Teaching family", "Choose the family for the component identified by Component part id. The first component is used when that field is empty. Other component meanings remain in the approved word parts."],
  ]);
  if (input.skill === UN_PREFIX_SKILL) guide.addRow([
    "Prefix meaning group",
    "Choose Not or Reverse for the meaning used in the lesson. Uploading fills the meaning of the un- word part and the ADLE Meaning group. Choose Not for untidy and Reverse for unlock.",
  ]);
  if (input.skill === NEGATIVE_PREFIX_SKILL) guide.addRow([
    prefixWorkbookFieldLabel(input.skill),
    "Choose not, in or upon, or make for this word. This fills the prefix part’s meaning on upload. Prefix spelling is separate: for not, use im- before b, m or p, il- before l, ir- before r, and in- before most other letters. A blank choice uses the part’s reviewed meaning; it never assumes not. The lesson’s Prefix Form Sort still checks spelling, separately from meaning.",
  ]);
  else if (prefixWorkbook && input.skill !== UN_PREFIX_SKILL) guide.addRow([
    prefixWorkbookFieldLabel(input.skill),
    `Choose ${prefixWorkbook.choices.map(choice => `${choice.label} for ${choice.prefix}-`).join(" and ")}. Leave this blank to use the group for the prefix you enter.`,
  ]);
  if (isSchwaWorkbookSkill(input.skill)) guide.addRows([
    ["Weak vowel target", "Enter the target letter or complete ending, for example a or ar. Choose its occurrence (1 means the first). Targets must contain one written vowel."],
    ["Weak vowel sound", "Choose Schwa or Other unstressed vowel for the selected British pronunciation. A quiet vowel is not always a schwa."],
    ["Dictionary spoken syllable divisions", "Review every word here, for example wri·ter. Split the word as it is spoken, using its normal spelling and middle dots; separator hyphens are converted. The divisions must rejoin to the spelling. Upload updates the Teaching Dictionary once for reuse by all Schwa lessons. Use the approved British pronunciation; do not split by base, prefix or suffix. Enter ordinary letters, not IPA."],
    ["Activity cut source", "Use dictionary is the default. Existing conflicting cuts are flagged: choose Use dictionary or Reviewed alternative. Leave alternative divisions blank unless a different activity cut is intentionally reviewed."],
    ["Alternative activity divisions (optional)", "Only for Reviewed alternative. Use middle dots; separate accepted alternatives with |. Never use word parts as a substitute for syllable review."],
    ["Spoken syllable count", "The number heard in the selected pronunciation. This is a count, matching the number of spoken syllable divisions."],
    ["Family exploration", "Choose Not used to opt out. Use approved family includes exploration automatically in new lessons once its approved base/root and at least two approved members are available. While the family waits, the core word can still be published and Active. Resolve its family link in this flow."],
    ["Publication", "Upload saves the reviewed Dictionary facts and activity annotations. Missing facts stay in Bulk review. One Publish click releases all ready words."],
  ]);
  if (blankPrefixWorkbook) guide.addRows([
    ["New words", "Start on the first blank row. Enter the spelling, meaning, part of speech, IPA, spoken syllable count, stress and dictation. The upload fills the hidden IDs."],
    ["Prefix and base", `For part 1 choose prefix and enter ${isPrefixWorkbookSkill(input.skill) ? prefixWorkbookForms(input.skill).join(" or ") : ""} for both forms. For part 2 choose base and enter the base spelling and its meaning. Set the join to none and the relationship to derived.`],
    ["Before publishing", isHomophoneReviewSkill(input.skill) ? "Choose the meaning taught by the contrast set. A reviewed workbook approves Dictionary facts; changed contrast-set teaching content still needs its own lesson release." : "Resolve the base family in Bulk review if needed. Open the saved lesson draft to complete any remaining lesson checks."],
  ]);
  if (isComparativeReviewSkill(input.skill)) guide.addRows([
    ["Comparison decisions", "Enter the complete comparison base, select its meaning ID only when ambiguous, and confirm the appropriate reviewed eligibility decision. Irregular groups use whole comparison forms; many and much share the many group. Suitable regular adjectives may have any syllable count. The paired sentence must use the comparative then the superlative exactly once each. Existing approved facts are reused; missing base meanings can be saved on Supporting bases in this upload."],
    ["Complete adjective sets", "Review the base, comparative and superlative together. Use one coherent comparison meaning. Regular forms share their approved predecessor family. Irregular forms keep their own approved Dictionary ancestry; their comparison group does not invent a morphological base."],
    ["Word parts", input.skill === IRREGULAR_COMPARISON_SKILL ? "Use each irregular word as its complete reviewed base. Keep its own Dictionary family and full selected meaning. The comparison relationship does not add an er or est part." : "Use one base part for the base word. For the other two forms, add er or est. Record the visible base letters and any spelling change."],
    ["Publish", "Upload saves reviewed Dictionary facts. Preview checks the complete three-word set before Publish makes it available in ADLE."],
  ]);
  if (suffixWorkbook) guide.addRows([
    ["New words", "Use the first 100 empty rows for new entries. Choose Needs family review to find or create a family in Bulk review."],
    ["Dictionary bands", "Use the dropdowns to choose the word’s age, frequency and complexity bands."],
    ["Has schwa", "Choose Yes or No for the selected British pronunciation."],
  ]);
  if (input.skill === MENT_SKILL) guide.addRow(["Noun-forming -ment", MENT_REVIEW_HELP]);
  if (input.skill === MENT_SKILL) guide.addRow(["How the parts contribute to the meaning (optional)", "Leave blank to use the approved Dictionary component meanings and whole-word definition. Optionally add a short explanation connecting them for this lesson (maximum 600 characters). This does not replace or reapprove Dictionary facts. Publish applies the explanation to new lessons; existing lesson snapshots stay unchanged. Older workbooks without this column preserve a saved explanation."]);
  guide.getRow(1).font = { bold: true, color: { argb: "FFA7135A" } };
  if(input.greekRootChoices && input.wordContext){
    const context=workbook.addWorksheet("Word context");
    context.columns=[23,28,34,52,44,65,55,80,46].map(width=>({width}));
    context.addRow(["Word","Meaning ID","Fact source","Whole-word meaning","Exact word sum","Part meanings","Root-family memberships (separate)","Owner direction","Lesson assignment (separate)"]);
    context.getRow(1).font={bold:true,color:{argb:"FFFFFFFF"}};
    context.getRow(1).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF0F172A"}};
    for(const item of input.wordContext){const row=context.addRow([item.word,item.sense,item.source,item.meaning,item.sum,item.parts,item.families,item.direction,item.assignment??"Check the saved assignment in Preview."]);row.alignment={wrapText:true,vertical:"middle"};row.height=Math.max(60,Math.min(240,Math.ceil(Math.max(item.parts.length/65,item.direction.length/80))*15+16));if(item.source.startsWith("Blue"))row.font={color:{argb:"FF2563EB"}};}
    context.views=[{state:"frozen",xSplit:1,ySplit:1}];
    context.autoFilter=`A1:I${context.rowCount}`;
    const sources=workbook.getWorksheet("Root choices")!;
    sources.getCell("J3").value="Candidate source references";
    sources.getColumn(10).width=80;
    for(const [i,item] of greekRootDecisionCatalog.rows.entries())sources.getCell(i+4,10).value=item.sourceRefs.join("; ");
    guide.eachRow(row=>{row.alignment={wrapText:true,vertical:"middle"};row.height=Math.max(28,Math.ceil(String(row.getCell(2).value??"").length/100)*15+10);});
    workbook.eachSheet(worksheet=>worksheet.eachRow(row=>row.eachCell(cell=>{if(cell.value==="")cell.value=null;})));
  }
  const support = workbook.addWorksheet(SUPPORTING_SHEET, { views: [{ state: "frozen", xSplit: 1, ySplit: headerRow }] });
  support.columns = sheet.columns.map(column => ({ key: column.key, width: column.width, hidden: column.hidden }));
  support.getCell("A1").value = "Supporting Dictionary entries — all rows save facts only; no lesson assignment";
  support.getCell("A1").font = sheet.getCell("A1").font;
  support.getCell("A2").value = input.skill;
  support.getRow(2).hidden = true;
  support.getRow(headerRow).values = keys.map(key => workbookLabel(input.skill, key));
  support.getRow(headerRow).height = sheet.getRow(headerRow).height;
  support.getRow(headerRow).eachCell((cell, column) => { cell.style = sheet.getCell(headerRow, column).style; });
  support.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: keys.length } };
  if(isPluralAuthoringWorkbookSkill(input.skill) || input.skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(input.skill) || isIrregularPastSkill(input.skill)){const col=keys.length+1;support.getCell(headerRow,col).value="Supporting fact action";support.getColumn(col).width=30;support.getCell(headerRow,col).style=sheet.getCell(headerRow,1).style;
    for(let row=headerRow+1;row<=headerRow+100;row++)support.getCell(row,col).dataValidation={type:"list",allowBlank:true,formulae:['"Reuse approved facts,Save reviewed revisions"'],showErrorMessage:true};}
  if(input.supportingWordKeys?.size){
    const moved:number[]=[];let next=headerRow+1;
    for(let row=headerRow+1;row<=headerRow+rows.length;row++){
      const source=sheet.getRow(row),key=source.getCell('canonical_word_id').text||source.getCell('display_word').text.toLowerCase();
      if(!input.supportingWordKeys.has(key))continue;
      const target=support.getRow(next++);target.height=source.height;
      for(let col=1;col<=keys.length;col++){target.getCell(col).value=source.getCell(col).value;target.getCell(col).style={...source.getCell(col).style};target.getCell(col).dataValidation=source.getCell(col).dataValidation;}
      if(isPluralAuthoringWorkbookSkill(input.skill))target.getCell(keys.indexOf("use_in_lesson")+1).value="No";
      if(isPluralAuthoringWorkbookSkill(input.skill)||input.skill in ING_RULE_FOR_SKILL||isEdWorkbookSkill(input.skill)||isIrregularPastSkill(input.skill))target.getCell(keys.length+1).value=input.reviewedSupportingKeys?.has(key)?'Save reviewed revisions':'Reuse approved facts';
      moved.push(row);
    }
    for(const row of moved.reverse())sheet.spliceRows(row,1);
  }
  if(isPluralAuthoringWorkbookSkill(input.skill)){
    guide.addRow(["Regular plurals", "Choose the selected plural noun meaning and complete singular base. Meaning Match uses the approved whole-word meaning; Meaning Change requires a transparent approved relationship. Preserve deeper canonical parts separately from the complete singular base. Workbook preparation does not enable upload, publication or a native lesson route."]);
    guide.eachRow(row=>{row.alignment={wrapText:true,vertical:"middle"};if(row.number>1)row.height=Math.max(32,Math.ceil(row.getCell(2).text.length/100)*16+12);});
  }
  if(isIrregularPastSkill(input.skill))guide.addRow(["Irregular past", "Complete verb base and selected base meaning define the shared grammatical relationship. Memory group, subject context and Build presentation configure the lesson. Correct answers are generated from these reviewed facts. Reuse this approved meaning preserves an unselected existing meaning exactly as saved; edits to that row are ignored. Use Save reviewed facts to approve changes. Word parts never invent an -ed suffix for a whole irregular form."]);
  const supportGuide = guide.addRow(["Supporting bases", "Include only missing supporting Dictionary entries or meanings here. Approved complete-base meanings and parts are reused automatically. Approved facts are reused by default. For -ing, -ed and regular plural workbooks, explicitly choose Save reviewed revisions under Supporting fact action to save reviewed changes to existing supporting entries in the same upload. Every nonblank row is saved before the lesson words. Use in lesson is ignored: supporting entries are not assigned to this lesson. Remove rows you do not want to import. Resolve any remaining family choices in Bulk review."]);
  supportGuide.alignment = { wrapText: true, vertical: "middle" };
  supportGuide.height = 112;
  if(isIrregularPastSkill(input.skill)){
    const variants=workbook.addWorksheet('Pronunciation variants');variants.columns=[{width:24},{width:45},{width:24},{width:18},{width:24}];variants.addRow(['Word','Pronunciation ID','British IPA','Spoken syllables','Stress']);
    for(const bundle of input.bundles)for(const p of bundle.senseSet.pronunciations.filter(p=>!bundle.senseSet.senses.some(s=>s.pronunciationId===p.id)))variants.addRow([bundle.displayWord,p.id,p.ipa,p.spokenSyllableCount,p.stressPattern]);
    variants.getRow(1).font={bold:true};variants.views=[{state:'frozen',ySplit:1}];
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function buildLessonPoolWorkbook(title: string, words: readonly Pick<IngDictionaryWordV1, "word" | "canonicalWordId" | "base" | "meaning" | "dictationSentence" | "pronunciationIpa" | "senseId">[]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Active lesson pool", { views: [{ state: "frozen", xSplit: 1, ySplit: 2 }] });
  sheet.getCell("A1").value = title;
  sheet.getCell("A1").font = { bold: true, size: 15 };
  const headers = ["Word", "Status", "Meaning taught", "Base", "Pronunciation (IPA)", "Dictation sentence", "Word ID", "Meaning ID"];
  sheet.getRow(2).values = headers;
  sheet.getRow(2).font = { bold: true };
  [22, 12, 45, 18, 22, 52, 40, 32].forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
  for (const word of [...words].sort((a, b) => a.word.localeCompare(b.word, "en-GB") || a.canonicalWordId.localeCompare(b.canonicalWordId))) {
    const row = sheet.addRow([word.word, "Active", word.meaning, word.base, word.pronunciationIpa ?? "",
      word.dictationSentence, word.canonicalWordId, word.senseId ?? ""]);
    row.alignment = { vertical: "middle", wrapText: true };
  }
  sheet.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: headers.length } };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

async function readWorkbookSource(file:ArrayBuffer,skill:string){
  let expanded = 0;
  unzipSync(new Uint8Array(file), { filter: entry => {
    expanded += entry.originalSize;
    if (expanded > 16_000_000) throw new Error("The workbook is too large when opened.");
    return false;
  } });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file);
  const sheet = workbook.getWorksheet(sheetName);
  const prefixWorkbook = isPrefixWorkbookSkill(skill) ? prefixWorkbooks[skill] : null;
  const legacyPrefixForm = skill === NEGATIVE_PREFIX_SKILL && sheet?.getCell(headerRow, 5).value === "Prefix form";
  const hasPrefixChoice = prefixWorkbook && (sheet?.getCell(headerRow, 5).value === workbookLabel(skill, prefixMeaningKey) || legacyPrefixForm);
  const originalLayoutKeys = skill === UN_PREFIX_SKILL && !hasPrefixChoice ? workbookKeys(skill).filter(key => key !== prefixMeaningKey) : workbookKeys(skill);
  const currentLayoutKeys = [...originalLayoutKeys];
  if ((sheet?.getRow(headerRow).values as unknown[])?.includes(label('saved_plural_relationship')))
    currentLayoutKeys.splice(isPluralAuthoringWorkbookSkill(skill) ? currentLayoutKeys.indexOf('plural_teaching_base') : currentLayoutKeys.length, 0, 'saved_plural_relationship');
  // Preserve uploads of Greek files downloaded before the readable summary.
  const allKeys = isGreekRootReviewSkill(skill) && sheet?.getCell(headerRow,5).value!==label(partSummaryKey)
    ? currentLayoutKeys.filter(key=>key!==partSummaryKey) : currentLayoutKeys;
  // Accept existing Latin files exported before status/action columns were added.
  const legacyLatin = isRootReviewSkill(skill) && sheet?.getCell(headerRow, allKeys.indexOf("lesson_review_status") + 1).value !== label("lesson_review_status");
  const withGuidance = legacyLatin ? allKeys.filter(key => !latinGuidanceKeys.includes(key)) : allKeys;
  const prefixKeys = isPrefixWorkbookSkill(skill) ? withGuidance.filter(key =>
    !(key === "written_syllable_breakdown" || (suffixFields as readonly string[]).includes(key))
      || (sheet?.getRow(headerRow).values as unknown[])?.includes(workbookLabel(skill,key))
      || key === "written_syllable_breakdown" && (sheet?.getRow(headerRow).values as unknown[])?.includes("Dictionary written syllable divisions")) : withGuidance;
  const compatibleKeys = !isSchwaWorkbookSkill(skill) && !(sheet?.getRow(headerRow).values as unknown[])?.some(value =>
    value === label("written_syllable_breakdown") || value === "Dictionary written syllable divisions")
    ? prefixKeys.filter(key => key !== "written_syllable_breakdown") : prefixKeys;
  // Existing -ment workbooks remain uploadable; absence preserves a saved explanation.
  const currentKeys = compatibleKeys.filter(key => ![...COMPARATIVE_FIELDS, ...(isComparativeReviewSkill(skill) || skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(skill) || isIrregularPastSkill(skill) ? suffixFields : []), "parts_meaning_explanation", "meaning_activity", "meaning_activity_revision", ...diaReviewKeys, ...(isPluralAuthoringWorkbookSkill(skill)?["plural_fact_action","plural_singular_sort"]:[])].includes(key)
    || (sheet?.getRow(headerRow).values as unknown[])?.includes(workbookLabel(skill, key)));
  const legacySchwa = isSchwaWorkbookSkill(skill) && sheet?.getCell(headerRow, currentKeys.length).value !== workbookLabel(skill, "activity_cut_source");
  const baseKeys = legacySchwa ? currentKeys.filter(key => !(SCHWA_SYLLABLE_FIELDS as readonly string[]).includes(key)) : currentKeys;
  const hasComponentFamilies = hasPluralComponentFamilyColumns(skill) && sheet?.getRow(headerRow).values &&
    (sheet.getRow(headerRow).values as unknown[]).includes(label(COMPONENT_FAMILY_CSV_COLUMNS[0]));
  const keys = [...baseKeys, ...(hasComponentFamilies ? COMPONENT_FAMILY_CSV_COLUMNS : [])];
  const matchesHeader = (key: string, value: unknown) => value === workbookLabel(skill, key)
    || skill === DIA_PREFIX_SKILL && ({ prefix_origin_explanation: "Origin", prefix_parts_summary: "Proposed support meaning",
      prefix_review_note: "Needed by / review decision" } as Record<string, string>)[key] === value
    || key === "written_syllable_breakdown" && value === "Dictionary written syllable divisions"
    || key === "activity_syllables" && value === "Activity syllables";
  const sourceSkill = sheet?.getCell("A2").value;
  // The three retired Base Word keys share this layout and one current lesson.
  // Keep the uploaded file's identity; only new assignment requests are mapped.
  const compatibleBaseWordKey = typeof sourceSkill === "string" && isHistoricalBaseWordSkill(sourceSkill)
    && isHistoricalBaseWordSkill(skill);
  if (!sheet || (sourceSkill !== skill && !compatibleBaseWordKey) || keys.some((key, i) => !matchesHeader(key, sheet.getCell(headerRow, i + 1).value) && !(legacyPrefixForm && key === prefixMeaningKey && sheet.getCell(headerRow, i + 1).value === "Prefix form")))
    throw new Error("Use the review workbook for this micro-skill and keep its column headings.");
  const support = workbook.getWorksheet(SUPPORTING_SHEET);
  const groups = new Map<string, Record<string, string>[]>();
  // Supporting entries save canonical facts only. Their Use in lesson value
  // never creates a lesson assignment. Save them before dependent lesson rows.
  for (const source of [support, sheet]) {
    if (!source) continue;
    const dictionaryOnly = source === support;
    if (source.rowCount > 2000 + headerRow) throw new Error("Upload at most 2,000 meaning rows per sheet.");
    if (dictionaryOnly && !Array.from({ length: Math.max(0, source.rowCount - headerRow) }, (_, i) =>
      source.getRow(i + headerRow + 1)).some(row => row.hasValues)) continue;
    const sourceLayouts = [keys, workbookKeys(skill)].map(layout => skill === DIA_PREFIX_SKILL ? layout.filter(key => !diaReviewKeys.includes(key) || (source.getRow(headerRow).values as unknown[]).some(value => matchesHeader(key, value))) : layout);
    const sourceKeys = dictionaryOnly ? sourceLayouts.find(layout => layout.every((key, i) =>
      matchesHeader(key, source.getCell(headerRow, i + 1).value))) : keys;
    if (!sourceKeys || dictionaryOnly && source.getCell("A2").value !== null && source.getCell("A2").value !== skill &&
      !(compatibleBaseWordKey && source.getCell("A2").value === sourceSkill))
      throw new Error("Keep the Supporting bases column headings and micro-skill identity.");
    for (let index = headerRow + 1; index <= source.rowCount; index++) {
      const row = source.getRow(index);
      if (!row.hasValues) continue;
      const address = index + (dictionaryOnly ? SUPPORTING_ROW_OFFSET : 0);
      const entry = Object.fromEntries(sourceKeys.map((key, column) => {
        if (key === partSummaryKey || key === 'saved_plural_relationship' || isRootReviewWorkbook(skill) && latinGuidanceKeys.includes(key)) return [key, ""];
        const value = row.getCell(column + 1).value;
        if (value !== null && typeof value !== "string" && typeof value !== "number")
          throw new Error(`${workbookRowLabel(address)} must contain plain text or numbers.`);
        return [key, String(value ?? "").trim()];
      }));
      if (!["", "Review", "Yes", "No"].includes(entry.use_in_lesson))
        throw new Error(`${workbookRowLabel(address)}: choose Review, Yes or No under Use in lesson.`);
      if (!dictionaryOnly && skill === OUS_SKILL && entry.use_in_lesson === "Yes") {
        try { parseOusMeaningActivity(entry.meaning_activity); }
        catch (error) { throw new Error(`${workbookRowLabel(address)}: ${error instanceof Error ? error.message : "Choose a meaning activity."}`); }
      }
      entry.workbook_row = String(address);
      entry.dictionary_only = dictionaryOnly ? "Yes" : "No";
      if(dictionaryOnly && (isPluralAuthoringWorkbookSkill(skill) || skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(skill) || isIrregularPastSkill(skill))){const at=(source.getRow(headerRow).values as unknown[]).indexOf("Supporting fact action"),action=at>0?row.getCell(at).text.trim():"";
        if(action && !["Reuse approved facts","Save reviewed revisions"].includes(action))throw Error(`${workbookRowLabel(address)}: choose a Supporting fact action.`);
        entry.supporting_reviewed_revision=action==="Save reviewed revisions"?"Yes":"No";}
      if (entry.display_word && !entry.canonical_word_id && !entry.source_sense_reviewed_at) {
        entry.sense_id ||= `meaning-${address}`;
        if (entry.part_of_speech !== "root") entry.pronunciation_id ||= `pronunciation-${address}`;
      }
      if (!entry.display_word) throw new Error(`${workbookRowLabel(address)} needs a word.`);
      const groupKey = entry.display_word.toLocaleLowerCase("en-GB");
      const group = groups.get(groupKey) ?? [];
      if (group.length && group[0].dictionary_only !== entry.dictionary_only)
        throw new Error(`${entry.display_word} appears on both word sheets. Keep all its meanings together on Words to review.`);
      group.push(entry);
      groups.set(groupKey, group);
    }
  }
  if(isGreekRootReviewSkill(skill))applyGreekRootChoices(workbook,new Map([...groups].filter(([,group])=>group[0].dictionary_only!=="Yes")));
  const pronunciationVariants=new Map<string,DictionaryPronunciation[]>();
  const variants=isIrregularPastSkill(skill)?workbook.getWorksheet('Pronunciation variants'):undefined;
  if(variants){
    if(variants.rowCount>101)throw Error('Upload at most 100 additional pronunciations.');
    variants.eachRow((row,index)=>{if(index===1)return;const word=row.getCell(1).text.trim().toLowerCase();if(!word)return;
      const p={id:row.getCell(2).text.trim(),ipa:row.getCell(3).text.trim(),spokenSyllableCount:Number(row.getCell(4).text),stressPattern:row.getCell(5).text.trim()};
      const errors=senseSetErrors({pronunciations:[p],senses:[{id:'variant-check',definition:'Reviewed alternative pronunciation',partOfSpeech:'verb',pronunciationId:p.id}]});
      if(errors.length||!groups.has(word))throw Error('Review the British pronunciation variant for '+word+': '+errors.join(' '));
      const saved=pronunciationVariants.get(word)??[];if(saved.some(v=>v.id===p.id))throw Error('Pronunciation variant IDs must be unique.');pronunciationVariants.set(word,[...saved,p]);
    });
  }
  return {groups,pronunciationVariants,hasPrefixChoice:Boolean(hasPrefixChoice),legacyPrefixForm,legacySchwa};
}

export async function readReviewWorkbook(file: ArrayBuffer, skill: string, options?: {
  targetRow?: number;
  /** Authenticated actor/environment namespace; caches only immutable file rows. */
  sourceCacheKey?: string;
  batch?: { offset: number; size: number };
  decisions: WorkbookFamilyDecision[];
  resolve: (base: string, decision: WorkbookFamilyDecision, context?: import("./workbook-family-resolution").WorkbookFamilyContext) => Promise<WorkbookFamily | null>;
  reuseSavedPluralRelationship?: (wordId: string, senseId: string, choice: PluralWorkbookChoice) => Promise<boolean>;
}) {
  const {groups,pronunciationVariants,hasPrefixChoice,legacyPrefixForm,legacySchwa} = options?.sourceCacheKey
    ? await workbookSourceCache.read(options.sourceCacheKey,file,skill,()=>readWorkbookSource(file,skill))
    : await readWorkbookSource(file,skill);
  const prefixWorkbook = isPrefixWorkbookSkill(skill) ? prefixWorkbooks[skill] : null;
  const dictionaryDivisions = new Map<number, string>();
  const compoundFacts = new Map<number, CompoundWorkbookFacts>();
  const comparativeFacts = new Map<number, ComparativeWorkbookFacts>();
  const pluralFacts = new Map<number, PluralWorkbookChoice>();
  const preservedMeanings = new Map<string,{wordId:string;sourceRevision:string;senseIds:string[]}>();
  const pendingFamilies: WorkbookFamilyTask[] = [];
  const records: Record<string, string>[] = [];
  const decisions = new Map(options?.decisions.map(decision => [decision.row, decision]));
  const selectedForSave = (row: Record<string, string>) => row.dictionary_only === "Yes" || row.use_in_lesson === "Yes";
  const allSelected = [...groups.values()].filter(group => group.some(row => selectedForSave(row)
    && (!options?.targetRow || Number(row.workbook_row) === options.targetRow)));
  // Supporting bases remain Dictionary-only. Their explicitly reviewed shared
  // family connection can be resolved in the same upload as the plural target.
  const pluralTeachingFamilies=new Set(isPluralAuthoringWorkbookSkill(skill)?[...groups.values()].flatMap(group=>group.filter(row=>row.dictionary_only!=='Yes'&&row.use_in_lesson==='Yes').map(row=>row.family_key.split(' | ').at(-1)??'')).filter(Boolean):[]);
  if (!groups.size) throw new Error("No word rows were found below the workbook headings. Keep the Words to review sheet and its rows.");
  if (!allSelected.length) {
    if (options?.targetRow) throw new Error(`Workbook row ${options.targetRow} is not marked Yes. Choose a meaning marked Yes to resolve its family.`);
    throw new Error("Choose Yes under Use in lesson for at least one meaning. No Yes selections were found in the uploaded file.");
  }
  const selected = options?.batch ? allSelected.slice(options.batch.offset, options.batch.offset + options.batch.size) : allSelected;
  for (const originalGroup of selected) {
    const preserved=originalGroup.filter(row=>(isIrregularPastSkill(skill)&&row.past_fact_action==="Reuse this approved meaning")||(isPluralAuthoringWorkbookSkill(skill)&&row.plural_fact_action==="Reuse this approved meaning"));
    if(preserved.some(row=>row.use_in_lesson==="Yes"||!row.canonical_word_id||!row.sense_id))throw Error("Only an existing, unselected meaning can be reused unchanged. Save complete reviewed facts for teaching meanings.");
    if(preserved.length)preservedMeanings.set(originalGroup[0].display_word.toLowerCase(),{wordId:preserved[0].canonical_word_id,sourceRevision:preserved[0].source_sense_reviewed_at,senseIds:preserved.map(row=>row.sense_id)});
    const group=originalGroup.filter(row=>!preserved.includes(row));
    if(!group.length)throw Error("Keep at least one reviewed meaning to save for this spelling.");
    const dictionaryOnly = group[0].dictionary_only === "Yes";
    if (!dictionaryOnly && (isSchwaWorkbookSkill(skill)||isRootReviewWorkbook(skill)||isIrregularPastSkill(skill)||isPluralAuthoringWorkbookSkill(skill)) && group.filter(row => row.use_in_lesson === "Yes").length > 1)
      throw new Error(`Choose one teaching meaning under Use in lesson for ${group[0].display_word}. Other meanings stay in the Dictionary.`);
    if (!dictionaryOnly && isCompoundWorkbookSkill(skill)) for (const row of group) compoundFacts.set(Number(row.workbook_row), { componentToWholeRelationship: row.component_to_whole_relationship ?? "" });
    if(dictionaryOnly || !isSchwaWorkbookSkill(skill)) for(const row of group) if(row.written_syllable_breakdown?.trim()) {
      const divisions=normaliseWrittenSyllableBreakdown(row.written_syllable_breakdown,row.display_word);
      const parsed=parseSyllableBreakdown(row.display_word,divisions);
      if(!parsed)throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: spoken syllable divisions must reproduce the spelling.`);
      if(selectedForSave(row)&&row.part_of_speech!=="root"&&parsed.length!==Number(row.spoken_syllable_count))throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: spoken syllable divisions must match the spoken syllable count.`);
      dictionaryDivisions.set(Number(row.workbook_row),divisions);
    }
    if((dictionaryOnly || !isSchwaWorkbookSkill(skill))&&new Set(group.map(row=>dictionaryDivisions.get(Number(row.workbook_row))).filter(Boolean)).size>1)throw new Error(`Use the same spoken syllable divisions for every meaning of ${group[0].display_word}.`);
    if (!dictionaryOnly && isComparativeReviewSkill(skill)) for (const row of group) comparativeFacts.set(Number(row.workbook_row), comparativeWorkbookFacts(row));
    if (!dictionaryOnly && isPluralAuthoringWorkbookSkill(skill)) for (const row of group.filter(row=>row.use_in_lesson === "Yes")) pluralFacts.set(Number(row.workbook_row),pluralWorkbookChoice(row,skill));
    const tasks: WorkbookFamilyTask[] = [];
    if (hasPrefixChoice && prefixWorkbook && !dictionaryOnly) {
      const lessonRows = group.filter(row => row.use_in_lesson === "Yes");
      if (lessonRows.length > 1)
        throw new Error(`Choose one teaching meaning under Use in lesson for ${group[0].display_word}.`);
      const [row] = lessonRows;
      const choices = prefixWorkbook.choices;
      const forms = prefixWorkbookForms(skill as keyof typeof prefixWorkbooks);
      const parts = workbookPrefixParts(row, forms);
      if (parts.length !== 1 && !(skill === DIA_PREFIX_SKILL && parts.length === 0))
        throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: add one ${[...new Set(choices.map(choice => choice.prefix + "-"))].join(" or ")} prefix part for the teaching meaning.`);
      // Save existing whole-word facts without inventing a prefix split.
      const prefix = parts.length ? row[`part_${parts[0]}_underlying_form`].toLowerCase() : "dia";
      const entered = row[prefixMeaningKey].toLowerCase();
      const available = skill === NEGATIVE_PREFIX_SKILL ? choices : choices.filter(choice => choice.prefix === prefix);
      const reviewedGloss = row[`part_${parts[0]}_meaning`];
      if (legacyPrefixForm && entered && entered !== `${prefix}-`)
        throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: the old Prefix form must match ${prefix}-.`);
      const choice = skill === NEGATIVE_PREFIX_SKILL
        ? inPrefixMeaning(legacyPrefixForm || !entered ? reviewedGloss : entered)
        : !entered && available.length === 1 ? available[0] : available.find(choice => choice.label.toLowerCase() === entered);
      if (!choice) throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: choose ${available.map(option => option.label).join(" or ")} under ${prefixWorkbookFieldLabel(skill)}.`);
      if (skill === NEGATIVE_PREFIX_SKILL && choice.id === "not") {
        const following = row.display_word.slice(prefix.length);
        const expected = negativePrefixForBase(following);
        if (prefix !== expected) throw new Error(`${workbookRowLabel(Number(row.workbook_row))}: use ${expected}- before ${following[0]?.toLowerCase()}.`);
      }
      if (parts.length) row[`part_${parts[0]}_meaning`] = choice.gloss;
      row[prefixMeaningKey] = choice.id;
    }
    for (const row of group) {
      const rowNumber = Number(row.workbook_row);
      if (hasPluralComponentFamilyColumns(skill) && partIndexes.some(index => row[`part_${index}_family_key`])) {
        for (const index of partIndexes) {
          const field = `part_${index}_family_key`, key = (row[field] ?? "").split(" | ").at(-1) ?? "";
          if (!key) continue;
          const base = row[`part_${index}_underlying_form`]?.toLowerCase() ?? "";
          const kind = row[`part_${index}_kind`];
          if (!["base", "root"].includes(kind) || !row[`part_${index}_family_relationship`])
            throw new Error(`${workbookRowLabel(rowNumber)}: choose a base/root component and its family relationship.`);
          const family = options && key !== "Needs family review" ? await options.resolve(base, { row: rowNumber, familyKey: key }, { wordId: row.canonical_word_id, senseId: row.sense_id, componentPartId: row[`part_${index}_id`], definition: row.definition }) : null;
          if (key === "Needs family review" || options && (!family || family.base !== base || (kind === "root") !== (family.kind === "bound_root"))) {
            tasks.push({ row: rowNumber, word: row.display_word, meaning: row.definition, base, sentence: row.dictation_sentence,
              senseId: row.sense_id, componentPartId: row[`part_${index}_id`], baseKind: kind === "root" ? "bound_root" : "free_base", baseMeaning: row[`part_${index}_meaning`], reviewFamilyKey: key });
            row[field] = ""; row[`part_${index}_family_relationship`] = "";
          } else row[field] = family?.key ?? key;
        }
        // Component choices carry all memberships; the old projection must not
        // introduce a second, conflicting authority or discard another root.
        const linked = partIndexes.filter(index => row[`part_${index}_family_key`]);
        const single = linked.length === 1 ? linked[0] : null;
        row.family_key = single ? row[`part_${single}_family_key`] : "";
        row.component_part_id = single ? row[`part_${single}_id`] : "";
        row.relationship_kind = single ? row[`part_${single}_family_relationship`] : "";
        continue;
      }
      row.family_key = row.family_key.split(" | ").at(-1) ?? "";
      if (row.family_key === "Needs family review") row.family_key = "";
      const pluralSupportingFamily=dictionaryOnly&&isPluralAuthoringWorkbookSkill(skill)&&pluralTeachingFamilies.has(row.family_key);
      if(isPluralAuthoringWorkbookSkill(skill)&&(dictionaryOnly&&!pluralSupportingFamily||!dictionaryOnly&&row.use_in_lesson!=='Yes')){
        if(options&&row.family_key){
          const retained=await options.resolve('',{row:rowNumber,familyKey:row.family_key},{wordId:row.canonical_word_id,senseId:row.sense_id,componentPartId:row.component_part_id||undefined,definition:row.definition});
          if(retained)row.family_key=retained.key;
          else {row.family_key='';row.component_part_id='';row.relationship_kind='';}
        }
        continue;
      }
      if (options && row.family_key && !isIrregularPastSkill(skill) &&
        (((dictionaryOnly || row.use_in_lesson !== "Yes") && !pluralSupportingFamily) || isHomophoneReviewSkill(skill) || isSchwaWorkbookSkill(skill) && row.family_exploration !== "Use approved family")) {
        const sourceKey = row.family_key;
        const component = partIndexes.find(i => (row[`part_${i}_id`] || `part_${i}`) === row.component_part_id)
          ?? partIndexes.find(i => ["base", "root"].includes(row[`part_${i}_kind`]));
        const resolved = await options.resolve(component ? row[`part_${component}_underlying_form`].toLowerCase() : "",
          {row:rowNumber,familyKey:sourceKey}, {wordId:row.canonical_word_id,senseId:row.sense_id,componentPartId:row.component_part_id||undefined,definition:row.definition});
        if (resolved) row.family_key = resolved.key;
        else {
          tasks.push({row:rowNumber,word:row.display_word,meaning:row.definition,base:component?row[`part_${component}_underlying_form`]:"",sentence:row.dictation_sentence,
            senseId:row.sense_id,componentPartId:row.component_part_id,reviewFamilyKey:sourceKey});
          row.family_key="";row.component_part_id="";row.relationship_kind="";
        }
      }
      if (((dictionaryOnly || row.use_in_lesson !== "Yes")&&!pluralSupportingFamily) || isIrregularPastSkill(skill)) continue;
      if (isHomophoneReviewSkill(skill) || isSchwaWorkbookSkill(skill) && row.family_exploration !== "Use approved family") {
        if (!row.family_key) { row.component_part_id = ""; row.relationship_kind = ""; }
        continue;
      }
      const bases = Array.from({ length: FLAT_IMPORT_PART_LIMIT }, (_, index) => index + 1)
        .filter(index => ["base", "root"].includes(row[`part_${index}_kind`]));
      const suffixOnly = skill === DIA_PREFIX_SKILL && diaSuffixOnlyRemainder(partIndexes
        .filter(index => row[`part_${index}_underlying_form`])
        .map(index => ({ kind: row[`part_${index}_kind`], sourceText: row[`part_${index}_underlying_form`],
          surfaceText: row[`part_${index}_visible_letters`], gloss: row[`part_${index}_meaning`] })));
      if (suffixOnly && !bases.length && !row.family_key && !row.component_part_id) continue;
      if (bases.length > 1 && !row.component_part_id && !row.family_key) {
        for (const part of bases) tasks.push({ row: rowNumber, word: row.display_word, meaning: row.definition,
          base: row[`part_${part}_underlying_form`].toLocaleLowerCase("en-GB"), sentence: row.dictation_sentence,
          senseId: row.sense_id, componentPartId: row[`part_${part}_id`] || `part_${part}`,
          baseKind: row[`part_${part}_kind`] === "root" ? "bound_root" : "free_base", baseMeaning: row[`part_${part}_meaning`] });
        continue;
      }
      const part = bases.length === 1 || isCompoundWorkbookSkill(skill) && !row.component_part_id ? bases[0] : bases.find(index =>
        (row[`part_${index}_id`] || `part_${index}`) === row.component_part_id);
      const base = part ? row[`part_${part}_underlying_form`].toLocaleLowerCase("en-GB") : "";
      const decision = decisions.get(rowNumber) ?? (row.family_key ? { row: rowNumber, familyKey: row.family_key } : null);
      const plural = pluralFacts.get(rowNumber);
      if (!decision && skill === IRREGULAR_PLURAL_SKILL && row.canonical_word_id && plural
        && await options?.reuseSavedPluralRelationship?.(row.canonical_word_id, row.sense_id, plural)) continue;
      if (!decision || !base || !part) {
        tasks.push({ row: rowNumber, word: row.display_word, meaning: row.definition, base, sentence: row.dictation_sentence,
          senseId: row.sense_id, componentPartId: part ? row[`part_${part}_id`] || `part_${part}` : "",
          baseKind: part && row[`part_${part}_kind`] === "root" ? "bound_root" : "free_base",
          baseMeaning: part ? row[`part_${part}_meaning`] : "" });
        continue;
      }
      const family = options ? await options.resolve(base, decision, { wordId: row.canonical_word_id, senseId: row.sense_id, componentPartId: row[`part_${part}_id`] || `part_${part}`, definition: row.definition, explicitDecision: decisions.has(rowNumber) }) : null;
      if (options && (!family || family.base !== base || (row[`part_${part}_kind`] === "root") !== (family.kind === "bound_root"))) {
        // Historical/exported keys can cease to match the current approved family.
        // Save reviewed facts as a partial review, without approving the bad link.
        // A new, explicit family decision still needs to be correct before saving.
        if (decisions.has(rowNumber)) throw new Error(`Row ${rowNumber}: choose an approved family with the base “${base}”.`);
        tasks.push({ row: rowNumber, word: row.display_word, meaning: row.definition, base, sentence: row.dictation_sentence,
          senseId: row.sense_id, componentPartId: row[`part_${part}_id`] || `part_${part}`,
          baseKind: row[`part_${part}_kind`] === "root" ? "bound_root" : "free_base", baseMeaning: row[`part_${part}_meaning`] });
        row.family_key = "";
        continue;
      }
      if (family) {
        row.family_key = family.key;
        row[`part_${part}_meaning`] ||= family.meaning;
      }
      row.component_part_id = row[`part_${part}_id`] || `part_${part}`;
      if(!row.relationship_kind&&isRootReviewWorkbook(skill))row.relationship_kind="derived";
      if (!row.relationship_kind && (ING_RULE_FOR_SKILL[skill as IngMicroSkill] || isEdWorkbookSkill(skill))) row.relationship_kind = "regular_inflection";
      if (!row.relationship_kind && isComparativeReviewSkill(skill))
        row.relationship_kind = skill === IRREGULAR_COMPARISON_SKILL ? (row.part_2_kind ? "derived" : "free_base") : base !== row.comparison_base?.toLocaleLowerCase("en-GB")
          ? "derived" : row.part_2_kind ? "regular_inflection" : "free_base";
      if (!row.relationship_kind && isSchwaWorkbookSkill(skill)) row.relationship_kind = row.part_2_kind ? "derived" : "free_base";
      if (!row.relationship_kind && isCompoundWorkbookSkill(skill)) row.relationship_kind = "derived";
      if (!row.relationship_kind && isSuffixReviewSkill(skill)) row.relationship_kind = "derived";
      if (!row.relationship_kind && isPrefixWorkbookSkill(skill)) row.relationship_kind = "derived";
      if (!row.relationship_kind)
        throw new Error(`Row ${rowNumber}: choose the relationship to the teaching family.`);
    }
    if (tasks.length) {
      pendingFamilies.push(...tasks);
    }
    records.push(...group);
  }
  const outputColumns = [...MULTI_SENSE_CSV_COLUMNS, ...(hasPluralComponentFamilyColumns(skill) ? COMPONENT_FAMILY_CSV_COLUMNS : [])];
  const csv = [outputColumns, ...records.map(row => {
    if (!row.family_key) {
      row.component_part_id = "";
      row.relationship_kind = "";
    }
    return outputColumns.map(key => key === "requested_micro_skills"
      ? row.dictionary_only !== "Yes" && row.use_in_lesson === "Yes" ? workbookRequestedSkill(skill,row) : "" : row[key] ?? "");
  })].map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const requestedRows = records.filter(row => isPluralAuthoringWorkbookSkill(skill) || skill in ING_RULE_FOR_SKILL || isEdWorkbookSkill(skill) || isIrregularPastSkill(skill) ? row.dictionary_only === "Yes" || row.use_in_lesson === "Yes" : row.dictionary_only !== "Yes" && row.use_in_lesson === "Yes");
  const prefixMeanings = new Map<number, string>();
  if (hasPrefixChoice) for (const row of requestedRows)
    prefixMeanings.set(Number(row.workbook_row), row[prefixMeaningKey]);
  return {pluralFacts,pronunciationVariants:pronunciationVariants??new Map<string,DictionaryPronunciation[]>(),preservedMeanings,pastFacts:new Map(records.filter(()=>isIrregularPastSkill(skill)).map(row=>[Number(row.workbook_row),Object.fromEntries(IRREGULAR_PAST_FIELDS.map(key=>[key,row[key]??""])) as IrregularPastChoice])),edFacts:new Map(requestedRows.filter(row=>isEdWorkbookSkill(skill)&&row.dictionary_only!=="Yes").map(row=>[Number(row.workbook_row),Object.fromEntries(ED_WORKBOOK_FIELDS.map(key=>[key,row[key]??""])) as EdWorkbookChoice])), supportingRevisionRows: new Set(requestedRows.filter(row=>row.supporting_reviewed_revision==="Yes").map(row=>Number(row.workbook_row))), dictionaryDivisions, comparativeFacts, prefixOrigins: new Map(requestedRows.filter(row => row.prefix_origin_explanation !== undefined)
    .map(row => [Number(row.workbook_row), prefixOriginExplanation(row.prefix_parts_meaning_explanation?.trim() || row.prefix_origin_explanation)])),
    reviewSummary: { meaningRows: [...groups.values()].reduce((count, rows) => count + rows.length, 0),
    selectedMeanings: allSelected.flat().filter(row => row.dictionary_only !== "Yes" && row.use_in_lesson === "Yes").length, selectedWords: allSelected.length,
    supportingWords: allSelected.filter(group => group[0].dictionary_only === "Yes").length,
    notImportedWords: [...groups.values()].filter(group => !group.some(selectedForSave))
      .map(group => ({ word: group[0].display_word, rows: group.map(row => Number(row.workbook_row)),
        needsSelection: group.some(row => row.use_in_lesson !== "No") })) },
    schwaFacts: new Map(requestedRows.map(row => [Number(row.workbook_row), Object.fromEntries([...SCHWA_WORKBOOK_FIELDS, ...SCHWA_SYLLABLE_FIELDS.filter(key => !legacySchwa || row[key] !== undefined)].map(key => [key, row[key] ?? ""])) as SchwaWorkbookFacts])), compoundFacts, prefixMeanings, suffixFacts: new Map(requestedRows.map(row => [Number(row.workbook_row),
    { age_band: row.age_band ?? "", frequency_band: row.frequency_band ?? "", complexity_band: row.complexity_band ?? "", has_schwa: row.has_schwa ?? "",
      ...(skill === MENT_SKILL && row.parts_meaning_explanation !== undefined
        ? { parts_meaning_explanation: mentExplanation(row.parts_meaning_explanation) } : {}),
      ...(skill === OUS_SKILL && row.meaning_activity ? { meaning_activity: ousMeaningActivityLabel(parseOusMeaningActivity(row.meaning_activity)), meaning_activity_revision: row.meaning_activity_revision ?? "" } : {}) } satisfies SuffixWorkbookFacts])), csv, rowNumbers: records.map(row => Number(row.workbook_row)), pendingFamilies };
}
