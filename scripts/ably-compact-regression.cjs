/* eslint-disable @typescript-eslint/no-require-imports -- Real client adapters with server-action stubs. */
const assert=require('node:assert/strict'),Module=require('node:module'),original=Module._load;
Module._load=function(name,...args){if(name==='server-only')return{};if(name.includes('/learn/week/adle/actions'))return{completeAdleLessonPartAction(){}};return original.call(this,name,...args)};
global.React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const {morphologyDefinitionBuild,morphologySplitHandleProps}=require('../components/adle/morphology/morphology-guided-lesson');
const {DefinitionWordBuilder}=require('../components/adle/activities/shared/definition-word-builder');
const {TeachingPages}=require('../components/adle/first-impression/teaching-pages');
const {ablySpellingEnding,ablyBuildTransformation}=require('../lib/adle/morphology/ably-activity-presentation');
const {morphologyActivitySplitPoints}=require('../lib/adle/morphology/ous-activity-presentation');
const {suffixCurriculumDefinition}=require('../lib/adle/morphology/suffix-curriculum');
const {suffixTeachingPresentation}=require('../lib/adle/morphology/suffix-teaching-presentation');
const {validateCanonicalActivityBinding}=require('../components/adle/activities/canonical-renderer-registry');
const {evaluateLessonCandidate}=require('../lib/teaching-dictionary-manager/lesson-candidate');
Module._load=original;
const skill='D4_MOR_SUFFIXES_ABLY_IBLY',definition=suffixCurriculumDefinition(skill);
assert.deepEqual([...definition.prerequisites],['D4_MOR_SUFFIXES_ABLE_IBLE']);assert.equal(definition.introductionExampleWords.length,4);assert.equal(definition.ruleGroups.length,2);
for(const [adjective,stem,form]of[['comfortable','comfort','ably'],['reliable','reli','ably'],['accessible','access','ibly'],['sensible','sens','ibly'],['adaptable','adapt','ably'],['incredible','incred','ibly']]){
 const result=adjective.slice(0,-1)+'y',word={canonicalWordId:result,displayWord:result,semanticBaseText:adjective,semanticBaseKind:'base',teachingBaseText:stem,affixPosition:'after',affixText:form,derivedMeaning:'Actual approved adverb meaning.',canonicalWordSum:`reviewed parts + ly → ${result}`,splitPoints:[stem.length],parts:[{role:'base',sourceText:stem,text:stem},{role:'suffix',sourceText:'ly',text:form}]};
 const activity={type:'prefix_choice',affixPosition:'after',assignmentBindings:['build'],builds:[{canonicalWordId:result,baseWord:stem,prefixChoices:['ably','ibly'].map(text=>({text,label:'-'+text,status:text===form?'target':'distractor',outcome:result}))}]};
 const payload={microSkillId:skill,words:{lesson:[word],anchor:word},activities:[activity]},before=JSON.stringify(payload),choice=ablySpellingEnding(word),model=morphologyDefinitionBuild(payload,activity,0);
 assert.equal(choice.ending,form);assert.equal(choice.base,adjective);assert.equal(model.baseWord,adjective);assert.equal(model.wordSum,`${adjective} + ly → ${result}`);assert.equal(model.resultingMeaning,word.derivedMeaning);
 assert.deepEqual(model.tiles.map(t=>t.text).sort(),['-ably','-ibly']);assert.equal(model.tiles.find(t=>t.id===model.expectedIds[0]).text,'-'+form);
 assert.deepEqual(model.baseTransformation,{base:adjective,stem:result,ending:'',result,explanation:'Replace the adjective’s final e with y to form the adverb.'});
 const split=morphologySplitHandleProps({microSkillId:skill,word,misses:0,correct:false,muted:true,continueLabel:'Continue',onMiss(){},onCorrect(){},onComplete(){}});
 assert.deepEqual(split.splitPoints,morphologyActivitySplitPoints(skill,word));assert.equal(result.slice(split.splitPoints[0]),form);assert(split.prompt.includes('-ably or -ibly'));assert(split.correctExplanation.includes(adjective));
 const html=renderToStaticMarkup(React.createElement(DefinitionWordBuilder,{...model,onContinue(){}}));assert(html.includes('Adjective'));assert(!html.includes('fixed-base'));assert(html.includes(adjective));
 const binding={id:'build',label:'Build',concept:'WORD_ASSEMBLY',mode:'definition_word_builder',contractVersion:1,createProps:()=>({...model,onContinue(){}})};assert.equal(validateCanonicalActivityBinding(binding),null);assert.equal(validateCanonicalActivityBinding({...binding,createProps:()=>({...model,onContinue(){},baseTransformation:{...model.baseTransformation,result:'invalid'}})}).code,'ADLE_ACTIVITY_INVALID_PAYLOAD');
 assert.equal(JSON.stringify(payload),before);assert.equal(ablySpellingEnding({...word,semanticBaseText:'gentle'}),null);assert.equal(ablyBuildTransformation({...word,parts:[{role:'base',sourceText:result,text:result}]}),null);
}
const pages={pages:[{id:'today-suffix',type:'teaching',title:definition.discoveryTitle,paragraphs:[definition.goal,...definition.introductionParagraphs],examples:[['comfort','comfortable','comfortably'],['predict','predictable','predictably'],['access','accessible','accessibly'],['sense','sensible','sensibly']].map(chain=>({text:chain.join(' → '),explanation:'Actual approved meaning.'}))},{id:'spelling-rules',type:'teaching',title:'Learn the spelling rules',paragraphs:[],examples:[],sections:definition.ruleGroups.map(group=>({heading:group.heading,paragraphs:[...group.paragraphs]}))}],meetWords:{words:[]}};
const display=suffixTeachingPresentation(skill,pages);assert.equal(display.pages[1].suffixRulesStacked,true);assert.equal(display.pages[0].suffixCompact,'discovery');const html=renderToStaticMarkup(React.createElement(TeachingPages,{config:display,onComplete(){}}));assert(html.includes('comfortably'));assert(html.includes('Adjective'));assert.equal((html.match(/suffix-example-card grid/g)||[]).length,4);
console.log('PASS: canonical adjective transfer, two ending choices, e-to-y display, shared Cleaver/Cover splits, four chain cards, stacked rules and unchanged snapshots.');

