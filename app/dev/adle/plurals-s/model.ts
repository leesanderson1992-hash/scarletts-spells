import raw from './content.json';
import type {CanonicalPart} from '@/lib/teaching-dictionary-manager/canonical-morphology';
import type {BinSortProgress,SortItem} from '@/components/adle/activities/shared/bin-sort';
import type {CanonicalWordPair} from '@/components/adle/morphology/meaning-connection-activity';
import type {TeachingPagesConfig} from '@/components/adle/first-impression/teaching-pages';
import type {FirstImpressionStageId} from '@/components/adle/first-impression/first-impression-lesson';
import {emptyUntimedProgress,type UntimedRoundProgress} from '@/lib/adle/morphology/greek-activity-progress';
import {analyseDictationSentence} from '@/lib/adle/morphology/dictation-context';
import {lessonReflectionSentenceComparison,type NormalizedLessonReflectionMistake,type NormalizedLessonReflectionSentenceComparison} from '@/lib/adle/lesson-reflection';

export type Fact={wordId:string;word:string;senseId:string;definition:string;ipa:string;syllables:number;stress:string;divisions:string;parts:CanonicalPart[];sentence:string;targetPosition:number};
export type Word=Fact&{id:string;base:Fact};
export const content=raw as unknown as {authority:string;workbookSha256:string;words:Word[]};
export const WORDS=content.words;
export const DEFAULT_WORDS=['books','cats','dogs','keys','monkeys','toys'];
export function ordered<T>(items:readonly T[],seed:string):T[]{let n=[...seed].reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,1);const a=[...items];for(let i=a.length-1;i>0;i--){n=(n*1664525+1013904223)>>>0;const j=n%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export type Lesson=ReturnType<typeof compileLesson>;
export function compileLesson(ids:string[],runId:string){
 if(!ids.length||ids.length>6||new Set(ids).size!==ids.length)throw Error('Choose one to six different approved target words.');
 const words=ids.map(id=>{const w=WORDS.find(w=>w.id===id);if(!w||!w.wordId||!w.base.wordId||!w.ipa||!w.base.ipa||w.parts.map(p=>p.surfaceText).join('')!==w.word||w.base.parts.map(p=>p.surfaceText).join('')!==w.base.word||w.word!==w.base.word+'s'||/(s|sh|ch|x|z)$/i.test(w.base.word))throw Error('Invalid regular-s target.');return w;});
 const bases=[...words.filter(w=>w.base.word!=='stock'),...WORDS.filter(w=>w.base.word!=='stock')].filter((w,i,a)=>a.findIndex(p=>p.base.wordId===w.base.wordId&&p.base.senseId===w.base.senseId)===i).slice(0,Math.min(3,words.length)).map(w=>w.base);
 const items:SortItem[]=ordered([...words.map(w=>({id:'plural:'+w.id,text:w.word,destination:'plural'})),...bases.map(b=>({id:`singular:${b.wordId}:${b.senseId}`,text:b.word,destination:'singular'}))],runId+':sort');
 const pairs:CanonicalWordPair[]=words.map(w=>({pairId:w.id,singular:{wordId:w.base.wordId,senseId:w.base.senseId,word:w.base.word},plural:{wordId:w.wordId,senseId:w.senseId,word:w.word}}));
 const choices=words.map(w=>({id:w.id,sentence:`Singular noun: ${w.base.word}. Check the ending and shoot the plural noun.`,answer:w.word,choices:ordered([w.word,w.base.word+"'s",w.base.word+'es'],runId+':'+w.id)})).map(p=>({...p,choiceIds:p.choices.map(t=>p.id+':'+t)}));
 if(choices.some(p=>new Set(p.choices).size!==3))throw Error('Plural choices must be distinct.');
 const teaching:TeachingPagesConfig={comparisonOverviewVersion:3,pageCountPolicy:'four_reading_pages_v1',pages:[
  {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
  {type:'teaching',id:'power-s',title:'The power of S!',paragraphs:[],pluralReading:'power'},
  {type:'teaching',id:'sound-switch',title:'The sneaky sound switch',paragraphs:[],pluralReading:'sounds'},
  {type:'teaching',id:'stop',title:'Know when to stop!',paragraphs:[],pluralReading:'stop'}
 ],meetWords:{title:'Meet the Words',centered:true,presentation:'one_word_per_page',words:words.map(w=>({id:w.id,word:w.word,label:'from '+w.base.word,detail:w.definition,audioSelection:{senseId:w.senseId,ipa:w.ipa},wordParts:w.parts.map(p=>p.sourceText),wordPartMeanings:w.parts.map(p=>p.gloss)}))}};
 return{words,bases,items,pairs,choices,teaching,runId};
}
export type Progress={version:1;runId:string;source:string;ids:string[];date:string;stage:FirstImpressionStageId;page:number;sort:BinSortProgress;match:{connected:string[];misses:Record<string,number>};archeryPass:number;archery:UntimedRoundProgress[];coverIndex:number;coverStates:Record<string,{state:'look'|'cover'|'write'|'check';attempt:string}>;coverAttempts:Record<string,string>;dictationIndex:number;drafts:Record<string,string>;dictationAttempts:Record<string,string>;reflection:string;reflectionPage?:number;finishCount:number;finished:boolean;revision:number};
export function londonDate(){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>p.find(p=>p.type===t)!.value).join('-');}
export function fresh(ids:string[]):Progress{const runId='plurals-preview:'+crypto.randomUUID();compileLesson(ids,runId);return{version:1,runId,source:content.workbookSha256,ids,date:londonDate(),stage:'teaching',page:0,sort:{placements:{},firstChoices:{},misses:{}},match:{connected:[],misses:{}},archeryPass:0,archery:[emptyUntimedProgress()],coverIndex:0,coverStates:{},coverAttempts:{},dictationIndex:0,drafts:{},dictationAttempts:{},reflection:'',finishCount:0,finished:false,revision:0};}
export function corrections(p:Progress,lesson:Lesson){const pass=p.archeryPass;if(pass===0)return lesson.choices;const prior=p.archery[pass-1];return correctionPrompts(p,lesson,pass-1).filter(q=>!prior.answers[q.id]?.correct);}
export function correctionPrompts(p:Progress,lesson:Lesson,pass:number):Lesson['choices']{if(pass===0)return lesson.choices;return correctionPrompts(p,lesson,pass-1).filter(q=>!p.archery[pass-1].answers[q.id]?.correct);}
export function archeryReady(p:Progress,lesson:Lesson){return p.archery.some(a=>a.phase==='complete')&&lesson.choices.every(q=>p.archery.some(a=>a.answers[q.id]?.correct));}
export function ready(p:Progress,lesson:Lesson){return p.stage==='reflection'&&lesson.items.every(i=>p.sort.placements[i.id]===i.destination)&&lesson.words.every(w=>p.match.connected.includes(w.id)&&Object.hasOwn(p.coverAttempts,w.id)&&Object.hasOwn(p.dictationAttempts,w.id))&&archeryReady(p,lesson)&&!!p.reflection.trim()&&p.date<=londonDate();}
export function finishProgress(p:Progress):Progress{if(p.finished)return p;const lesson=compileLesson(p.ids,p.runId);if(!ready(p,lesson))throw Error('Complete every activity and reflection before finishing.');return{...p,finished:true,finishCount:1,revision:p.revision+1};}
export function reflectionModel(p:Progress,lesson:Lesson){const mistakes:NormalizedLessonReflectionMistake[]=[],sentenceComparisons:NormalizedLessonReflectionSentenceComparison[]=[];for(const w of lesson.words){const cover=p.coverAttempts[w.id];if(cover&&cover.trim().toLowerCase()!==w.word.toLowerCase())mistakes.push({id:'cover:'+w.id,attempt:cover,correctSpelling:w.word,activityLabel:'Cover Check'});const attempt=p.dictationAttempts[w.id];if(attempt===undefined)continue;const result=analyseDictationSentence(w.sentence,attempt,w.targetPosition);if(!result.targetCorrect)mistakes.push({id:'dictation:'+w.id,attempt:result.targetAttemptedToken??'',correctSpelling:w.word,activityLabel:'Dictation',sentenceComparison:{attempt,correct:w.sentence},...(result.targetEdit?.kind==='omission'?{kind:'omission' as const}:{})});const c=lessonReflectionSentenceComparison({id:w.id,attempt,correct:w.sentence});if(c)sentenceComparisons.push(c);}return{mistakes,sentenceComparisons};}
export function previewScore(p:Progress){const l=compileLesson(p.ids,p.runId);return{guidedArcheryFirstPass:Object.values(p.archery[0].answers).filter(a=>a.correct).length,coverFirstCorrect:l.words.filter(w=>p.coverAttempts[w.id]?.trim().toLowerCase()===w.word.toLowerCase()).length,dictationTargetFirstCorrect:l.words.filter(w=>p.dictationAttempts[w.id]!==undefined&&analyseDictationSentence(w.sentence,p.dictationAttempts[w.id],w.targetPosition).targetCorrect).length,total:l.words.length};}
export const POINTER='adle:plurals-s:owner-preview:v1:active';
export const keyFor=(runId:string)=>'adle:plurals-s:owner-preview:v1:'+runId;
export function readProgress(runId?:string):Progress|null{try{const key=runId||localStorage.getItem(POINTER);if(!key)return null;const p=JSON.parse(localStorage.getItem(keyFor(key))||'null') as Progress;if(!p||p.version!==1||p.source!==content.workbookSha256||p.runId!==key)return null;compileLesson(p.ids,p.runId);return p;}catch{return null;}}
export function storeProgress(p:Progress){localStorage.setItem(keyFor(p.runId),JSON.stringify(p));localStorage.setItem(POINTER,p.runId);}
