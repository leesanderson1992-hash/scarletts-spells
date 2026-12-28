'use client';
import {useMemo,useRef,useState} from 'react';
import {PluralsGuidedLessonView,type PluralProgressUpdate} from './plurals-guided-lesson';
import {nativePluralActivityLesson,type NativePluralLessonV1} from '@/lib/adle/plurals/native-lesson';
import {initialPluralProgress,finishPluralProgress,type Progress} from '@/lib/adle/plurals/lesson';
import {pluralProgressValid,pluralProgressTransitionValid} from '@/lib/adle/plurals/progress';

export function PluralsNativeLesson(props:{lesson:NativePluralLessonV1;initialProgress?:Progress;onProgress?:(p:Progress)=>void;onCheckpoint?:(p:Progress)=>Promise<void>;onFinish:(p:Progress)=>Promise<void>}){
 const l=props.lesson,lesson=useMemo(()=>nativePluralActivityLesson(l),[l]);
 const context=useMemo(()=>({lesson,source:l.contentFingerprint,date:l.practiceDate}),[l.contentFingerprint,l.practiceDate,lesson]);
 const [p,setP]=useState(()=>props.initialProgress&&pluralProgressValid(props.initialProgress,context)?props.initialProgress:initialPluralProgress(lesson.words,lesson.words.map(w=>w.id),l.assignmentKey,l.contentFingerprint,l.practiceDate));
 const current=useRef(p),finishing=useRef(false),[pending,setPending]=useState(false),[error,setError]=useState(''),[muted,setMuted]=useState(false);
 function proposed(update:PluralProgressUpdate){const prior=current.current,next=update(prior);if(!pluralProgressTransitionValid(prior,next,context))throw Error('Your saved first answers must be kept. Reload this lesson to resume.');return next;}
 function mutate(update:PluralProgressUpdate){try{const next=proposed(update);if(JSON.stringify(next)===JSON.stringify(current.current))return;current.current=next;setP(next);props.onProgress?.(next);setError('');}catch(e){setError(e instanceof Error?e.message:'Your progress could not be updated.');}}
 async function checkpoint(update:PluralProgressUpdate){try{const next=proposed(update);
  // Freeze the first answer locally while the component waits for durable save.
  // Never replace newer local input when an older network response returns.
  current.current=next;setP(next);await props.onCheckpoint?.(next);setError('');
 }catch(e){setError(e instanceof Error?e.message:'Your answers are kept. Please retry saving.');throw e;}}
 async function finish(){if(finishing.current)return;finishing.current=true;setPending(true);setError('');try{
  const prior=current.current,next={...finishPluralProgress(prior,lesson.words,lesson),revision:prior.revision};
  if(!pluralProgressTransitionValid(prior,next,context))throw Error('Complete each activity and reflection before finishing.');
  await props.onFinish(next);current.current=next;setP(next);
 }catch(e){finishing.current=false;setError(e instanceof Error?e.message:'Your answers are kept. Please try Finish again.');}finally{setPending(false);}}
 return <div className="plurals-native-viewport"><PluralsGuidedLessonView p={p} lesson={lesson} mutate={mutate} checkpoint={checkpoint} finish={finish} pending={pending} error={error} muted={muted} setMuted={setMuted} getProgress={()=>current.current}/></div>;
}
