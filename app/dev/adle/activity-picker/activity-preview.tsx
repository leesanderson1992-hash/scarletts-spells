"use client";
import { useState } from "react";
import { VisualConvergenceCandidatePreview } from "@/app/admin/adle/activity-catalogue/visual-convergence-candidates";
import type { VisualFixtureState } from "@/lib/adle/activity-visual-convergence";
import { ModeFixture } from "../template-menu/comparative-mode-previews";
import { COMPARATIVE_MICRO_SKILLS } from "@/lib/adle/inflection/contracts";
import { EdSoundsGuidedLesson } from "@/components/adle/morphology/ed-sounds-guided-lesson";
import { edPreviewFixture } from "@/lib/adle/ed-sounds/preview-fixture";
import { initialEdProgress } from "@/lib/adle/ed-sounds/progress";
import { BalloonPop } from "@/components/adle/activities/balloon-pop";
import { MeaningConnectionActivity } from "@/components/adle/morphology/meaning-connection-activity";
import { SentenceDictation } from "@/components/adle/activities/shared/sentence-dictation";
import { SpellingTransformationReveal } from "@/components/adle/activities/shared/spelling-transformation-reveal";
import { GuidedActivity } from "@/components/adle/activities/guided-activity";
import { CoverShutter } from "@/components/adle/activities/shared/cover-shutter";
import { SplitHandle } from "@/components/adle/activities/shared/split-handle";
import type { PickerEntry } from "./inventory";

export function ActivityPreview({ entry,state }: { entry:PickerEntry;state:VisualFixtureState }) {
  const [value,setValue]=useState(''),[values,setValues]=useState<[string,string]>(['','']),[checked,setChecked]=useState(false),[done,setDone]=useState(false),[misses,setMisses]=useState(0),[cuts,setCuts]=useState<number[]>([]);
  const [ed]=useState(edPreviewFixture);
  const complete=()=>setDone(true);
  if(done)return <p role="status" className="rounded-2xl bg-emerald-50 p-6 text-emerald-950">Preview completed. Use Restart preview to try again. No learner result was saved.</p>;
  if(entry.href)return <div><p className="mb-3 text-sm">This variant is shown in its complete lesson. Use the lesson controls to reach and try the activity.</p><iframe title={`${entry.name} interactive preview`} src={entry.href} className="h-[820px] w-full rounded-2xl border border-slate-300 bg-white" /></div>;
  if(entry.special?.startsWith('ed-')){const progress=initialEdProgress(ed);progress.stageId=entry.special==='ed-rocket'?'activity:rocket':entry.special==='ed-balloons'?'activity:balloons':'activity:cleaver';return <EdSoundsGuidedLesson lesson={ed} fixtureMode initialProgress={progress} onCheckpoint={async()=>{}} onFinish={async()=>complete()} />;}
  if(entry.special==='balloons'||entry.special==='archery')return <BalloonPop appearance={entry.special==='archery'?'archery':'balloons'} untimed={entry.special==='archery'} muted words={[{word:'kind',feedbackReason:'Kind means caring and helpful.'},{word:'unkind',feedbackReason:'Unkind means not kind.'}]} prompts={[{sentence:'It is ___ to leave someone out.',answer:'unkind',choices:['kind','unkind']}]} initialBest={0} onFinish={score=>score} onContinue={complete}/>;
  if(entry.special==='discus')return <MeaningConnectionActivity appearance="discus" title="Discus Throw" targets={[{canonicalWordId:'preview-telephone',word:'telephone',definition:'A device used to speak to someone far away.'},{canonicalWordId:'preview-telescope',word:'telescope',definition:'An instrument used to see faraway objects.'}]} muted onComplete={complete}/>;
  if(entry.special?.startsWith('comparison-')||entry.special==='paired_word_gaps')return <ModeFixture skill={COMPARATIVE_MICRO_SKILLS[0]} mode={entry.special==='paired_word_gaps'?'paired_word_gaps':entry.special==='comparison-transform_target'?'transform_target':'sentence_suffix'}/>;
  if(entry.special==='two_word_gaps')return <SentenceDictation mode="two_word_gaps" segments={['The ',' stopped beside the ','.']} targets={['car','school']} values={values} checked={checked} stepLabel="Two-word Dictation preview" muted onValuesChange={setValues} onCheck={()=>setChecked(true)} onContinue={complete}/>;
  if(entry.special==='single_word_gap')return <SentenceDictation mode="single_word_gap" word="unkind" sentence="It is unkind to leave someone out." audioText="It is unkind to leave someone out." value={value} checked={checked} stepLabel="One-word Dictation preview" muted onValueChange={setValue} onCheck={()=>setChecked(true)} onContinue={complete}/>;
  if(entry.special==='transformation')return <SpellingTransformationReveal surfaceText="happi" sourceText="happy" explanation="The final y changes to i before this ending." muted onContinue={complete}/>;
  if(entry.special==='memory')return <GuidedActivity item={{id:'picker-memory',sourceEntityId:'picker-memory',sectionKey:'guided_practice',templateKey:'MEMORY_CUE',position:0,status:'preview',targetWord:'necessary',canonicalWordId:'preview-necessary',microSkillKey:null,adleLearningItemRef:null,promptData:{childFacingCopy:'Make a memory cue to help remember this word.'}}} variant={entry.mode==='historical_free_response'?'historical_free_response':'memory_cue'} value={value} onChange={setValue}/>;
  if(entry.concept==='CLEAVER'&&['find_boundaries','isolate_component'].includes(entry.mode))return <SplitHandle word="replayed" splitPoints={[2,6]} components={['re','play','ed']} selectedBoundaries={cuts} isolatedComponentIndex={entry.mode==='isolate_component'?1:undefined} misses={misses} correct={checked} muted onSelectedBoundariesChange={setCuts} onMiss={()=>setMisses(n=>n+1)} onCorrect={()=>setChecked(true)} onContinue={complete}/>;
  if(entry.concept==='COVER_CHECK')return <CoverShutter word="unkind" splitPoints={entry.mode==='whole_word'?[]:[2]} components={entry.mode==='whole_word'?undefined:['un','kind']} muted closePolicy={entry.mode==='ratio_close_policy'?{kind:'track_ratio',threshold:0.8}:undefined} onComplete={()=>{}} onContinue={complete}/>;
  if(entry.concept==='DICTATION')return <SentenceDictation audioText="It was unkind to leave someone out." correctSentence="It was unkind to leave someone out." feedbackTargetTokenIndex={entry.mode==='whole_sentence'?undefined:2} value={value} checked={checked} stepLabel="Sentence Dictation preview" muted onValueChange={setValue} onCheck={()=>setChecked(true)} onContinue={complete}/>;
  if(entry.group&&entry.candidate)return <VisualConvergenceCandidatePreview groupId={entry.group} candidateId={entry.candidate} state={state}/>;
  return <p className="rounded-2xl bg-amber-50 p-5 text-amber-950">This is a catalogue or compatibility reference without a standalone selectable activity preview. Its shared successor or complete lesson is listed separately.</p>;
}
