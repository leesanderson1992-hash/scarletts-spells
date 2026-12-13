/* eslint-disable @typescript-eslint/no-require-imports -- Exercise the actual learner Build model. */
const assert=require('node:assert/strict'),Module=require('node:module'),old=Module._load;
Module._load=function(n,...args){if(n==='server-only')return{};if(n.includes('/learn/week/adle/actions'))return{completeAdleLessonPartAction(){}};return old.call(this,n,...args)};
const {morphologyDefinitionBuild}=require('../components/adle/morphology/morphology-guided-lesson');
const {validateCanonicalActivityBinding}=require('../components/adle/activities/canonical-renderer-registry');
Module._load=old;
const skill='D4_MOR_SUFFIXES_ION_NOUNS';
for(const [word,base,stem] of [['competition','compete','competi'],['addition','add','addi'],['definition','define','defini']]){
 const w={canonicalWordId:word,displayWord:word,semanticBaseText:base,teachingBaseText:stem,affixPosition:'after',affixText:'tion',derivedMeaning:'Approved noun meaning.',canonicalWordSum:base+' + i + tion → '+word,parts:[{id:'b',role:'base',sourceText:base,text:stem,start:0,end:stem.length},{id:'s',role:'suffix',sourceText:'tion',text:'tion',start:stem.length,end:word.length}],joins:[],splitPoints:[stem.length]};
 const activity={type:'prefix_choice',assignmentBindings:['build'],affixPosition:'after',builds:[{canonicalWordId:word,baseWord:stem,targetMeaning:w.derivedMeaning,prefixChoices:['tion','sion','ssion'].map(e=>({text:e,label:'-'+e,status:e==='tion'?'target':'unsupported',outcome:e==='tion'?word:null}))}]};
 const payload={microSkillId:skill,words:{lesson:[w],anchor:w},activities:[activity]},before=JSON.stringify(payload),model=morphologyDefinitionBuild(payload,activity,0);
 assert.equal(model.baseWord,base); assert.equal(model.endingChoice.base,base); assert.equal(model.endingChoice.ending,'tion');
 assert.equal(model.baseTransformation.stem,stem);assert.equal(model.baseTransformation.ending,'tion'); assert(model.baseTransformation.explanation.includes('connector i'));
 assert.equal(model.wordSum,w.canonicalWordSum);
 assert.equal(validateCanonicalActivityBinding({id:'build',label:'Build',concept:'WORD_ASSEMBLY',mode:'definition_word_builder',contractVersion:1,createProps:()=>({...model,onContinue(){}})}),null);
 assert.equal(JSON.stringify(payload),before,'Existing frozen lessons stay unchanged');
}
console.log('PASS: connector Build starts from complete reviewed verbs, shows the approved connector change, and retains canonical feedback.');
