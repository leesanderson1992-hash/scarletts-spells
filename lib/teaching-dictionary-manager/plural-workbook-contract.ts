import {IRREGULAR_PLURAL_SKILL} from '@/lib/adle/plurals/number-forms';
import {targetOccurrences} from './authoring';
export {IRREGULAR_PLURAL_SKILL};
/** Shared plural authoring contract; environment gates control native operations. */
export const REGULAR_PLURAL_SKILL = "D4_INF_PLURALS_S";
export const isPluralWorkbookSkill = (skill: unknown): skill is typeof REGULAR_PLURAL_SKILL | typeof ES_PLURAL_SKILL | typeof IES_PLURAL_SKILL | typeof VES_PLURAL_SKILL | typeof IRREGULAR_PLURAL_SKILL =>
  skill === REGULAR_PLURAL_SKILL || skill === ES_PLURAL_SKILL || skill === IES_PLURAL_SKILL || skill === VES_PLURAL_SKILL || skill===IRREGULAR_PLURAL_SKILL;

export const ES_PLURAL_SKILL = "D4_INF_PLURALS_ES";
/** Native operations require the separate exact configured environment gate. */
export const IES_PLURAL_SKILL = "D4_INF_PLURALS_IES";
/** Native -ves operations require the exact staging database/environment gate. */
export const VES_PLURAL_SKILL = "D4_INF_PLURALS_VES";
export const isPluralAuthoringWorkbookSkill = (skill: unknown) =>
  isPluralWorkbookSkill(skill) || skill === VES_PLURAL_SKILL;
export const hasPluralComponentFamilyColumns = (skill: string) =>
  skill === IES_PLURAL_SKILL || skill === VES_PLURAL_SKILL || skill === IRREGULAR_PLURAL_SKILL;

const regularPluralSaveMessage = "Reviewed regular plural facts and lesson decisions saved. Publish the ready roster from Preview.";
const irregularPluralSaveMessage = "Reviewed irregular plural facts and lesson decisions saved. Publish the ready roster from Preview.";

export function pluralWorkbookSaveMessage(skill: string) {
  return skill === IRREGULAR_PLURAL_SKILL ? irregularPluralSaveMessage : regularPluralSaveMessage;
}

/** Older saved upload results contain the regular-plural message for every plural skill. */
export function displayPluralWorkbookSaveMessage(skill: string, message: string | undefined) {
  return message === regularPluralSaveMessage ? pluralWorkbookSaveMessage(skill) : message;
}

export const PLURAL_WORKBOOK_FIELDS = ["plural_teaching_base", "plural_base_sense", "plural_meaning_activity", "plural_singular_sort"] as const;
export const IRREGULAR_PLURAL_FIELDS=['plural_number_use','plural_context_sentence','plural_context_target_position','plural_regular_variant','plural_accept_regular_variant'] as const;
export const pluralWorkbookFields = (skill: string) => skill===IRREGULAR_PLURAL_SKILL?[...PLURAL_WORKBOOK_FIELDS,...IRREGULAR_PLURAL_FIELDS] as const:skill === VES_PLURAL_SKILL
  ? [...PLURAL_WORKBOOK_FIELDS, "plural_accept_s_variant"] as const : PLURAL_WORKBOOK_FIELDS;
export const PLURAL_MEANING_ACTIVITIES = { match_only: "Meaning Match", transformation: "Meaning Change" } as const;
export type PluralWorkbookChoice = {
  plural_accept_regular_variant?:'Yes'|'No';
  plural_number_use?:'Plural only'|'Singular and plural';
  plural_context_sentence?:string;
  plural_context_target_position?:string;
  plural_regular_variant?:'None'|'Singular + s'|'Singular + es';
  plural_teaching_base: string;
  plural_base_sense: string;
  plural_meaning_activity: keyof typeof PLURAL_MEANING_ACTIVITIES;
  /** Older authoring sheets remain readable; native save requires a decision. */
  plural_singular_sort?: 'Yes'|'No';
  /** Reviewed alternative spelling policy; authoring only until -ves runtime exists. */
  plural_accept_s_variant?: 'Yes'|'No';
};

