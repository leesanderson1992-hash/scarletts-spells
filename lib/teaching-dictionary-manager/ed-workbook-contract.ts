import {isEdSoundSkill} from "@/lib/adle/ed-sounds/contracts";

export const ED_REGULAR_SKILL = "D4_INF_PAST_TENSE_ED_REGULAR";
/** Workbook fields are shared; only sound workbooks redirect rows by IPA. */
export const isEdWorkbookSkill = (skill: string) => skill === ED_REGULAR_SKILL || isEdSoundSkill(skill);

export type EdWorkbookChoice={ed_teaching_base:string;ed_base_sense:string;ed_grammatical_function:string};
export const ED_WORKBOOK_FIELDS=['ed_teaching_base','ed_base_sense','ed_grammatical_function'] as const;
export const ED_FUNCTION_LABELS={past_tense:'Past action',past_participle:'Completed action',adjective:'Describes someone or something'} as const;
