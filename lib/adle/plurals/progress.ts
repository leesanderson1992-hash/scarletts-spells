import {validIngScrabbleBoard,ingScrabbleSpelling} from '../ing/scrabble';
import {semanticJson} from '../inflection/semantic-json';
import {untimedProgressValid} from '../morphology/greek-activity-progress';
import {archeryReady,correctionPrompts,ready,type Lesson,type Progress} from './lesson';

export interface PluralProgressContext {lesson:Lesson;source:string;date:string}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const same=(a:unknown,b:unknown)=>semanticJson(a)===semanticJson(b);
const stages=(l:Lesson)=>['teaching','activity:sort','activity:match',...((l.ending==='ies'||l.ending==='ves'||l.ending==='irregular')?['activity:build']:[]),'activity:archery','cover','dictation','reflection'];

/** Validate every answer against the frozen lesson, including claimed correctness. */
export function pluralProgressValid(value:unknown,context:PluralProgressContext):value is Progress {
 try {
  const p=value as Progress,l=context.lesson,stageOrder=stages(l),ids=l.words.map(w=>w.id);
  const map=(v:unknown,keys:string[],check:(v:unknown)=>boolean)=>record(v)&&Object.entries(v).every(([id,item])=>keys.includes(id)&&check(item));
  const text=(v:unknown)=>typeof v==='string'&&v.length<=2000;
  const count=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0;
  const index=(v:unknown)=>count(v)&&Number(v)<l.words.length;
  const idList=(v:unknown)=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(id=>ids.includes(id));
  if(!p||p.version!==1||p.runId!==l.runId||p.source!==context.source||p.date!==context.date||
    !same(p.ids,ids)||!stageOrder.includes(p.stage)||!count(p.page)||p.page>l.teaching.pages.length||
    !count(p.revision)||typeof p.finished!=='boolean'||![0,1].includes(p.finishCount)||
    p.finishCount!==Number(p.finished)||!index(p.coverIndex)||!index(p.dictationIndex)||
    !text(p.reflection)||!record(p.sort)||!record(p.match))return false;
  const sortIds=l.items.map(i=>i.id),destination=(v:unknown)=>v==='singular'||v==='plural'||l.ending==='irregular'&&v==='both';
  if(!map(p.sort.firstChoices,sortIds,destination)||!map(p.sort.placements,sortIds,destination)||
    !map(p.sort.misses,sortIds,count)||Object.entries(p.sort.placements).some(([id,v])=>
      v!==l.items.find(i=>i.id===id)?.destination||!Object.hasOwn(p.sort.firstChoices,id))||
    !idList(p.match.connected)||!map(p.match.misses,ids,count)||
    !map(p.coverAttempts,ids,v=>text(v)&&String(v).length<=100&&!!String(v).trim())||
    !map(p.coverStates,ids,v=>record(v)&&['look','cover','write','check'].includes(String(v.state))&&text(v.attempt)&&String(v.attempt).length<=100)||
    !map(p.drafts,ids,text)||!map(p.dictationAttempts,ids,v=>text(v)&&!!String(v).trim())||
    !Array.isArray(p.archery)||!p.archery.length||p.archery.length>1000||
    !count(p.archeryPass)||p.archeryPass!==p.archery.length-1)return false;
  for(let pass=0;pass<p.archery.length;pass++) {
    if(pass&&p.archery[pass-1].phase!=='complete')return false;
    const prompts=correctionPrompts(p,l,pass).map(q=>({...q,choices:q.choices.map((text,i)=>({id:q.choiceIds[i],text}))}));
    if(!untimedProgressValid(p.archery[pass],prompts))return false;
  }
  if((l.ending==='ies'||l.ending==='ves'||l.ending==='irregular')){
   const b=p.build,buildIds=l.buildWords.map(w=>w.id);
   if(!b||!count(b.index)||b.index>=buildIds.length||!Array.isArray(b.completed)||new Set(b.completed).size!==b.completed.length||b.completed.some(id=>!buildIds.includes(id))||!record(b.boards))return false;
   for(const [id,board]of Object.entries(b.boards)){const w=l.buildWords.find(w=>w.id===id);if(!w||!validIngScrabbleBoard(board,{canonicalWordId:w.wordId,base:w.base.word,word:w.word}))return false;}
   if(b.wrongAttempts!==undefined&&(!record(b.wrongAttempts)||Object.entries(b.wrongAttempts).some(([id,attempts])=>!buildIds.includes(id)||!Array.isArray(attempts)||attempts.length>2||attempts.some(a=>typeof a!=='string'||!a||a.length>100||[l.buildWords.find(w=>w.id===id)!.word,...(l.buildWords.find(w=>w.id===id)!.acceptedSpellings??[])].includes(a))||attempts.length===2&&!b.completed.includes(id))))return false;
   if(b.completed.some(id=>!b.boards[id]||ingScrabbleSpelling(b.boards[id])!==l.buildWords.find(w=>w.id===id)!.word)||l.buildWords.slice(0,b.index).some(w=>!b.completed.includes(w.id)))return false;
   if(stageOrder.indexOf(p.stage)>stageOrder.indexOf('activity:build')&&l.buildWords.some(w=>!b.completed.includes(w.id)))return false;
  }
  const sorted=l.items.every(i=>p.sort.placements[i.id]===i.destination);
  const matched=l.words.every(w=>p.match.connected.includes(w.id));
  const archery=archeryReady(p,l);
  const covered=l.words.every(w=>Object.hasOwn(p.coverAttempts,w.id));
  const dictated=l.words.every(w=>Object.hasOwn(p.dictationAttempts,w.id));
  const stage=stageOrder.indexOf(p.stage);
  if(stage>stageOrder.indexOf('activity:sort')&&!sorted||stage>stageOrder.indexOf('activity:match')&&!matched||stage>stageOrder.indexOf('activity:archery')&&!archery||stage>stageOrder.indexOf('cover')&&!covered||stage>stageOrder.indexOf('dictation')&&!dictated)return false;
  return !p.finished||ready(p,l);
 }catch{return false;}
}

