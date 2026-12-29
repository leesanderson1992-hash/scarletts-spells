import {nounNumberBin,sentenceGap,type NounNumberForms} from './number-forms';
import {pluralSpellingApplies} from './definition';
import type {CanonicalPart} from '@/lib/teaching-dictionary-manager/canonical-morphology';
import type {BinSortProgress,SortItem} from '@/components/adle/activities/shared/bin-sort';
import type {CanonicalWordPair} from '@/components/adle/morphology/meaning-connection-activity';
import type {TeachingPagesConfig} from '@/components/adle/first-impression/teaching-pages';
import type {FirstImpressionStageId} from '@/components/adle/first-impression/first-impression-lesson';
import {emptyUntimedProgress,type UntimedRoundProgress} from '@/lib/adle/morphology/greek-activity-progress';
import {acceptedDictationSentence,analyseDictationSentence} from '@/lib/adle/morphology/dictation-context';
import {lessonReflectionSentenceComparison,type NormalizedLessonReflectionMistake,type NormalizedLessonReflectionSentenceComparison} from '@/lib/adle/lesson-reflection';

export type Fact={wordId:string;word:string;senseId:string;definition:string;ipa:string;syllables:number;stress:string;divisions:string;parts:CanonicalPart[];sentence:string;targetPosition:number};
export type Word=Fact&{id:string;base:Fact;singularSortEligible?:boolean;acceptedSpellings?:readonly string[];numberForms?:NounNumberForms};
export function ordered<T>(items:readonly T[],seed:string):T[]{let n=[...seed].reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,1);const a=[...items];for(let i=a.length-1;i>0;i--){n=(n*1664525+1013904223)>>>0;const j=n%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
export type Lesson=ReturnType<typeof compilePluralLesson>;
export function compilePluralLesson(pool:readonly Word[],ids:string[],runId:string,buildTargetIds?:readonly string[]){
 if(!ids.length||ids.length>6||new Set(ids).size!==ids.length)throw Error('Choose one to six different approved target words.');
 const first=pool.find(w=>w.id===ids[0]);const es=!!first&&first.word===first.base.word+'es';const ies=!!first&&pluralSpellingApplies(first.word,first.base.word,'ies');const ves=!!first&&pluralSpellingApplies(first.word,first.base.word,'ves');const irregular=!!first?.numberForms;const ending=irregular?'irregular':ves?'ves':ies?'ies':es?'es':'s';
 const words=ids.map(id=>{const w=pool.find(w=>w.id===id);if(!w||!w.wordId||!w.base.wordId||!w.ipa||!w.base.ipa||w.parts.map(p=>p.surfaceText).join('')!==w.word||w.base.parts.map(p=>p.surfaceText).join('')!==w.base.word||!(irregular?!!w.numberForms&&w.numberForms.plural.includes(w.word)&&w.numberForms.singular.includes(w.base.word):pluralSpellingApplies(w.word,w.base.word,ending as 's'|'es'|'ies'|'ves')))throw Error('Invalid regular-s target.');return w;});
 const bases=[...words.filter(w=>w.singularSortEligible!==false),...pool.filter(w=>w.singularSortEligible!==false)].filter((w,i,a)=>a.findIndex(p=>p.base.wordId===w.base.wordId&&p.base.senseId===w.base.senseId)===i).filter(w=>!irregular||!words.some(t=>t.word===w.base.word&&t.senseId===w.base.senseId)).slice(0,Math.min(3,words.length)).map(w=>w.base);
 const items:SortItem[]=ordered([...words.map(w=>({id:'plural:'+w.id,text:w.word,destination:irregular?nounNumberBin(w.word,w.numberForms!):'plural'})),...bases.filter(b=>!irregular||!words.some(w=>w.word===b.word&&w.senseId===b.senseId)).map(b=>({id:`singular:${b.wordId}:${b.senseId}`,text:b.word,destination:irregular?nounNumberBin(b.word,pool.find(w=>w.base.wordId===b.wordId&&w.base.senseId===b.senseId)!.numberForms!):'singular'}))],runId+':sort');
 const pairs:CanonicalWordPair[]=words.map(w=>({pairId:w.id,singular:{wordId:w.base.wordId,senseId:w.base.senseId,word:w.base.word,...(irregular?{label:'one '+w.base.word}:{})},plural:{wordId:w.wordId,senseId:w.senseId,word:w.word,...(irregular?{label:'two '+w.word}:{})}}));
 const choices=words.map(w=>({id:w.id,sentence:irregular?sentenceGap(w.sentence,w.targetPosition,w.word):`Singular noun: ${w.base.word}. Check the ending and shoot the plural noun.`,answer:w.word,...(irregular?{choiceFeedback:Object.fromEntries((w.numberForms?.plural??[]).filter(s=>s!==w.word&&s===w.base.word+'s').map(s=>[s,`${s} is a valid plural. This round practises ${w.word}.`]))}:{}),choices:ordered(irregular?[w.word,w.base.word+'s',w.base.word+"'s"]:ves?[w.word,w.acceptedSpellings?.includes(w.base.word+'s')?w.base.word+'es':w.base.word+'s',w.base.word+'ves']:ies?[w.word,w.base.word+'s',w.base.word+'es']:es?[w.word,w.base.word+'s',w.base.word+'iz']:[w.word,w.base.word+"'s",w.base.word+'es'],runId+':'+w.id)})).map(p=>({...p,choiceIds:p.choices.map(t=>p.id+':'+t)}));
 if(choices.some(p=>new Set(p.choices).size!==3))throw Error('Plural choices must be distinct.');
 const teaching:TeachingPagesConfig={comparisonOverviewVersion:3,pageCountPolicy:'four_reading_pages_v1',pages:irregular?[
 {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
 {type:'teaching',id:'irregular-inside',title:'Some plurals change inside!',paragraphs:[],pluralReading:'irregular-inside'},
 {type:'teaching',id:'irregular-whole',title:'A different whole form',paragraphs:[],pluralReading:'irregular-whole'},
 {type:'teaching',id:'irregular-same',title:'Sometimes nothing changes!',paragraphs:[],pluralReading:'irregular-same'}
 ]:ves?[
  {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
  {type:'teaching',id:'f-transformation',title:'The F transformation!',paragraphs:[],pluralReading:'ves-transform'},
  {type:'teaching',id:'ears-investigate',title:'Let your ears investigate!',paragraphs:[],pluralReading:'ves-sounds'},
  {type:'teaching',id:'stubborn-f',title:'The stubborn F!',paragraphs:[],pluralReading:'ves-stubborn'}
 ]:ies?[
  {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
  {type:'teaching',id:'battle-y',title:'The battle for Y!',paragraphs:[],pluralReading:'ies-battle'},
  {type:'teaching',id:'sound-deception',title:'The sound deception!',paragraphs:[],pluralReading:'ies-sounds'},
  {type:'teaching',id:'rewind',title:'Rewind, inspect, transform!',paragraphs:[],pluralReading:'ies-rewind'}
 ]:es?[
  {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
  {type:'teaching',id:'sidekick',title:'When S needs a sidekick!',paragraphs:[],pluralReading:'es-sidekick'},
  {type:'teaching',id:'suspects',title:'Spot the suspects!',paragraphs:[],pluralReading:'es-suspects'},
  {type:'teaching',id:'already-e',title:'Is E already on the team?',paragraphs:[],pluralReading:'es-already-e'}
 ]:[
  {type:'teaching',id:'singular-plural',title:'What is a plural?',paragraphs:[],pluralReading:'multiplication'},
  {type:'teaching',id:'power-s',title:'The power of S!',paragraphs:[],pluralReading:'power'},
  {type:'teaching',id:'sound-switch',title:'The sneaky sound switch',paragraphs:[],pluralReading:'sounds'},
  {type:'teaching',id:'stop',title:'Know when to stop!',paragraphs:[],pluralReading:'stop'}
 ],meetWords:{title:'Meet the Words',centered:true,presentation:'combined',words:words.map(w=>({id:w.id,word:w.word,label:'from '+w.base.word,detail:w.definition,audioSelection:{senseId:w.senseId,ipa:w.ipa},wordParts:w.parts.map(p=>p.sourceText),wordPartMeanings:w.parts.map(p=>p.gloss)}))}};
 const buildTargets=words.filter(w=>(buildTargetIds??ids).includes(w.id));
 const buildWords=(ies||ves||irregular)?[...buildTargets,...words.filter(w=>!buildTargets.some(t=>t.id===w.id))].slice(0,Math.max(3,buildTargets.length)):[];
 return{words,bases,items,pairs,choices,teaching,runId,ending,buildWords};
}
export type Progress={build?:{index:number;boards:Record<string,import('../ing/scrabble').IngScrabbleBoard>;completed:string[];wrongAttempts?:Record<string,string[]>};version:1;runId:string;source:string;ids:string[];date:string;stage:FirstImpressionStageId;page:number;sort:BinSortProgress;match:{connected:string[];misses:Record<string,number>};archeryPass:number;archery:UntimedRoundProgress[];coverIndex:number;coverStates:Record<string,{state:'look'|'cover'|'write'|'check';attempt:string}>;coverAttempts:Record<string,string>;dictationIndex:number;drafts:Record<string,string>;dictationAttempts:Record<string,string>;reflection:string;reflectionPage?:number;finishCount:number;finished:boolean;revision:number};
export function londonDate(){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>p.find(p=>p.type===t)!.value).join('-');}
export function initialPluralProgress(pool:readonly Word[],ids:string[],runId:string,source:string,date=londonDate()):Progress{compilePluralLesson(pool,ids,runId);return{version:1,runId,source,ids,date,stage:'teaching',page:0,sort:{placements:{},firstChoices:{},misses:{}},match:{connected:[],misses:{}},archeryPass:0,archery:[emptyUntimedProgress()],coverIndex:0,coverStates:{},coverAttempts:{},dictationIndex:0,drafts:{},dictationAttempts:{},reflection:'',finishCount:0,finished:false,revision:0,...(['ies','ves','irregular'].includes(compilePluralLesson(pool,ids,runId).ending)?{build:{index:0,boards:{},completed:[]}}:{})};}
export function corrections(p:Progress,lesson:Lesson){const pass=p.archeryPass;if(pass===0)return lesson.choices;const prior=p.archery[pass-1];return correctionPrompts(p,lesson,pass-1).filter(q=>!prior.answers[q.id]?.correct);}
export function correctionPrompts(p:Progress,lesson:Lesson,pass:number):Lesson['choices']{if(pass===0)return lesson.choices;return correctionPrompts(p,lesson,pass-1).filter(q=>!p.archery[pass-1].answers[q.id]?.correct);}
export function archeryReady(p:Progress,lesson:Lesson){return p.archery[0]?.phase==='complete'&&lesson.choices.every(q=>Object.hasOwn(p.archery[0].answers,q.id));}
export function ready(p:Progress,lesson:Lesson){return p.stage==='reflection'&&lesson.items.every(i=>p.sort.placements[i.id]===i.destination)&&lesson.words.every(w=>p.match.connected.includes(w.id)&&Object.hasOwn(p.coverAttempts,w.id)&&Object.hasOwn(p.dictationAttempts,w.id))&&(!['ies','ves','irregular'].includes(lesson.ending)||!!p.build&&lesson.buildWords.every(w=>p.build!.completed.includes(w.id)))&&archeryReady(p,lesson)&&!!p.reflection.trim()&&p.date<=londonDate();}
export function finishPluralProgress(p:Progress,pool:readonly Word[],issuedLesson?:Lesson):Progress{if(p.finished)return p;const lesson=issuedLesson??compilePluralLesson(pool,p.ids,p.runId);if(!ready(p,lesson))throw Error('Complete every activity and reflection before finishing.');return{...p,finished:true,finishCount:1,revision:p.revision+1};}
export function reflectionModel(p:Progress,lesson:Lesson){const mistakes:NormalizedLessonReflectionMistake[]=[],sentenceComparisons:NormalizedLessonReflectionSentenceComparison[]=[];for(const w of lesson.words){const cover=p.coverAttempts[w.id];if(cover&&![w.word,...(w.acceptedSpellings??[])].includes(cover.trim().toLocaleLowerCase('en-GB')))mistakes.push({id:'cover:'+w.id,attempt:cover,correctSpelling:w.word,activityLabel:'Cover Check'});const attempt=p.dictationAttempts[w.id];if(attempt===undefined)continue;const result=analyseDictationSentence(w.sentence,attempt,w.targetPosition,w.acceptedSpellings);if(!result.targetCorrect)mistakes.push({id:'dictation:'+w.id,attempt:result.targetAttemptedToken??'',correctSpelling:w.word,activityLabel:'Dictation',sentenceComparison:{attempt,correct:w.sentence},...(result.targetEdit?.kind==='omission'?{kind:'omission' as const}:{})});const c=lessonReflectionSentenceComparison({id:w.id,attempt,correct:acceptedDictationSentence(w.sentence,attempt,w.targetPosition,w.acceptedSpellings)});if(c)sentenceComparisons.push(c);}return{mistakes,sentenceComparisons};}
export function pluralScore(p:Progress,pool:readonly Word[]){const l=compilePluralLesson(pool,p.ids,p.runId);return{guidedArcheryFirstPass:Object.values(p.archery[0].answers).filter(a=>a.correct).length,coverFirstCorrect:l.words.filter(w=>[w.word,...(w.acceptedSpellings??[])].includes(p.coverAttempts[w.id]?.trim().toLocaleLowerCase('en-GB'))).length,dictationTargetFirstCorrect:l.words.filter(w=>p.dictationAttempts[w.id]!==undefined&&analyseDictationSentence(w.sentence,p.dictationAttempts[w.id],w.targetPosition,w.acceptedSpellings).targetCorrect).length,total:l.words.length};}

export function pluralArcheryResults(p:Progress,lesson:Lesson){return lesson.choices.map(q=>{const answer=p.archery[0].answers[q.id],choice=q.choiceIds.indexOf(answer?.selectedChoiceId);return{id:q.id,base:lesson.words.find(w=>w.id===q.id)!.base.word,selected:choice<0?'':q.choices[choice],correct:answer?.correct??false,validAlternative:!answer?.correct&&!!q.choiceFeedback?.[choice<0?'':q.choices[choice]],plural:q.answer};});}
