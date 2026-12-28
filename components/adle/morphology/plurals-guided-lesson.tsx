"use client";
import {useRef,type ReactNode} from 'react';
import {FirstImpressionLesson,type FirstImpressionStageId} from '@/components/adle/first-impression/first-impression-lesson';
import {IngScrabble} from '@/components/adle/activities/shared/ing-scrabble';
import {BinSort} from '@/components/adle/activities/shared/bin-sort';
import {WordPairConnectionActivity} from '@/components/adle/morphology/meaning-connection-activity';
import {BalloonPop} from '@/components/adle/activities/balloon-pop';
import {CoverShutter} from '@/components/adle/activities/shared/cover-shutter';
import {SentenceDictation} from '@/components/adle/activities/shared/sentence-dictation';
import {LessonReflection} from '@/components/adle/activities/lesson-reflection';
import {HearWordButton} from '@/components/adle/activities/shared/authored-audio';
import {type UntimedRoundProgress} from '@/lib/adle/morphology/greek-activity-progress';
import {pluralArcheryResults,reflectionModel,type Lesson,type Progress} from '@/lib/adle/plurals/lesson';
import '@/components/adle/morphology/greek-root-preview.css';
import './plurals-guided-lesson.css';

const ARCHERY_GUIDE={
 cue:'Check the ending: s · sh · ch · x · z',
 say:'For these regular nouns, keep the whole singular word and add s.\n\nAn apostrophe does not make a noun plural.',
 narration:'Check the ending: S, S H, C H, X, or Z. For these regular nouns, keep the whole singular word and add S. An apostrophe does not make a noun plural.',
};


