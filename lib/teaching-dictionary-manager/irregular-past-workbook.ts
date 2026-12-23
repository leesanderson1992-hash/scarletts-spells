import {isIrregularPastSkill,PAST_PATTERN_LABELS,type PastPattern} from '@/lib/adle/irregular-past/contracts';
export {isIrregularPastSkill};
export const IRREGULAR_PAST_FIELDS=['past_base','past_base_sense','past_base_family','past_pattern','past_subject','past_build_mode','past_family_action'] as const;
export type IrregularPastChoice=Record<typeof IRREGULAR_PAST_FIELDS[number],string>;
export const PAST_SUBJECT_LABELS={any:'Any ordinary past-tense subject',singular:'I / he / she / it',plural_or_you:'you / we / they'} as const;
export const PAST_BUILD_LABELS={whole_change:'Show the whole-word change',whole_assembly:'Build the complete past form',unchanged:'Same spelling in past context'} as const;
export const pastWorkbookLabels={past_base:'Complete verb base',past_base_sense:'Selected base meaning ID',past_base_family:'Approved verb base family',past_pattern:'Past-form memory group',past_subject:'Past subject context',past_build_mode:'Past Build presentation',past_family_action:'Base family action'};
export function parsedPastChoice(choice:IrregularPastChoice){
 const pattern=Object.entries(PAST_PATTERN_LABELS).find(([key,label])=>choice.past_pattern===key||choice.past_pattern===label)?.[0] as PastPattern|undefined;
 const subject=Object.entries(PAST_SUBJECT_LABELS).find(([key,label])=>choice.past_subject===key||choice.past_subject===label)?.[0] as keyof typeof PAST_SUBJECT_LABELS|undefined;
 const buildMode=Object.entries(PAST_BUILD_LABELS).find(([key,label])=>choice.past_build_mode===key||choice.past_build_mode===label)?.[0] as keyof typeof PAST_BUILD_LABELS|undefined;
 if(!choice.past_base.trim()||!pattern||!subject||!buildMode)throw Error('Choose the approved complete verb base, memory group, subject context and Build presentation.');
 return {base:choice.past_base.trim().toLocaleLowerCase('en-GB'),baseSenseId:choice.past_base_sense.trim(),pattern,subject,buildMode};
}

/** The legacy current-meaning view can repeat one family across revisions.
 * Count family identities, not those historical rows. Newer sense bindings
 * still take precedence over an older unbound revision. */
export function matchingPastFamilyKeys(rows:readonly {family_key:string;revision:number;canonical_base_sense_id:string|null}[],senseId:string,chosenKey:string,approvedBaseMembershipKeys:readonly string[]=[]){
 const latest=new Map<string,typeof rows[number]>();for(const row of rows)if(!latest.has(row.family_key)||latest.get(row.family_key)!.revision<row.revision)latest.set(row.family_key,row);
 return [...latest.values()].filter(row=>(!row.canonical_base_sense_id||row.canonical_base_sense_id===senseId||approvedBaseMembershipKeys.includes(row.family_key))&&(!chosenKey||row.family_key===chosenKey)).map(row=>row.family_key);
}
