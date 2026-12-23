import {isEdSoundSkill,type EdSoundSkill} from "@/lib/adle/ed-sounds/contracts";

import { ED_REGULAR_SKILL, ED_DROP_E_SKILL, ED_Y_TO_I_SKILL, ED_DOUBLING_SKILL } from "@/lib/adle/ing/contracts";
export { ED_REGULAR_SKILL };
export { ED_DROP_E_SKILL, ED_Y_TO_I_SKILL, ED_DOUBLING_SKILL };
/** Workbook fields are shared; only sound workbooks redirect rows by IPA. */
export type EdWorkbookSkill = EdSoundSkill | typeof ED_REGULAR_SKILL | typeof ED_DROP_E_SKILL | typeof ED_DOUBLING_SKILL | typeof ED_Y_TO_I_SKILL;
export const isEdWorkbookSkill = (skill: unknown): skill is EdWorkbookSkill => skill === ED_REGULAR_SKILL || skill === ED_DROP_E_SKILL || skill === ED_DOUBLING_SKILL || skill === ED_Y_TO_I_SKILL || isEdSoundSkill(skill);

export type EdWorkbookChoice={ed_teaching_base:string;ed_base_sense:string;ed_grammatical_function:string};
export const ED_WORKBOOK_FIELDS=['ed_teaching_base','ed_base_sense','ed_grammatical_function'] as const;
export const ED_FUNCTION_LABELS={past_tense:'Past action',past_participle:'Completed action',adjective:'Describes someone or something'} as const;
