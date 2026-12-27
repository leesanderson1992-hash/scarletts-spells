import raw from './content.json';
import {compilePluralLesson,initialPluralProgress,finishPluralProgress,pluralScore,type Word,type Progress} from '@/lib/adle/plurals/lesson';
export {ordered,corrections,correctionPrompts,archeryReady,ready,londonDate,reflectionModel} from '@/lib/adle/plurals/lesson';
export type {Fact,Word,Lesson,Progress} from '@/lib/adle/plurals/lesson';
export const content=raw as unknown as {authority:string;workbookSha256:string;words:Word[]};
// Equity stock is a mass noun: never use it as a singular counting example.
export const WORDS=content.words.map(w=>({...w,singularSortEligible:w.base.word!=='stock'}));
export const DEFAULT_WORDS=['books','cats','dogs','keys','monkeys','toys'];
export const compileLesson=(ids:string[],runId:string)=>compilePluralLesson(WORDS,ids,runId);
export const fresh=(ids:string[]):Progress=>initialPluralProgress(WORDS,ids,'plurals-preview:'+crypto.randomUUID(),content.workbookSha256);
export const finishProgress=(p:Progress)=>finishPluralProgress(p,WORDS);
export const previewScore=(p:Progress)=>pluralScore(p,WORDS);
export const POINTER='adle:plurals-s:owner-preview:v1:active';
export const keyFor=(runId:string)=>'adle:plurals-s:owner-preview:v1:'+runId;
export function readProgress(runId?:string):Progress|null{try{const key=runId||localStorage.getItem(POINTER);if(!key)return null;const p=JSON.parse(localStorage.getItem(keyFor(key))||'null') as Progress;if(!p||p.version!==1||p.source!==content.workbookSha256||p.runId!==key)return null;compileLesson(p.ids,p.runId);return p;}catch{return null;}}
export function storeProgress(p:Progress){localStorage.setItem(keyFor(p.runId),JSON.stringify(p));localStorage.setItem(POINTER,p.runId);}
