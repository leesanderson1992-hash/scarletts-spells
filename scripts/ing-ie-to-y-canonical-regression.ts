import assert from 'node:assert/strict';
import {ingPredecessorMatches,completeIngBase} from '../lib/adle/ing/complete-base';
import {selectIngMeaningVariants} from '../lib/adle/ing/meaning-variants';
import {ingPreviewPool} from '../lib/adle/ing/preview-fixture';
import {ingWordBlockers} from '../lib/adle/ing/contracts';
import {generateIngWordFromOverview} from '../lib/teaching-dictionary-manager/ing-overview-recipe';
import {compileIngLesson,validateIngLesson} from '../lib/adle/ing/lesson';
const parts=[{id:'prefix',kind:'prefix',sourceText:'re',surfaceText:'re',gloss:'again',displayRange:{start:0,end:2}},
 {id:'base',kind:'base',sourceText:'tie',surfaceText:'ty',gloss:'To fasten something with a knot.',displayRange:{start:2,end:4}},
 {id:'suffix',kind:'suffix',sourceText:'ing',surfaceText:'ing',gloss:'doing this action',displayRange:{start:4,end:7}}];
const base={meaning:'To tie something again.',parts:parts.slice(0,2).map(p=>({...p,surfaceText:p.sourceText}))};
assert.equal(completeIngBase(parts),'retie');assert(ingPredecessorMatches(parts,base));
assert(!ingPredecessorMatches(parts,{...base,parts:[{...base.parts[0],gloss:'back'},base.parts[1]]}));
const result=generateIngWordFromOverview({wordId:'synthetic-retying',displayWord:'retying',skillKey:'D4_INF_ING_ENDINGS_IE_TO_Y',senseId:'s',
 senseSet:{senses:[{id:'s',definition:'Tying something again.',partOfSpeech:'verb',pronunciationId:'p',dictationSentence:'She is retying her lace.',dictationTargetTokenIndex:2}],pronunciations:[{id:'p',ipa:'/ˌriːˈtaɪɪŋ/',spokenSyllableCount:3,stressPattern:'secondary-primary-unstressed'}]},
 morphology:{analysisStatus:"approved",reviewStatus:"approved_for_first_exposure",parts,joins:[{afterPartId:'prefix',beforePartId:'base',joinType:'none'},{afterPartId:'base',beforePartId:'suffix',joinType:'none'}],transformations:[{type:'change_final_ie_to_y',sourcePartId:'base',sourceText:'tie',surfaceText:'ty',explanation:'Change ie to y.'}],wordSum:'re + tie + ing → retying'},
 familyLinks:[{sense_id:'s',component_part_id:'base',family_key:'reviewed-tie',relationship_kind:'derived'}],provenance:{sourceName:'Synthetic regression',sourceUrl:null}});
assert.equal(result.status,'ready',JSON.stringify(result));assert.equal(result.word?.base,'retie');assert.equal(parts.length,3,'deeper canonical parts retained');
const pool=ingPreviewPool('D4_INF_ING_ENDINGS_IE_TO_Y');const primary={...pool[0],senseId:'rest',pronunciationId:'p',pronunciationIpa:'/ˈlaɪɪŋ/'};
const alternative={...primary,senseId:'untruth',meaning:'Saying something you know is not true.',dictationSentence:'Sam was lying about the toy.',audioText:'Sam was lying about the toy.'};
const mixed={...primary,meaningVariants:[alternative]};assert.deepEqual(ingWordBlockers(mixed,true),[]);
assert(ingWordBlockers({...mixed,meaningVariants:[{...alternative,canonicalWordId:'another'}]},true).includes('meaning_variants_invalid'));
const meanings=new Set<string>();for(let i=0;i<20;i++){const selected=selectIngMeaningVariants([mixed],`child:date-${i}`);assert.equal(selected.length,1);assert.deepEqual(selected,selectIngMeaningVariants([mixed],`child:date-${i}`));meanings.add(selected[0].senseId!);assert.equal(selected[0].audioText,selected[0].dictationSentence);}
assert.equal(meanings.size,2,'both approved meanings remain selectable without duplicate spelling slots');
const words=pool.slice(0,6).map((w,i)=>({...w,learningItemId:i===0?'item':null}));const selection={ok:true as const,words,queuedTargets:[{canonicalWordId:words[0].canonicalWordId,learningItemId:'item'}],deferredLearningItemIds:[]};
const old=compileIngLesson(selection,'old','dev_fixture',undefined,3);assert(validateIngLesson(old,true));assert.equal(old.teaching.pages.length,2);
const updated=compileIngLesson(selection,'new','dev_fixture',undefined,3,1);assert(validateIngLesson(updated,true));assert.equal(updated.teaching.pages.length,3);assert.equal(updated.teaching.pages[1].ingIeToYFormula,true);
console.log('PASS IE-to-Y: complete prefixed bases retain canonical morphology; approved meaning variants remain distinct and stable; old issued teaching pages preserved.');
