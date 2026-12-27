import {semanticJson} from '../inflection/semantic-json';
import {untimedProgressValid} from '../morphology/greek-activity-progress';
import {correctionPrompts,ready,type Lesson,type Progress} from './lesson';

export interface PluralProgressContext {lesson:Lesson;source:string;date:string}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const same=(a:unknown,b:unknown)=>semanticJson(a)===semanticJson(b);
const stageOrder=['teaching','activity:sort','activity:match','activity:archery','cover','dictation','reflection'];

/** Validate every answer against the frozen lesson, including claimed correctness. */
export function pluralProgressValid(value:unknown,context:PluralProgressContext):value is Progress {
 try {
  const p=value as Progress,l=context.lesson,ids=l.words.map(w=>w.id);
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
  const sortIds=l.items.map(i=>i.id),destination=(v:unknown)=>v==='singular'||v==='plural';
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
  const sorted=l.items.every(i=>p.sort.placements[i.id]===i.destination);
  const matched=l.words.every(w=>p.match.connected.includes(w.id));
  const archery=l.choices.every(q=>p.archery.some(a=>a.answers[q.id]?.correct))&&p.archery.at(-1)?.phase==='complete';
  const covered=l.words.every(w=>Object.hasOwn(p.coverAttempts,w.id));
  const dictated=l.words.every(w=>Object.hasOwn(p.dictationAttempts,w.id));
  const stage=stageOrder.indexOf(p.stage);
  if(stage>1&&!sorted||stage>2&&!matched||stage>3&&!archery||stage>4&&!covered||stage>5&&!dictated)return false;
  return !p.finished||ready(p,l);
 }catch{return false;}
}

/** Retries may advance, but never replace a first answer or reduce a miss count. */
export function pluralProgressTransitionValid(previous:unknown,next:unknown,context:PluralProgressContext):boolean {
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
 return previous.archery.every((round,pass)=>{
   const current=next.archery[pass];
   return !!current&&frozen(round.answers,current.answers)&&
     (round.phase==='ready'||same(round.roundOrder,current.roundOrder))&&
     current.roundIndex>=round.roundIndex&&(round.phase!=='complete'||same(round,current));
 });
}
