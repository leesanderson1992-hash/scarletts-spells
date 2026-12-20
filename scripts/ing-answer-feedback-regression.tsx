import * as React from "react";
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnswerFeedback } from '../components/adle/activities/shared/answer-feedback';
import { IngScrabble } from '../components/adle/activities/shared/ing-scrabble';
import { TransformTarget } from '../components/adle/activities/shared/split-handle';
import { CoverShutter } from '../components/adle/activities/shared/cover-shutter';
import { SentenceDictation } from '../components/adle/activities/shared/sentence-dictation';
// Match the standalone JSX runtime used by the existing rendering regressions.
Object.assign(globalThis,{React});
const hasResult=(markup:string,correct:boolean)=>{
  assert(markup.includes(`data-answer-feedback="${correct?'correct':'incorrect'}"`));
  assert(markup.includes(correct?'✓':'✕'));
  assert.equal(markup.includes('answer-feedback-sparkles'),correct);
};
assert.equal(renderToStaticMarkup(<AnswerFeedback enabled correct={null}/>),'');
assert.equal(renderToStaticMarkup(<AnswerFeedback correct/>),'');
for (const correct of [false,true]) {
  hasResult(renderToStaticMarkup(<AnswerFeedback enabled correct={correct}/>),correct);
  hasResult(renderToStaticMarkup(<CoverShutter word="having" splitPoints={[]} initialState="check" initialAttempt={correct?'having':'haveing'} feedbackIcons answerSounds/>),correct);
  hasResult(renderToStaticMarkup(<SentenceDictation mode="single_word_gap" word="having" sentence="We are having lunch." audioText="We are having lunch." value={correct?'having':'haveing'} checked stepLabel="Dictation" feedbackIcons answerSounds onValueChange={()=>{}} onCheck={()=>{}} onContinue={()=>{}}/>),correct);
  hasResult(renderToStaticMarkup(<TransformTarget transformation={{base:'have',stem:'hav',ending:'ing',result:'having',explanation:'Drop the final e.'}} question={{id:'rule',kind:'why',prompt:'Which rule?',options:[{id:'yes',text:'Drop e'},{id:'no',text:'Double'}],correctOptionId:'yes',explanation:'Drop e.'}} stepLabel="Cleaver" feedbackIcons initialProgress={{revealed:true,questionShown:true,selectedOptionId:correct?'yes':'no'}} onContinue={()=>{}}/>),correct);
}
hasResult(renderToStaticMarkup(<IngScrabble word={{canonicalWordId:'having',base:'have',word:'having'}} stepLabel="Scrabble" feedbackIcons initialComplete onComplete={()=>{}} onContinue={()=>{}}/>),true);
console.log('Answer feedback: right/wrong/null, saved Scrabble, Cover, dictation and rule-question states passed.');
