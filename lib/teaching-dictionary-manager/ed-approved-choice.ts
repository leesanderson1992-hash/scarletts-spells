import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import {isEdWorkbookSkill} from './ed-workbook-contract';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {EdFunction} from '@/lib/adle/ed-sounds/contracts';

export type ApprovedEdChoice={id:string;canonical_word_id:string;micro_skill_key:string;sense_id:string;sense_fingerprint:string;base_word_id:string|null;base_sense_id:string|null;grammatical_function:EdFunction;reviewed_by:string;reviewed_at:string};
export const ED_APPROVAL_SKILLS=['REGULAR','DROP_E','DOUBLE_FINAL_CONSONANT','Y_TO_I','T_SOUND','D_SOUND','ID_SOUND'].map(key=>`D4_INF_PAST_TENSE_ED_${key}`);
const tuple=(c:ApprovedEdChoice)=>JSON.stringify([c.base_word_id,c.base_sense_id,c.grammatical_function]);

/** Reuse an approval, never infer a replacement for an explicit lesson decision.
 * Canonical edits are covered only by a current reviewed -ed choice. Legacy
 * meaning IDs can be prefilled from a unique exactly equivalent approved sense;
 * changing a selected binding still requires the native workbook save. */
export function approvedEdChoice(bundle:MultiSenseCsvBundle,skill:string,senseId:string,choices:readonly ApprovedEdChoice[],prefill=false){
 const sense=bundle.senseSet.senses.find(s=>s.id===senseId);if(!sense)return null;
 const scoped=choices.filter(c=>c.canonical_word_id===bundle.wordId&&isEdWorkbookSkill(c.micro_skill_key)&&!!c.reviewed_by).sort((a,b)=>b.reviewed_at.localeCompare(a.reviewed_at));
 const own=scoped.find(c=>c.micro_skill_key===skill&&c.sense_id===senseId);
 const ownCurrent=own?.sense_fingerprint===fingerprintSnapshotValue(sense);
 if(ownCurrent&&own.base_word_id&&own.base_sense_id)return{choice:own,senseId,reused:false};
 if(!own&&!prefill)return null;
 const current=scoped.filter((c,i)=>!scoped.slice(0,i).some(p=>p.micro_skill_key===c.micro_skill_key&&p.sense_id===c.sense_id)).filter(c=>{
  const approved=bundle.senseSet.senses.find(s=>s.id===c.sense_id);if(!approved||c.sense_fingerprint!==fingerprintSnapshotValue(approved)||!c.base_word_id||!c.base_sense_id)return false;
  if(c.sense_id!==senseId){if(!prefill||!own)return false;const oldFacts=Object.fromEntries(Object.entries(sense).filter(([key])=>key!=='id')),newFacts=Object.fromEntries(Object.entries(approved).filter(([key])=>key!=='id'));if(fingerprintSnapshotValue(oldFacts)!==fingerprintSnapshotValue(newFacts))return false;}
  return (!own||c.grammatical_function===own.grammatical_function)&&(!own?.base_word_id||c.base_word_id===own.base_word_id)&&
   (c.sense_id!==senseId||!own?.base_sense_id||c.base_sense_id===own.base_sense_id);
 });
 const identities=new Set(current.map(c=>JSON.stringify([c.sense_id,tuple(c)])));if(identities.size!==1)return ownCurrent?{choice:own!,senseId,reused:false}:null;
 return{choice:current[0],senseId:current[0].sense_id,reused:true};
}

/** Both candidate families are already approved and linked to this meaning.
 * An explicit reviewed predecessor resolves legacy duplicate family links. */
export function edFamiliesForChoice<T extends {canonical_base_word_id:string|null;canonical_base_sense_id:string|null}>(families:readonly T[],choice:Pick<ApprovedEdChoice,'base_word_id'|'base_sense_id'>){
 const exact=choice.base_word_id&&choice.base_sense_id?families.filter(f=>f.canonical_base_word_id===choice.base_word_id&&f.canonical_base_sense_id===choice.base_sense_id):[];
 return families.length>1&&exact.length===1?exact:families;
}

/** Keep historical alias bindings, but do not teach an identical context twice
 * after the approved canonical meaning has actually been selected by upload. */
export function effectiveEdSenseIds(bundle:MultiSenseCsvBundle,skill:string,selected:readonly string[],choices:readonly ApprovedEdChoice[]){
 const ids=[...new Set(selected)];return ids.filter(id=>{const approved=approvedEdChoice(bundle,skill,id,choices,true);return !approved||approved.senseId===id||!ids.includes(approved.senseId);});
}
