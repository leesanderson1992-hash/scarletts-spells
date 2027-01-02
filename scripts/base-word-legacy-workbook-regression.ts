import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {HISTORICAL_BASE_WORD_SKILLS,IDENTIFY_BASE_WORD_SKILL} from '../lib/adle/base-word-skill-merge';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {edPreviewPool} from '../lib/adle/ed-sounds/preview-fixture';

async function main(){
 const w=edPreviewPool()[0],familyKey='synthetic_reviewed_base_family';
 const bundles:MultiSenseCsvBundle[]=[{wordId:w.canonicalWordId,displayWord:w.word,sourceSenseReviewedAt:'',
  senseSet:{senses:[{id:w.senseId,definition:w.meaning,partOfSpeech:'verb',pronunciationId:w.pronunciationId,
   dictationSentence:w.dictationSentence,dictationTargetTokenIndex:w.dictationTargetTokenIndex}],pronunciations:[w.facts.pronunciation]},
  analyses:[{senseId:w.senseId,parts:[...w.facts.parts],joins:[...w.facts.joins],transformations:[...w.facts.transformations],
   wordSum:w.facts.wordSum,familyKey,componentPartId:w.facts.parts[0].id,relationshipKind:'regular_inflection',requestedSkillKeys:[]}]}];
 const original=JSON.stringify(bundles);
 for(const sourceSkill of HISTORICAL_BASE_WORD_SKILLS){
  const bytes=await buildReviewWorkbook({skill:sourceSkill,title:'Synthetic historical Base Word file',bundles,
   notes:new Map(),families:new Map([[w.word,[familyKey]]]),selectedSenseIds:new Map([[w.canonicalWordId,[w.senseId]]])});
  const book=new ExcelJS.Workbook();await book.xlsx.load(bytes);assert.equal(book.getWorksheet('Words to review')!.getCell('A2').value,sourceSkill);
  for(const targetSkill of [sourceSkill,IDENTIFY_BASE_WORD_SKILL]){
   const read=()=>readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,targetSkill,{decisions:[],resolve:async()=>({key:familyKey,base:w.facts.parts[0].sourceText,meaning:'Synthetic base meaning',partOfSpeech:'verb',kind:'free_base'})});
   const first=await read(),retry=await read();assert.equal(first.csv,retry.csv);assert.equal(first.pendingFamilies.length,0);
   const [parsed]=parseMultiSenseCsv(first.csv);assert.deepEqual(parsed.analyses[0].requestedSkillKeys,[IDENTIFY_BASE_WORD_SKILL]);
   assert.equal(parsed.wordId,w.canonicalWordId);assert.equal(parsed.senseSet.senses[0].id,w.senseId);
   assert.equal(parsed.analyses[0].familyKey,familyKey);assert.deepEqual(parsed.analyses[0].parts,w.facts.parts);
  }
  await assert.rejects(readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,'D4_MOR_PREFIXES_UN'),/review workbook/);
 }
 assert.equal(JSON.stringify(bundles),original,'No approved source facts or historical keys are rewritten');
 console.log('All four Base Word workbook keys: current new-work mapping, immutable identity, exact parts, retry and unrelated-key rejection passed.');
}
void main();
