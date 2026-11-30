"use client";
import { useEffect,useState } from 'react';
import { loadGreekRootSessionAction,persistGreekRootCheckpointAction,completeGreekRootLessonAction } from '@/app/learn/week/adle/greek-root-actions';
import { createGreekNativeSession } from '@/lib/adle/morphology/greek-root-native-session';
import type { CompiledGreekRootSnapshotV3 } from '@/lib/adle/morphology/greek-root-snapshot';
import { GreekRootGuidedLesson } from './greek-root-guided-lesson';
type Session=Awaited<ReturnType<typeof createGreekNativeSession>>;
type Props={assignmentId:string};
type LoadState={status:'loading'}|{status:'error'}|{status:'completed'}|{status:'ready';snapshot:CompiledGreekRootSnapshotV3;session:Session};
/** Native entry owns authenticated load/save. Finish is supplied by the atomic
 * server action; a local flag is never its completion authority. */
export function GreekRootNativeLesson(props:Props){return <NativeRun key={props.assignmentId} {...props}/>;}
function NativeRun(props:Props){
 const {assignmentId}=props;
 const [retry,setRetry]=useState(0),[loaded,setLoaded]=useState<LoadState>({status:'loading'});
 useEffect(()=>{
  let cancelled=false,ownedSession:Session|null=null;
  void (async()=>{
   try{
    const dto=await loadGreekRootSessionAction(assignmentId);
    if(cancelled)return;
    if(dto.checkpoint.completed){setLoaded({status:'completed'});return;}
    const candidate=await createGreekNativeSession({snapshot:dto.snapshot,assignmentId:dto.assignmentId,parentUserId:dto.parentUserId,read:dto.checkpoint,storage:window.localStorage,newRequestId:()=>crypto.randomUUID(),send:persistGreekRootCheckpointAction});
    ownedSession=candidate;
    if(cancelled){candidate.dispose();return;}
    // Child activity mount effects may immediately report their restored page.
    // Start only after ownership/load and cancellation checks, before rendering them.
    candidate.start();
    setLoaded({status:'ready',snapshot:dto.snapshot,session:candidate});
   }catch{if(!cancelled)setLoaded({status:'error'});}
  })();
  return ()=>{cancelled=true;ownedSession?.dispose();};
 },[assignmentId,retry]);
 if(loaded.status==='loading')return <p role="status">Opening your Greek word journey…</p>;
 if(loaded.status==='error')return <section className="brand-card rounded-2xl p-5" role="alert"><h2 className="font-bold">Your lesson could not be opened</h2><p>Your saved answers are kept. Close any other copy of this lesson, then try again.</p><button type="button" className="brand-primary-btn" onClick={()=>{setLoaded({status:'loading'});setRetry(n=>n+1);}}>Try again</button></section>;
 if(loaded.status==='completed')return <section className="greek-crown-finish"><div aria-hidden="true">♔</div><h2>You completed the Trial of Olympus!</h2><p>Your lesson is saved.</p></section>;
 return <GreekRootGuidedLesson snapshot={loaded.snapshot} session={loaded.session} onFinish={expectedStateVersion=>completeGreekRootLessonAction({assignmentId,snapshotFingerprint:loaded.snapshot.provenance.sourceFingerprint,expectedStateVersion})}/>;
}
