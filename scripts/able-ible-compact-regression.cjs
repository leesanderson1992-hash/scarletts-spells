/* eslint-disable @typescript-eslint/no-require-imports -- Actual client adapters under a server-action stub. */
const assert = require('node:assert/strict');
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function(name, ...args) {
  if (name === 'server-only') return {};
  if (name.includes('/learn/week/adle/actions')) return { completeAdleLessonPartAction() {} };
  return originalLoad.call(this, name, ...args);
};
global.React = require('react');
const { morphologyDefinitionBuild } = require('../components/adle/morphology/morphology-guided-lesson');

const { ableIbleBuildTransformation, ableIbleSpellingRule } = require('../lib/adle/morphology/able-ible-activity-presentation');
const { suffixCurriculumDefinition } = require('../lib/adle/morphology/suffix-curriculum');
Module._load = originalLoad;
const { ableSpellingReferencesValid, ousSpellingReferencesValid } = require('../lib/teaching-dictionary-manager/suffix-spelling-reference-facts');
assert(ableSpellingReferencesValid([{wordId:'flex-id',senseId:'approved-adjective',displayWord:'flexible',definition:'Able to bend.'}]));
assert(!ableSpellingReferencesValid(undefined));
assert(!ableSpellingReferencesValid([{wordId:'flex-id',senseId:'',displayWord:'flexible',definition:'Able to bend.'}]));
assert(!ableSpellingReferencesValid([{wordId:'flex-id',senseId:'sense',displayWord:'invented',definition:'Able to bend.'}]));
assert(!ousSpellingReferencesValid([{wordId:'flex-id',senseId:'sense',displayWord:'flexible',definition:'Able to bend.'}]));
const skill = 'D4_MOR_SUFFIXES_ABLE_IBLE', definition = suffixCurriculumDefinition(skill);
assert.equal(definition.introductionExampleWords.length,4);
assert.equal(definition.ruleGroups.length,5);
assert(definition.ruleGroups[0].afterParagraphs[0].includes('digestible'));
assert.deepEqual([...definition.introductionExampleWords],['washable','breakable','accessible','digestible']);
for (const [base, stem, ending, explanation] of [
 ['stop','stopp','able','Double the final p'], ['fit','fitt','able','Double the final t'],
 ['rely','reli','able','Change the final y'], ['adore','ador','able','Drop the final silent e'],
 ['sense','sens','ible','Drop the final silent e'], ['notice','notice','able','Keep the final e'],
 ['respons','respons','ible','root respons'], ['comfort','comfort','able','base word comfort'],
]) {
 const result=stem+ending, word={ canonicalWordId:result, displayWord:result, semanticBaseText:base, semanticBaseKind:base==='respons'?'root':'base', teachingBaseText:stem, affixPosition:'after', affixText:ending, derivedMeaning:'Approved whole-word meaning.', canonicalWordSum:`${base} + ${ending} → ${result}`, parts:[{role:base==='respons'?'root':'base',sourceText:base,text:stem},{role:'suffix',sourceText:ending,text:ending}] };
 const activity={type:'prefix_choice',affixPosition:'after',assignmentBindings:['build'],builds:[{canonicalWordId:result,baseWord:stem,prefixChoices:['able','ible'].map(text=>({text,label:'-'+text,status:text===ending?'target':'distractor',outcome:result}))}]};
 const payload={microSkillId:skill,words:{lesson:[word],anchor:word},activities:[activity]}, frozen=JSON.stringify(payload);
 const model=morphologyDefinitionBuild(payload,activity,0);
 assert.equal(model.baseWord,base);
 assert.equal(model.wordSum,word.canonicalWordSum);
 assert.equal(model.resultingMeaning,word.derivedMeaning);
 assert(model.spellingRule.includes(explanation));
 assert.equal(model.tiles.find(t=>t.id===model.expectedIds[0]).text,'-'+ending);
 if(base!==stem) assert(model.baseTransformation);
 else assert.equal(model.baseTransformation,undefined);
 assert.equal(JSON.stringify(payload),frozen);
 const broken={...word,parts:[{role:'base',sourceText:result,text:result}]};
 assert.equal(ableIbleBuildTransformation(broken),null);
 assert.equal(ableIbleSpellingRule(broken),undefined);
}
console.log('PASS: compact ABLE/IBLE content; full source bases, canonical meanings and spelling changes; immutable snapshots.');

