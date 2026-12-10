/* eslint-disable @typescript-eslint/no-require-imports -- Exercise actual React activity adapters and server-render their controls. */
const assert=require('node:assert/strict'),Module=require('node:module'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const load=Module._load;Module._load=function(n,...a){if(n==='server-only')return{};if(n==='next/cache')return{unstable_cache:f=>f,cacheLife(){},cacheTag(){}};return load.call(this,n,...a)};
const {morphologySplitHandleProps,morphologyDefinitionBuild,interiorSuffixMeaningFeedback}=require('../components/adle/morphology/morphology-guided-lesson');
const {DefinitionWordBuilder}=require('../components/adle/activities/shared/definition-word-builder');const{SplitHandle}=require('../components/adle/activities/shared/split-handle');
const {assembleSnapRailWord}=require('../components/adle/activities/shared/snap-rail');
for(const [word,base,source,surface,later]of [['successfully','success','ful','ful',['ly']],['remarkably','remark','able','ab',['ly']],['usefulnesses','use','ful','ful',['ness','es']]]){
 const texts=[base,surface,...later];let at=0;const parts=texts.map((text,i)=>{const start=at;at+=text.length;return{id:'part'+i,text,sourceText:i===1?source:text,role:i?'suffix':'base',gloss:'Reviewed component meaning',start,end:at}});
 const fact={canonicalWordId:word,displayWord:word,audioText:'We wrote '+word+'.',baseMeaning:'Reviewed base meaning',derivedMeaning:'Reviewed full word meaning',effect:'formation',parts,joins:parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:'none'})),splitPoints:[base.length,base.length+surface.length],semanticBaseText:base,semanticBaseKind:'base',teachingBaseText:base,affixPosition:'after',affixText:source,affixLabel:'-'+source,targetSuffix:{start:base.length,end:base.length+surface.length,partId:'part1'},canonicalWordSum:[base,source,...later].join(' + ')+' → '+word};
 assert.equal(interiorSuffixMeaningFeedback(fact,null,false),'Choose the meaning of the whole word.');
 assert.equal(interiorSuffixMeaningFeedback(fact,'correct',true),'Yes — '+word+' means '+fact.derivedMeaning+'.');
 assert(!interiorSuffixMeaningFeedback(fact,'correct',true).includes('a describing word'));
 assert(interiorSuffixMeaningFeedback(fact,'wrong',false).includes('later suffixes'));
 assert.equal(interiorSuffixMeaningFeedback({...fact,targetSuffix:undefined},'correct',true),null,'Existing terminal feedback is preserved');
 const split=morphologySplitHandleProps({microSkillId:'D4_MOR_SUFFIXES_FUL_LESS',word:fact,misses:0,correct:false,muted:true,continueLabel:'Continue',onMiss(){},onCorrect(){},onComplete(){}});
 assert.deepEqual(split.splitPoints,fact.splitPoints);assert.deepEqual(split.components,[base,surface,later.join('')]);assert.equal(split.isolatedComponentIndex,1);assert(split.prompt.includes('target suffix'));assert(!split.correctHeading.includes('at the end'));
 const activity={affixPosition:'after',assignmentBindings:['build'],builds:[{canonicalWordId:word,baseWord:base,targetMeaning:fact.derivedMeaning,prefixChoices:[{text:source,label:'-'+source,outcome:word,meaning:'Reviewed suffix meaning',status:'target'}]}]};
 const payload={microSkillId:'D4_MOR_SUFFIXES_FUL_LESS',words:{lesson:[fact],anchor:fact},activities:[activity]};const build=morphologyDefinitionBuild(payload,activity,0);
 assert.deepEqual(build.followingTiles.map(t=>t.text),later);assert.equal(build.tiles.find(t=>t.id===build.expectedIds[0]).text,surface);
 assert.equal(assembleSnapRailWord([...build.fixedTiles.map(t=>t.text),surface,...build.followingTiles.map(t=>t.text)]),word);
 const html=renderToStaticMarkup(React.createElement(DefinitionWordBuilder,{...build,onContinue(){}}));assert(html.includes(base)&&html.includes(later.at(-1)),'Both fixed sides render');
 const cleaver=renderToStaticMarkup(React.createElement(SplitHandle,split));assert(cleaver.includes('target suffix'));
}
console.log('PASS: Cleaver isolates both target boundaries; Build retains one or several later suffixes and reviewed shortened suffix surfaces.');
