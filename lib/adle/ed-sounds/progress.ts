import type { FirstImpressionStageId } from '@/components/adle/first-impression/first-impression-lesson';
import type { EdLessonV1 } from './lesson';
import { edSpellingQuestions } from './lesson';
import { semanticJson } from '../inflection/semantic-json';
import { soundBalloonRoundsValid, type SoundBalloonRound } from './balloons';
export interface EdProgressV1 {
  schemaVersion:1;assignmentKey:string;stageId:FirstImpressionStageId;teachingPageIndex:number;
  cleaverIndex:number;cleaverProgress:Record<string,{revealed:boolean;questionShown:boolean;selectedOptionId:string|null;firstSelectedOptionId:string|null;splitMisses?:number}>;
  balloonRounds:readonly SoundBalloonRound[];
  rocketIndex:number;rocketChoices:Record<string,string>;rocketFirstChoices:Record<string,string>;
  coverIndex:number;coverProgress:Record<string,{state:'look'|'cover'|'write'|'check';attempt:string}>;coverAttempts:Record<string,string>;
  dictationIndex:number;dictationValues:Record<string,string>;dictationChecked:string[];
  reflection:string;finished:boolean;
}
export function initialEdProgress(l:EdLessonV1):EdProgressV1{return {schemaVersion:1,assignmentKey:l.assignmentKey,stageId:'teaching',teachingPageIndex:0,cleaverIndex:0,cleaverProgress:{},balloonRounds:[],rocketIndex:0,rocketChoices:{},rocketFirstChoices:{},coverIndex:0,coverProgress:{},coverAttempts:{},dictationIndex:0,dictationValues:{},dictationChecked:[],reflection:'',finished:false};}
export function edProgressValid(value:unknown,l:EdLessonV1):value is EdProgressV1{
 try{const p=value as EdProgressV1,ids=new Set(l.words.map(w=>w.canonicalWordId)),questions=edSpellingQuestions(l),records=(v:unknown)=>!!v&&typeof v==='object'&&!Array.isArray(v);
 if(!p||p.schemaVersion!==1||p.assignmentKey!==l.assignmentKey||!['teaching','activity:cleaver','activity:balloons','activity:rocket','cover','dictation','reflection'].includes(p.stageId)
  ||!Number.isInteger(p.teachingPageIndex)||p.teachingPageIndex<0||p.teachingPageIndex>3
  ||[p.cleaverIndex,p.coverIndex,p.dictationIndex].some(n=>!Number.isInteger(n)||n<0||n>=l.words.length)
  ||!Number.isInteger(p.rocketIndex)||p.rocketIndex<0||p.rocketIndex>=questions.length
  ||!Array.isArray(p.balloonRounds)||!soundBalloonRoundsValid(p.balloonRounds,l.balloonPool.map(w=>({id:w.canonicalWordId,word:w.word,sound:w.sound})))
  ||!records(p.cleaverProgress)||Object.entries(p.cleaverProgress).some(([id,s])=>!ids.has(id)||!s||typeof s.revealed!=='boolean'||typeof s.questionShown!=='boolean'||(s.questionShown&&!s.revealed)||![null,'past_tense','past_participle','adjective','plural'].includes(s.selectedOptionId)||![null,'past_tense','past_participle','adjective','plural'].includes(s.firstSelectedOptionId)||(s.selectedOptionId!==null&&s.firstSelectedOptionId===null))
  ||!records(p.coverProgress)||Object.entries(p.coverProgress).some(([id,s])=>!ids.has(id)||!s||!['look','cover','write','check'].includes(s.state)||typeof s.attempt!=='string'||s.attempt.length>100)
  ||!records(p.coverAttempts)||Object.entries(p.coverAttempts).some(([id,a])=>!ids.has(id)||typeof a!=='string'||!a.trim()||a.length>100)
  ||!records(p.dictationValues)||Object.entries(p.dictationValues).some(([id,a])=>!ids.has(id)||typeof a!=='string'||a.length>2000)
  ||!Array.isArray(p.dictationChecked)||new Set(p.dictationChecked).size!==p.dictationChecked.length||p.dictationChecked.some(id=>!ids.has(id)||!p.dictationValues[id]?.trim())
  ||[p.rocketChoices,p.rocketFirstChoices].some(v=>!records(v)||Object.entries(v).some(([id,a])=>!questions.some(q=>q.id===id&&q.options.some(o=>o.id===a))))
  ||typeof p.reflection!=='string'||p.reflection.length>2000||typeof p.finished!=='boolean')return false;
 return !p.finished||(p.stageId==='reflection'&&!!p.reflection.trim()&&p.balloonRounds.length===3&&questions.every(q=>p.rocketChoices[q.id]===q.answer&&!!p.rocketFirstChoices[q.id])&&l.words.every(w=>p.cleaverProgress[w.canonicalWordId]?.revealed&&p.cleaverProgress[w.canonicalWordId]?.questionShown&&p.cleaverProgress[w.canonicalWordId]?.selectedOptionId===w.grammaticalFunction&&p.coverAttempts[w.canonicalWordId]&&p.dictationChecked.includes(w.canonicalWordId)));
 }catch{return false;}
}
export function edProgressTransitionValid(previous:unknown,next:unknown,l:EdLessonV1){if(!edProgressValid(next,l))return false;if(previous==null)return true;if(!edProgressValid(previous,l))return false;if(previous.finished)return semanticJson(previous)===semanticJson(next);
 return Object.entries(previous.coverAttempts).every(([id,a])=>next.coverAttempts[id]===a)&&previous.dictationChecked.every(id=>next.dictationChecked.includes(id)&&next.dictationValues[id]===previous.dictationValues[id])
 &&Object.entries(previous.rocketFirstChoices).every(([id,a])=>next.rocketFirstChoices[id]===a)&&Object.entries(previous.rocketChoices).every(([id,a])=>a!==edSpellingQuestions(l).find(q=>q.id===id)?.answer||next.rocketChoices[id]===a)
 &&Object.entries(previous.cleaverProgress).every(([id,s])=>{const nextState=next.cleaverProgress[id];return !!nextState&&(!s.revealed||nextState.revealed)&&(!s.questionShown||nextState.questionShown)&&(s.selectedOptionId!==l.words.find(w=>w.canonicalWordId===id)?.grammaticalFunction||nextState.selectedOptionId===s.selectedOptionId)&&(s.firstSelectedOptionId===null||nextState.firstSelectedOptionId===s.firstSelectedOptionId)&&(nextState.splitMisses??0)>=(s.splitMisses??0);})
 &&previous.balloonRounds.every((r,i)=>semanticJson(r)===semanticJson(next.balloonRounds[i]));}
