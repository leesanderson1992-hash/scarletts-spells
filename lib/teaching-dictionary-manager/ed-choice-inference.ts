import {ED_REGULAR_SKILL,ED_DROP_E_SKILL,ED_Y_TO_I_SKILL,ED_DOUBLING_SKILL,type EdWorkbookSkill} from "./ed-workbook-contract";
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {edCanonicalFactIssues,edFunctionFromContext,edSoundFromIpa,edVerbPartOfSpeech} from './ed-overview-recipe';
import {ED_SKILL_FOR_SOUND,type EdFunction} from '@/lib/adle/ed-sounds/contracts';

export function selectEdApprovedMeanings(eligible:readonly string[],bound:readonly string[],requested?:string|null){
 return requested?[requested].filter(id=>eligible.includes(id)):bound.length?bound.filter(id=>eligible.includes(id)):eligible.length===1?[...eligible]:[];
}

/** Undo the final inflection, retaining earlier reviewed spelling changes and joins. */
export function edCompleteBaseSpelling(bundle:MultiSenseCsvBundle,senseId:string){
 const analysis=bundle.analyses.find(a=>a.senseId===senseId),parts=analysis?.parts;
 if(!parts?.length||parts.at(-1)?.kind!=='suffix'||parts.at(-1)?.sourceText!=='ed'||parts.length<2)return null;
 const stem=parts.slice(0,-1);
 if(!stem.some(p=>p.kind==='base'||p.kind==='root'))return null;
 return stem.map((part,index)=>(index===stem.length-1?part.sourceText:part.surfaceText)+(index<stem.length-1?(analysis!.joins[index]?.joinType==='hyphen'?'-':analysis!.joins[index]?.joinType==='space'?' ':''): '')).join('');
}

export function edEligibleSenseIds(bundle:MultiSenseCsvBundle,skill:EdWorkbookSkill,divisions:string){
 if(!bundle.sourceSenseReviewedAt)return [];
 return bundle.senseSet.senses.filter(s=>{
  if(!edVerbPartOfSpeech(s.partOfSpeech)&&s.partOfSpeech!=='adjective')return false;
  const a=bundle.analyses.find(a=>a.senseId===s.id),p=bundle.senseSet.pronunciations.find(p=>p.id===s.pronunciationId);
  const sound=p&&edSoundFromIpa(p.ipa,a?.parts.filter(p=>p.kind==='base').at(-1)?.sourceText);
  const base=edCompleteBaseSpelling(bundle,s.id);
  const fits=skill===ED_REGULAR_SKILL?bundle.displayWord===base+"ed"
    :skill===ED_DROP_E_SKILL?!!base&&base.endsWith('e')&&bundle.displayWord===base.slice(0,-1)+'ed'
    :skill===ED_Y_TO_I_SKILL?!!base&&/[^aeiou]y$/.test(base)&&bundle.displayWord===base.slice(0,-1)+"ied"&&!!a?.transformations.some(t=>t.type==='change_final_y_to_i')
    :skill===ED_DOUBLING_SKILL?!!base&&bundle.displayWord===base+base.at(-1)+'ed'&&!!a?.transformations.some(t=>t.type==='double_final_consonant')
    :!!sound&&ED_SKILL_FOR_SOUND[sound]===skill;
  return !!sound&&fits&&!!base&&edCanonicalFactIssues(bundle,s.id,divisions).length===0;
 }).map(s=>s.id);
}

/** Match approved predecessor facts, rather than guessing a meaning from similar definitions. */
export function edCompatibleBaseSenseIds(target:MultiSenseCsvBundle,senseId:string,base:MultiSenseCsvBundle,divisions:string,fn:EdFunction|null){
 if(!base.sourceSenseReviewedAt)return [];
 const stem=target.analyses.find(a=>a.senseId===senseId)?.parts.slice(0,-1)??[];
 return base.senseSet.senses.filter(s=>{
  if(s.partOfSpeech==='root'||(!edVerbPartOfSpeech(s.partOfSpeech)&&fn!=='adjective')||edCanonicalFactIssues(base,s.id,divisions).length)return false;
  const pronunciation=base.senseSet.pronunciations.find(p=>p.id===s.pronunciationId);
  if(pronunciation&&/\b[A-Z]+[012]\b/.test(pronunciation.ipa))return false;
  const parts=base.analyses.find(a=>a.senseId===s.id)?.parts??[];
  if(stem.length===1)return stem[0].gloss===s.definition;
  return stem.length===parts.length&&stem.every((p,i)=>p.kind===parts[i].kind&&p.sourceText===parts[i].sourceText&&p.gloss===parts[i].gloss);
 }).map(s=>s.id);
}

export function edContextFunction(bundle:MultiSenseCsvBundle,senseId:string){
 const s=bundle.senseSet.senses.find(s=>s.id===senseId);
 return s?edFunctionFromContext(s.partOfSpeech,s.dictationSentence??'',s.dictationTargetTokenIndex??-1):null;
}