export function pluralWorkbookChoice(row: Record<string, string>, skill: string = REGULAR_PLURAL_SKILL): PluralWorkbookChoice {
  const activity = Object.entries(PLURAL_MEANING_ACTIVITIES).find(([key, label]) =>
    row.plural_meaning_activity === key || row.plural_meaning_activity === label)?.[0];
  if (!activity) throw new Error("Choose Meaning Match or Meaning Change for the plural meaning activity.");
  const base = row.plural_teaching_base?.trim();
  if(skill===IRREGULAR_PLURAL_SKILL){
 if(!base||!['Plural only','Singular and plural'].includes(row.plural_number_use))throw Error('Choose the complete singular noun and the reviewed grammatical number uses.');
 if(!['Yes','No'].includes(row.plural_accept_regular_variant))throw Error('Review whether the alternative is also accepted for target spelling.');
 if(!['None','Singular + s','Singular + es'].includes(row.plural_regular_variant))throw Error('Review the accepted regular alternative.');
 const index=Number(row.plural_context_target_position)-1;
 if(!Number.isInteger(index)||index<0||!targetOccurrences(row.plural_context_sentence??'',row.display_word).includes(index))throw Error('Give the approved plural sentence and its target position (starting at 1).');
 }else if (skill === VES_PLURAL_SKILL) {
    const plural = base?.endsWith('fe') ? base.slice(0,-2)+'ves'
      : base?.endsWith('f') && !base.endsWith('ff') ? base.slice(0,-1)+'ves' : null;
    if (!base || plural?.toLowerCase() !== row.display_word?.toLowerCase())
      throw new Error("The -ves plural must use its complete singular noun base and change final f or fe to ves.");
    if(row.plural_accept_s_variant&&!['Yes','No'].includes(row.plural_accept_s_variant))
      throw new Error('Choose Yes or No for the accepted -s alternative.');
  } else if (skill === IES_PLURAL_SKILL) {
    if (!base || !/[^aeiou]y$/i.test(base) || `${base.slice(0, -1)}ies`.toLowerCase() !== row.display_word?.toLowerCase())
      throw new Error("The -ies plural must use its complete consonant-y singular base, change y to i and add es.");
  } else if (skill === ES_PLURAL_SKILL) {
    if (!base || `${base}es`.toLowerCase() !== row.display_word?.toLowerCase() || !/(s|sh|ch|x|z)$/i.test(base))
      throw new Error("The -es plural must keep its complete singular base and add es after a reviewed hissing ending.");
  } else if (skill !== REGULAR_PLURAL_SKILL || !base || `${base}s`.toLowerCase() !== row.display_word?.toLowerCase() || /(s|sh|ch|x|z|[^aeiou]y)$/i.test(base)) {
    throw new Error("The regular plural must keep its complete singular base and add s.");
  }
  if (row.part_of_speech !== "noun") throw new Error("Choose a plural noun meaning for this lesson.");
  if(row.plural_singular_sort&&!['Yes','No'].includes(row.plural_singular_sort))throw Error('Choose Yes or No for the singular counting example.');
  return { ...(skill===IRREGULAR_PLURAL_SKILL?{plural_accept_regular_variant:row.plural_accept_regular_variant as 'Yes'|'No',plural_number_use:row.plural_number_use as 'Plural only'|'Singular and plural',plural_context_sentence:row.plural_context_sentence,plural_context_target_position:row.plural_context_target_position,plural_regular_variant:row.plural_regular_variant as 'None'|'Singular + s'|'Singular + es'}:{}),plural_teaching_base: base!, plural_base_sense: row.plural_base_sense?.trim() ?? "",
    plural_meaning_activity: activity as PluralWorkbookChoice["plural_meaning_activity"],
    ...(row.plural_singular_sort?{plural_singular_sort:row.plural_singular_sort as 'Yes'|'No'}:{}),
    ...(skill===VES_PLURAL_SKILL&&row.plural_accept_s_variant?{plural_accept_s_variant:row.plural_accept_s_variant as 'Yes'|'No'}:{}) };
}