process.env.ADLE_SUFFIX_CURRICULUM_V2='enabled';
const parts=[['pre','prefix','pre','pre','before'],['dict','root','dict','dict','say'],['able','suffix','able','ab','able to be'],['ly','suffix','ly','ly','in a particular way']].map(([id,kind,sourceText,surfaceText,gloss],i,all)=>{const start=all.slice(0,i).reduce((n,p)=>n+p[3].length,0);return{id,kind,sourceText,surfaceText,gloss,displayRange:{start,end:start+surfaceText.length}}});
const rootTransfer={wordId:'predictably',displayWord:'predictably',skillKey:skill,senseId:'adverb',senseSet:{senses:[{id:'adverb',definition:'In a predictable way.',partOfSpeech:'adverb',pronunciationId:'uk',dictationSentence:'The story ended predictably.',dictationTargetTokenIndex:3}],pronunciations:[{id:'uk',ipa:'/prɪˈdɪk.tə.bli/',spokenSyllableCount:4,stressPattern:'unstressed-primary-unstressed-unstressed'}]},morphology:{analysisStatus:'approved',reviewStatus:'approved_for_first_exposure',parts,joins:parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:'none'})),wordSum:'pre + dict + able + ly → predictably'},familyLinks:[{sense_id:'adverb',family_key:'dict-family',component_part_id:'dict',relationship_kind:'derived'}]};
assert.equal(evaluateLessonCandidate(rootTransfer).status,'ready');
assert.notEqual(evaluateLessonCandidate({...rootTransfer,familyLinks:[]}).status,'ready');
const rootOnly=structuredClone(rootTransfer);rootOnly.senseSet.senses[0].partOfSpeech='root';assert.equal(evaluateLessonCandidate(rootOnly).status,'not_match');
console.log('PASS: bound-root adjective family retained for adverb transfer; missing family and support-only senses remain blocked.');