const { suffixImmediateBaseMeaning, suffixImmediateBaseLessonFacts } = require('../lib/teaching-dictionary-manager/suffix-immediate-base-facts');
const immediate = {wordId:'enjoy-id',displayWord:'enjoy',senseId:'review',familyKey:'joy-family',reviewedAt:'2026-12-07',senseSet:{senses:[{id:'review',partOfSpeech:'verb',definition:'To have fun.'}],pronunciations:[]}};
assert.deepEqual(suffixImmediateBaseMeaning(immediate),{text:'enjoy',meaning:'To have fun.'});
assert.equal(suffixImmediateBaseMeaning({...immediate,senseId:'unselected'}),undefined);
assert.equal(suffixImmediateBaseMeaning({...immediate,senseSet:{...immediate.senseSet,senses:[{id:'review',partOfSpeech:'noun',definition:'Joy.'}]}}),undefined);
assert.deepEqual(suffixImmediateBaseLessonFacts(immediate),suffixImmediateBaseLessonFacts({...immediate,reviewedAt:'2026-12-08'}));

const enjoyable = {canonicalWordId:'enjoyable',displayWord:'enjoyable',semanticBaseText:'enjoy',teachingBaseText:'enjoy',affixPosition:'after',affixText:'able',derivedMeaning:'Pleasant or fun to do.',canonicalWordSum:'en + joy + able → enjoyable',parts:[{role:'prefix',sourceText:'en',text:'en'},{role:'base',sourceText:'joy',text:'joy'},{role:'suffix',sourceText:'able',text:'able'}]};
const enjoyableActivity={type:'prefix_choice',affixPosition:'after',assignmentBindings:['build'],builds:[{canonicalWordId:'enjoyable',baseWord:'enjoy',prefixChoices:[{text:'able',label:'-able',status:'target',outcome:'enjoyable'}]}]};
const wholeBaseModel=morphologyDefinitionBuild({microSkillId:skill,words:{lesson:[enjoyable],anchor:enjoyable},activities:[enjoyableActivity]},enjoyableActivity,0);
assert.equal(wholeBaseModel.baseWord,'enjoy');
assert.equal(wholeBaseModel.wordSum,'enjoy + able → enjoyable');
assert.equal(enjoyable.canonicalWordSum,'en + joy + able → enjoyable');

const { suffixTeachingPresentation } = require('../lib/adle/morphology/suffix-teaching-presentation');
const { TeachingPages } = require('../components/adle/first-impression/teaching-pages');
const { renderToStaticMarkup } = require('react-dom/server');
const pages = {pages:[
 {id:'today-suffix',type:'teaching',title:'Discover the suffixes -able and -ible',paragraphs:[],examples:definition.introductionExampleWords.map(word=>({text:word,explanation:'Reviewed meaning.'}))},
 {id:'spelling-rules',type:'teaching',title:'Learn the spelling rules',paragraphs:[],examples:[],sections:definition.ruleGroups.map(group=>({heading:group.heading,paragraphs:[...group.paragraphs]}))}
],meetWords:{words:[]}};
const stacked=suffixTeachingPresentation(skill,pages);
assert.equal(stacked.pages[1].suffixRulesStacked,true);
assert.equal(stacked.pages[0].suffixRulesStacked,undefined);
assert.equal(suffixTeachingPresentation('D4_MOR_SUFFIXES_NESS',pages).pages[1].suffixRulesStacked,undefined);
const ruleHtml=renderToStaticMarkup(React.createElement(TeachingPages,{config:stacked,initialPageIndex:1,onComplete(){}}));
assert(ruleHtml.includes('data-suffix-stacked-rules="true"'));
assert.equal((ruleHtml.match(/data-suffix-rule="/g)||[]).length,5);
