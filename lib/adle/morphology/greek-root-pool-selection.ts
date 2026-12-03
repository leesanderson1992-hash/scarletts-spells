import {fingerprintSnapshotValue} from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { selectableLearningItems, type LearningItemFact } from '@/lib/adle/learning-items';
import { prepareCanonicalGreekRootLesson, validateGreekRootDictionaryFacts, type GreekRootFamilyFact, type GreekRootRosterBinding, type GreekRootWordFact } from '@/lib/adle/morphology/greek-root-canonical';
import type { GreekDictionaryClosure } from '@/lib/adle/loaders/greek-root-canonical-loader';

/** Demand-led deterministic five-word selection. No invented needs or family links. */
export function selectGreekRootPoolLesson(input:{closure:GreekDictionaryClosure;childId:string;assignmentKey:string;learningItems:readonly LearningItemFact[];excludedWordIds?:readonly string[]}) {
 const blocked=(reason:string)=>({status:'blocked' as const,reason});
 const c=input.closure;
 const {dictionaryFingerprint,...body}=c;
 if(dictionaryFingerprint!==fingerprintSnapshotValue(body))return blocked('greek_pool_fingerprint_invalid');
 if(!validateGreekRootDictionaryFacts(c))return blocked('greek_pool_canonical_facts_invalid');
 const demand=selectableLearningItems(input.learningItems).filter(i=>i.childId===input.childId&&i.microSkillKey==='D4_MOR_ROOTS_COMMON_GREEK_ROOTS'&&i.sourceKind!=='stretch_selection');
 if(demand.length<2)return blocked('greek_requires_two_authentic_targets');
 if(new Set(demand.map(i=>i.canonicalWordId)).size!==demand.length)return blocked('ambiguous_greek_learning_item_lineage');
 if(!c.words.some(w=>w.canonicalWordId===demand[0].canonicalWordId))return blocked('oldest_greek_demand_outside_released_pool');
 if(c.words.length===5&&c.roster.length===5&&!input.excludedWordIds?.length)return prepareCanonicalGreekRootLesson({sourceClass:c.sourceClass,assignmentKey:input.assignmentKey,childId:input.childId,families:c.families,words:c.words,roster:c.roster,learningItems:input.learningItems});
 const paused=new Set(input.learningItems.filter(i=>i.childId===input.childId&&i.rowStatus==='active'&&i.itemStatus==='paused_parent_review').map(i=>i.canonicalWordId));
 const words=c.words.filter(w=>!paused.has(w.canonicalWordId)&&!input.excludedWordIds?.includes(w.canonicalWordId));
 const eligible=c.families.filter(f=>new Set(c.roster.filter(r=>r.familyKey===f.familyKey&&words.some(w=>w.canonicalWordId===r.canonicalWordId&&w.senseId===r.senseId)).map(r=>r.canonicalWordId)).size>=1);
 const oldestFamilies=eligible.filter(f=>c.roster.some(r=>r.familyKey===f.familyKey&&r.canonicalWordId===demand[0].canonicalWordId));
 if(!oldestFamilies.length)return blocked('greek_oldest_target_has_no_eligible_exact_root_authority');
 const rank=(w:GreekRootWordFact)=>{const d=demand.findIndex(i=>i.canonicalWordId===w.canonicalWordId);return d<0?demand.length+c.words.indexOf(w):d};
 const ordered=[...words].sort((a,b)=>rank(a)-rank(b));
 let best:{score:number[];roster:GreekRootRosterBinding[];families:GreekRootFamilyFact[];words:GreekRootWordFact[]}|undefined;
 const sets:GreekRootFamilyFact[][]=[];
 for(const a of oldestFamilies)for(const set of [[a],...eligible.filter(b=>b.familyKey!==a.familyKey).map(b=>[a,b])])if(!sets.some(other=>other.map(f=>f.familyKey).sort().join('|')===set.map(f=>f.familyKey).sort().join('|')))sets.push(set);
 const bind=(chosen:GreekRootWordFact[],families:GreekRootFamilyFact[])=>{
  let result:GreekRootRosterBinding[]|undefined;
  const visit=(i:number,roster:GreekRootRosterBinding[])=>{
   if(result)return;
   if(i===5){if(families.every(f=>roster.filter(r=>r.familyKey===f.familyKey).length>=1))result=roster;return;}
   const w=chosen[i];for(const r of c.roster.filter(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId&&families.some(f=>f.familyKey===r.familyKey)))visit(i+1,[...roster,r]);
  };visit(0,[]);return result;
 };
 for(const families of sets){
  const candidates=ordered.filter(w=>c.roster.some(r=>r.canonicalWordId===w.canonicalWordId&&r.senseId===w.senseId&&families.some(f=>f.familyKey===r.familyKey)));
  let found=false;
  const visit=(start:number,chosen:GreekRootWordFact[])=>{
   if(found)return;
   if(chosen.length===5){
    if(!chosen.some(w=>w.canonicalWordId===demand[0].canonicalWordId)||chosen.filter(w=>demand.some(d=>d.canonicalWordId===w.canonicalWordId)).length<2)return;
    const roster=bind(chosen,families);if(!roster)return;
    const score=chosen.map(rank);if(!best||score.some((value,i)=>value!==best!.score[i]&&score.slice(0,i).every((v,j)=>v===best!.score[j])&&value<best!.score[i]))best={score,roster,families,words:chosen};
    found=true;return;
   }
   for(let i=start;i<=candidates.length-(5-chosen.length);i++)visit(i+1,[...chosen,candidates[i]]);
  };visit(0,[]);
 }
 if(!best)return blocked('greek_no_five_word_one_or_two_family_lesson_for_oldest_demand');
 const selected=best;
 const families=[...selected.families].sort((a,b)=>a.root.localeCompare(b.root,'en'));
 const roster=families.flatMap(f=>selected.roster.filter(r=>r.familyKey===f.familyKey));
 const selectedWords=roster.map(r=>selected.words.find(w=>w.canonicalWordId===r.canonicalWordId)!);
 return prepareCanonicalGreekRootLesson({sourceClass:c.sourceClass,assignmentKey:input.assignmentKey,childId:input.childId,families,words:selectedWords,roster,learningItems:input.learningItems});
}