/** Retries may advance, but never replace a first answer or reduce a miss count. */
export function pluralProgressTransitionValid(previous:unknown,next:unknown,context:PluralProgressContext):boolean {
 const stageOrder=stages(context.lesson);
 if(!pluralProgressValid(next,context))return false;
 if(previous===null||previous===undefined)return !next.finished;
 if(!pluralProgressValid(previous,context))return false;
 if(previous.finished)return same(previous,next);
 const frozen=(a:Record<string,unknown>,b:Record<string,unknown>)=>Object.entries(a).every(([id,v])=>same(v,b[id]));
 const increasing=(a:Record<string,number>,b:Record<string,number>)=>Object.entries(a).every(([id,n])=>(b[id]??0)>=n);
 if(stageOrder.indexOf(next.stage)<stageOrder.indexOf(previous.stage)||
   next.archeryPass<previous.archeryPass||next.coverIndex<previous.coverIndex||next.dictationIndex<previous.dictationIndex||
   !frozen(previous.sort.firstChoices,next.sort.firstChoices)||!frozen(previous.sort.placements,next.sort.placements)||
   !increasing(previous.sort.misses,next.sort.misses)||!increasing(previous.match.misses,next.match.misses)||
   previous.match.connected.some(id=>!next.match.connected.includes(id))||
   !frozen(previous.coverAttempts,next.coverAttempts)||!frozen(previous.dictationAttempts,next.dictationAttempts))return false;
 if((context.lesson.ending==='ies'||context.lesson.ending==='ves'||context.lesson.ending==='irregular')&&previous.build&&next.build&&Object.entries(previous.build.wrongAttempts??{}).some(([id,old])=>old.some((a,i)=>next.build!.wrongAttempts?.[id]?.[i]!==a)))return false;
 if((context.lesson.ending==='ies'||context.lesson.ending==='ves'||context.lesson.ending==='irregular')&&previous.build&&next.build&&previous.build.completed.some(id=>!same(previous.build!.wrongAttempts?.[id]??[],next.build!.wrongAttempts?.[id]??[])))return false;
 if((context.lesson.ending==='ies'||context.lesson.ending==='ves'||context.lesson.ending==='irregular')&&previous.build&&next.build&&(next.build.index<previous.build.index||previous.build.completed.some(id=>!next.build!.completed.includes(id)||!same(previous.build!.boards[id],next.build!.boards[id]))))return false;
 return previous.archery.every((round,pass)=>{
   const current=next.archery[pass];
   return !!current&&frozen(round.answers,current.answers)&&
     (round.phase==='ready'||same(round.roundOrder,current.roundOrder))&&
     current.roundIndex>=round.roundIndex&&(round.phase!=='complete'||same(round,current));
 });
}
