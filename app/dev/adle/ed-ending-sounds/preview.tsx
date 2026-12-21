'use client';
import {useState,useSyncExternalStore} from 'react';
import {EdSoundsGuidedLesson} from '@/components/adle/morphology/ed-sounds-guided-lesson';
import {edPreviewFixture} from '@/lib/adle/ed-sounds/preview-fixture';
import {edProgressValid,initialEdProgress,type EdProgressV1} from '@/lib/adle/ed-sounds/progress';
const KEY='adle:ed:development:v2';
const subscribe=()=>()=>undefined;
export function EdPreview(){
 const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
 const [lesson]=useState(()=>edPreviewFixture());
 const [progress,setProgress]=useState(()=>{if(typeof window!=='undefined')try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(edProgressValid(p,lesson))return p;}catch{}return initialEdProgress(lesson);});
 function save(p:EdProgressV1){localStorage.setItem(KEY,JSON.stringify(p));setProgress(p);}
 if(!mounted)return <p>Preparing the development preview…</p>;
 return <main className="adle-preview-config brand-page min-h-screen p-2"><details className="brand-card rounded-2xl p-3"><summary className="font-bold">Development preview</summary><p>Synthetic examples only. No learner records, schedules or rewards are written.</p></details><EdSoundsGuidedLesson key={lesson.assignmentKey} lesson={lesson} fixtureMode initialProgress={progress} onProgress={save} onCheckpoint={async p=>save(p)} onFinish={async p=>save(p)}/></main>;
}
