import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {prepareReviewedCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {VES_PLURAL_SKILL,isPluralWorkbookSkill,isPluralAuthoringWorkbookSkill,pluralWorkbookChoice} from '../lib/teaching-dictionary-manager/plural-workbook-contract';
import {pluralNativeWorkbookEnabled} from '../lib/teaching-dictionary-manager/plural-staging-scope';
import {supportsReviewWorkbook} from '../lib/teaching-dictionary-manager/bulk-review-scope';
import {isPluralSkill} from '../lib/adle/plurals/definition';

async function main(){
 const skill=VES_PLURAL_SKILL;
 const choice=(word:string,base:string)=>({display_word:word,part_of_speech:'noun',plural_teaching_base:base,plural_base_sense:'noun',plural_meaning_activity:'match_only',plural_singular_sort:'Yes',plural_accept_s_variant:'No'});
 for(const [base,word] of [['knife','knives'],['leaf','leaves'],['pocketknife','pocketknives']])assert.equal(pluralWorkbookChoice(choice(word,base),skill).plural_teaching_base,base);
 for(const [base,word] of [['roof','roofs'],['cliff','cliffs'],['glove','gloves'],['knife','knifes']])assert.throws(()=>pluralWorkbookChoice(choice(word,base),skill),/complete singular noun base/);
 assert.throws(()=>pluralWorkbookChoice({...choice('lives','life'),part_of_speech:'verb'},skill),/noun meaning/);
 assert.throws(()=>pluralWorkbookChoice({...choice('scarves','scarf'),plural_accept_s_variant:'Maybe'},skill),/Yes or No/);
 assert(isPluralAuthoringWorkbookSkill(skill));assert(isPluralWorkbookSkill(skill));assert(isPluralSkill(skill));
 const saved={...process.env};
 try{
  for(const [environment,project] of [['staging','qkpjbajicacbrphthibk'],['production','wwohrqtunajrbwxyssjf']]){
   Object.assign(process.env,{ADLE_ROUTE_ACTIVATION_ENVIRONMENT:environment,NEXT_PUBLIC_SUPABASE_URL:`https://${project}.supabase.co`,ADLE_PLURAL_NATIVE_WORKBOOK:'enabled',ADLE_PLURAL_ES_NATIVE_WORKBOOK:'enabled',ADLE_PLURAL_IES_NATIVE_WORKBOOK:'enabled',ADLE_PLURAL_VES_NATIVE_WORKBOOK:'enabled'});
   assert(pluralNativeWorkbookEnabled(skill));assert(supportsReviewWorkbook(skill));
   process.env.NEXT_PUBLIC_SUPABASE_URL=`https://${environment==='staging'?'wwohrqtunajrbwxyssjf':'qkpjbajicacbrphthibk'}.supabase.co`;
   assert(!pluralNativeWorkbookEnabled(skill));assert(!supportsReviewWorkbook(skill));
   process.env.NEXT_PUBLIC_SUPABASE_URL=`https://${project}.supabase.co`;
   delete process.env.ADLE_PLURAL_VES_NATIVE_WORKBOOK;assert(!pluralNativeWorkbookEnabled(skill));assert(!supportsReviewWorkbook(skill));
  }
 }finally{for(const key of Object.keys(process.env))if(!(key in saved))delete process.env[key];Object.assign(process.env,saved);}
 const make=(plural:boolean):MultiSenseCsvBundle=>({wordId:'',displayWord:plural?'scarves':'scarf',sourceSenseReviewedAt:'',senseSet:{pronunciations:[{id:'uk',ipa:plural?'/ˈskɑːvz/':'/ˈskɑːf/',spokenSyllableCount:1,stressPattern:'primary'}],senses:[{id:'noun',partOfSpeech:'noun',definition:plural?'Cloths worn around the neck.':'A cloth worn around the neck.',pronunciationId:'uk',dictationSentence:plural?'We wore scarves.':'I wore a scarf.',dictationTargetTokenIndex:plural?2:3}]},analyses:[{senseId:'noun',parts:[{id:'base',kind:'base',sourceText:'scarf',surfaceText:plural?'scarv':'scarf',gloss:'a cloth worn around the neck',displayRange:{start:0,end:5}},...(plural?[{id:'ending',kind:'suffix' as const,sourceText:'es',surfaceText:'es',gloss:'more than one',displayRange:{start:5,end:7}}]:[])],joins:plural?[{afterPartId:'base',beforePartId:'ending',joinType:'none'}]:[],transformations:plural?[{type:'change_final_f_to_v',sourcePartId:'base',sourceText:'scarf',surfaceText:'scarv',explanation:'Change f to v before es.'}]:[],wordSum:plural?'scarf + es → scarves':'scarf → scarf',familyKey:'',componentPartId:'',relationshipKind:'',familyLinks:[{familyKey:'scarf_noun_family',componentPartId:'base',relationshipKind:plural?'irregular_inflection':'free_base'}],requestedSkillKeys:[]}]});
 const bundles=[make(true),make(false)],before=structuredClone(bundles),facts={...pluralWorkbookChoice(choice('scarves','scarf'),skill),plural_accept_s_variant:'Yes' as const};
 const bytes=await buildReviewWorkbook({skill,title:'Plural -ves authoring proof',bundles,notes:new Map(),families:new Map([['scarf',['scarf_noun_family']]]),supportingWordKeys:new Set(['scarf']),selectedSenseIds:new Map([['scarves',['noun']]]),pluralFacts:new Map([['scarves:noun',facts]])});
 const ab=()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
 const first=await readReviewWorkbook(ab(),skill),retry=await readReviewWorkbook(ab(),skill);
 assert.equal(first.csv,retry.csv);assert.deepEqual(bundles,before);assert.deepEqual([...first.pluralFacts.values()][0],facts);assert.equal(first.reviewSummary.supportingWords,1);
 for(const e of prepareReviewedCsv(first.csv)){assert(e.bundle,e.error);assert.deepEqual(e.bundle.analyses[0].familyLinks,bundles.find(b=>b.displayWord===e.word)!.analyses[0].familyLinks);}
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
 const sh=wb.getWorksheet('Words to review')!,heads=sh.getRow(3).values as string[],variantCol=heads.indexOf('Also accept the singular + s spelling');
 assert(variantCol>0);assert.equal(sh.getCell(4,variantCol).value,'Yes');assert.equal(sh.getCell(4,variantCol).dataValidation.type,'list');
 assert.equal(sh.getCell(4,heads.indexOf('Part 1 family key')).dataValidation.type,'list');
 sh.getCell(4,variantCol).value='Maybe';const bad=Buffer.from(await wb.xlsx.writeBuffer());await assert.rejects(()=>readReviewWorkbook(bad.buffer.slice(bad.byteOffset,bad.byteOffset+bad.byteLength) as ArrayBuffer,skill),/Yes or No/);
 console.log('VES authoring: f/fe validation, noun identity, accepted-variant dropdown and roundtrip, family preservation, retry and input preservation passed; native workbook requires the matching database/environment and its own flag.');
}
void main();
