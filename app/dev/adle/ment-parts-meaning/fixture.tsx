"use client";
import { useState } from "react";
import { WordLabScene } from "@/components/adle/morphology/word-lab-scene";
import type { MorphologyLessonPayloadV1 } from "@/lib/adle/morphology/payload";
import { Discovery, morphologyDefinitionBuild } from "@/components/adle/morphology/morphology-guided-lesson";
import { DefinitionWordBuilder } from "@/components/adle/activities/shared/definition-word-builder";
export function MentPartsMeaningFixture({payload}:{payload:MorphologyLessonPayloadV1}) {
 const [word,setWord]=useState("complement"),[activity,setActivity]=useState("Watch"),[added,setAdded]=useState(false);
 const discovery=payload.activities.find(a=>a.type==="discovery")!;
 const builds=payload.activities.find(a=>a.type==="prefix_choice")!;
 const index=discovery.discoveryCards!.findIndex(c=>c.word===word);
 const buildIndex=builds.builds!.findIndex(b=>payload.words.lesson.find(w=>w.canonicalWordId===b.canonicalWordId)?.displayWord===word);
 const model=morphologyDefinitionBuild(payload,builds,buildIndex);
 return <main className="min-h-screen bg-slate-950 p-8 text-white"><p>Disposable activity verification. No learner records are changed.</p><nav className="my-6 flex gap-4">{["complement","supplement","enjoyment"].map(w=><button key={w} className="rounded bg-indigo-700 p-3" onClick={()=>{setWord(w);setAdded(false)}}>{w}</button>)}{["Watch","Build"].map(a=><button key={a} className="rounded bg-indigo-700 p-3" onClick={()=>{setActivity(a);setAdded(false)}}>{a}</button>)}</nav><h1 className="mb-6 text-xl">{word} · {activity}</h1><WordLabScene beat={payload.guide.beats.find(beat=>beat.activityId === (activity === "Watch" ? "discover" : "build-word")) ?? payload.guide.beats[0]} phase={activity === "Watch" ? 1 : 4} muted onMutedChange={()=>{}}>{activity==="Watch"?<Discovery key={word} payload={payload} index={index} muted addedPrefix={added} onAddPrefix={()=>setAdded(true)} onNext={()=>setActivity("Build")}/>:<DefinitionWordBuilder key={word} {...model} muted onContinue={()=>setActivity("Watch")}/>}</WordLabScene></main>;
}