export type PluralProgressUpdate=(state:Progress)=>Progress;
export function PluralsGuidedLessonView({p,lesson,mutate,checkpoint,finish,pending,error,muted,setMuted,settings,finishedPanel}:{
 p:Progress;lesson:Lesson;mutate:(update:PluralProgressUpdate)=>void;
 checkpoint?:(update:PluralProgressUpdate)=>Promise<void>;finish:()=>Promise<void>;
 pending:boolean;error:string;muted:boolean;setMuted:(value:boolean)=>void;
 getProgress:()=>Progress;settings?:ReactNode;finishedPanel?:ReactNode;
}){
 const ies=lesson.ending==='ies';
 const buildWord=lesson.buildWords[p.build?.index??0];
 const es=lesson.words.every(w=>w.word===w.base.word+'es');
 const guide=ies?{cue:'Rewind, inspect, transform!',say:'Look one letter before the final Y. After a consonant, change Y to I and add ES.',narration:'Look one letter before the final Y. After a consonant, change Y to I and add E S.'}:es?{cue:'Check the ending: s · ss · sh · ch · x · z',say:'For these nouns, keep the whole singular word and add es.\n\nListen for the extra syllable; check the letters in the base.',narration:'Check the ending. For these nouns, keep the whole singular word and add E S. Listen for the extra syllable; check the letters in the base.'}:ARCHERY_GUIDE;
 const advancing=useRef(false);
 async function completeActivity(navigation:{complete:()=>void}){if(advancing.current)return;advancing.current=true;try{if(checkpoint)await checkpoint(s=>s);navigation.complete();}catch{/* The native controller retains progress and displays the save error. */}finally{advancing.current=false;}}
 const commit=(update:PluralProgressUpdate)=>checkpoint?checkpoint(update):Promise.resolve(mutate(update));
 const cover=lesson.words[p.coverIndex],dictation=lesson.words[p.dictationIndex],prompts=lesson.choices,reflection=reflectionModel(p,lesson);
 const archeryResults=pluralArcheryResults(p,lesson);
 function advance(stage:FirstImpressionStageId){mutate(s=>({...s,stage}));}
 function nextCover(){mutate(s=>s.coverIndex+1<lesson!.words.length?{...s,coverIndex:s.coverIndex+1}:s);}
 function archeryUpdate(value:UntimedRoundProgress):PluralProgressUpdate{const pass=0;return s=>{if(s.archeryPass!==pass)return s;const previous=s.archery[pass];if(previous.roundIndex>value.roundIndex||Object.entries(previous.answers).some(([id,a])=>JSON.stringify(a)!==JSON.stringify(value.answers[id]))||previous.phase!=='ready'&&JSON.stringify(previous.roundOrder)!==JSON.stringify(value.roundOrder))return s;return{...s,archery:s.archery.map((a,i)=>i===pass?value:a)};};}
 return <main className="plurals-preview min-w-0 max-w-full overflow-x-clip" data-plural-ending={ies?'ies':es?'es':'s'}>
  {settings}
  {error&&<p role="alert" className="mx-3 rounded-xl bg-rose-100 p-4 text-rose-950">{error}</p>}
  {p.finished?<>{finishedPanel??<section className="brand-card mx-auto my-10 grid max-w-2xl gap-5 rounded-3xl p-8 text-center" data-plurals-finished><h1 className="text-3xl font-black">Lesson complete</h1><p>Your lesson has been saved.</p></section>}</>:
  <FirstImpressionLesson key={p.runId} teaching={lesson.teaching} initialStageId={p.stage} initialTeachingPageIndex={p.page} onTeachingPageChange={page=>mutate(s=>({...s,page}))} onStageChange={advance} persistentNavigation
   sceneClassName="plurals-lesson" scene={{beat:{id:'plurals:'+p.stage,activityId:p.stage,state:p.stage==='reflection'?'reflect':'invite',say:'',goal:'Recognise and spell regular plural nouns.',waitFor:'the next step',onComplete:'continue'},muted,onMutedChange:setMuted,guideName:'Word Explorer',silent:p.stage==='cover'||p.stage==='dictation'}}
   activities={[
    {id:'sort',type:'meaning_sort',label:'Singular or plural?',render:navigation=><BinSort items={lesson.items} bins={[{id:'singular',label:'Singular',description:'one'},{id:'plural',label:'Plural',description:'more than one'}]} title="Singular or plural?" instruction="Drag each word into a bin, or tap its bin." muted={muted} showChoiceFeedback initialProgress={p.sort} onProgress={sort=>mutate(s=>({...s,sort:{placements:{...s.sort.placements,...sort.placements},firstChoices:{...sort.firstChoices,...s.sort.firstChoices},misses:Object.fromEntries([...new Set([...Object.keys(s.sort.misses),...Object.keys(sort.misses)])].map(id=>[id,Math.max(s.sort.misses[id]??0,sort.misses[id]??0)]))}}))} incorrectMessage="Look again. Does this word name one or more than one?" completionCopy={{title:'You sorted singular and plural nouns',continueLabel:'Match the pairs'}} onContinue={()=>void completeActivity(navigation)}/>},
    {id:'match',type:'meaning_match',label:'Match the pairs',render:navigation=><WordPairConnectionActivity pairs={lesson.pairs} shuffleSeed={p.runId} title="Match singular to plural" eyebrow="Find the pair" instruction="Choose a singular noun, then its plural." wrongFeedback={ies?'Go back to the singular. Change its final Y to I and add ES.':`Look for the same complete base word with ${es?'es':'s'} added.`} continueLabel={ies?'Continue to Scrabble':'Continue to Archery'} muted={muted} feedbackIcons initialConnected={p.match.connected} initialMisses={p.match.misses} onProgress={match=>mutate(s=>({...s,match:{connected:[...new Set([...s.match.connected,...match.connected])],misses:Object.fromEntries([...new Set([...Object.keys(s.match.misses),...Object.keys(match.misses)])].map(id=>[id,Math.max(s.match.misses[id]??0,match.misses[id]??0)]))}}))} onComplete={()=>void completeActivity(navigation)}/>},
    ...(ies?[{id:'build',type:'word_build',label:'Build the plural',sceneClassName:'plurals-scrabble',render:(navigation:{complete:()=>void})=><IngScrabble key={buildWord.id} wordKind="plural_ies" word={{canonicalWordId:buildWord.wordId,word:buildWord.word,base:buildWord.base.word,microSkillKey:'D4_INF_PLURALS_IES'}} stepLabel={`Build ${p.build!.index+1} of ${lesson.buildWords.length}`} muted={muted} feedbackIcons initialBoard={p.build!.boards[buildWord.id]} initialComplete={p.build!.completed.includes(buildWord.id)} onProgress={board=>mutate(s=>({...s,build:{...s.build!,boards:{...s.build!.boards,[buildWord.id]:board}}}))} onComplete={board=>mutate(s=>({...s,build:{...s.build!,boards:{...s.build!.boards,[buildWord.id]:board},completed:[...new Set([...s.build!.completed,buildWord.id])]}}))} onContinue={()=>p.build!.index+1<lesson.buildWords.length?void commit(s=>({...s,build:{...s.build!,index:s.build!.index+1}})):void completeActivity(navigation)}/>}]:[]),
    {id:'archery',type:'word_build',label:'Untimed Archery',guide:guide,sceneClassName:'plurals-archery',render:navigation=><div className="grid gap-3"><BalloonPop key={p.runId+':0'} appearance="archery" untimed correctFeedbackMs={400} incorrectFeedbackMs={400} muted={muted} words={lesson.words.map(w=>({word:w.word,feedbackReason:ies?`Change the final y in ${w.base.word} to i and add es.`:es?`Keep ${w.base.word} and add es. The extra syllable is spelt es, not iz.`:`Keep ${w.base.word} and add s. An apostrophe does not make this noun plural.`}))} prompts={prompts} initialBest={0} roundProgress={{contentId:p.runId+':0',initialProgress:p.archery[0],onProgress:value=>mutate(archeryUpdate(value)),onCheckpoint:async value=>checkpoint?await checkpoint(archeryUpdate(value)):mutate(archeryUpdate(value))}} onFinish={score=>score} completionSummary={<section className="plural-archery-results" aria-label="Archery results"><h3>Your answers</h3><table><thead><tr><th>Singular</th><th>Your choice</th><th>Result</th><th>Correct plural</th></tr></thead><tbody>{archeryResults.map(row=><tr key={row.id} data-result={row.correct?'right':'wrong'}><td>{row.base}</td><td>{row.selected}</td><td><span aria-hidden="true">{row.correct?'✓':'✕'}</span> {row.correct?'Right':'Wrong'}</td><td><strong>{row.plural}</strong></td></tr>)}</tbody></table></section>} onContinue={()=>void completeActivity(navigation)}/></div>}
   ]}
   renderCover={navigation=><div className="grid gap-3"><div className="flex justify-center"><HearWordButton word={cover.word} selection={{senseId:cover.senseId,ipa:cover.ipa}} fallbackPronunciation={{word:cover.word,ipa:cover.ipa}} muted={muted}/></div><CoverShutter key={cover.id} word={cover.word} splitPoints={[]} stepLabel={`Cover Check ${p.coverIndex+1} of ${lesson.words.length}`} muted={muted} feedbackIcons answerSounds initialState={p.coverStates[cover.id]?.state} initialAttempt={p.coverStates[cover.id]?.attempt} onStateChange={(state,attempt)=>mutate(s=>({...s,coverStates:{...s.coverStates,[cover.id]:{state,attempt}}}))} onCovered={()=>mutate(s=>({...s,coverStates:{...s.coverStates,[cover.id]:{state:'write',attempt:''}}}))} onComplete={attempt=>commit(s=>Object.hasOwn(s.coverAttempts,cover.id)?s:{...s,coverAttempts:{...s.coverAttempts,[cover.id]:attempt},coverStates:{...s.coverStates,[cover.id]:{state:'check',attempt}}})} onContinue={()=>p.coverIndex+1<lesson.words.length?nextCover():void completeActivity(navigation)}/></div>}
   renderDictation={navigation=><SentenceDictation key={dictation.id} stepLabel={`Sentence ${p.dictationIndex+1} of ${lesson.words.length}`} audioText={dictation.sentence} correctSentence={dictation.sentence} feedbackIcons feedbackTargetTokenIndex={dictation.targetPosition} muted={muted} value={p.dictationAttempts[dictation.id]??p.drafts[dictation.id]??''} checked={Object.hasOwn(p.dictationAttempts,dictation.id)} onValueChange={value=>mutate(s=>({...s,drafts:{...s.drafts,[dictation.id]:value}}))} onCheck={()=>commit(s=>Object.hasOwn(s.dictationAttempts,dictation.id)?s:{...s,dictationAttempts:{...s.dictationAttempts,[dictation.id]:s.drafts[dictation.id]??''}})} onContinue={()=>p.dictationIndex+1<lesson.words.length?mutate(s=>({...s,dictationIndex:s.dictationIndex+1})):void completeActivity(navigation)}/>}
   renderReflection={()=><LessonReflection mistakes={reflection.mistakes} sentenceComparisons={reflection.sentenceComparisons} highlightDifferences autoFocus={false} prompt="What will help you remember how to make these nouns plural?" responseHelpText={null} response={p.reflection} onResponseChange={reflection=>mutate(s=>({...s,reflection}))} onComplete={()=>void finish()} completionLabel="Finish lesson" pending={pending}/>}
  />}
 </main>;
}
