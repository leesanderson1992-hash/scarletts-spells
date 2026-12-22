import assert from 'node:assert/strict';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {edPreviewPool} from '../lib/adle/ed-sounds/preview-fixture';
import {ED_REGULAR_SKILL} from '../lib/teaching-dictionary-manager/ed-workbook-contract';

async function main(){
 const words=edPreviewPool().slice(0,3);
 assert.equal(new Set(words.map(w=>w.sound)).size,3);
 const bundles:MultiSenseCsvBundle[]=words.map(w=>({wordId:w.canonicalWordId,displayWord:w.word,sourceSenseReviewedAt:'',senseSet:{senses:[{id:w.senseId,definition:w.meaning,partOfSpeech:'verb',pronunciationId:w.pronunciationId,dictationSentence:w.dictationSentence,dictationTargetTokenIndex:w.dictationTargetTokenIndex}],pronunciations:[w.facts.pronunciation]},analyses:[{senseId:w.senseId,parts:[...w.facts.parts],joins:[...w.facts.joins],transformations:[...w.facts.transformations],wordSum:w.facts.wordSum,familyKey:'',componentPartId:w.facts.parts[0].id,relationshipKind:'regular_inflection',requestedSkillKeys:[]}]}));
 const w=words[0],f=w.baseFacts;
 bundles.push({wordId:w.baseCanonicalWordId,displayWord:w.base,sourceSenseReviewedAt:'',senseSet:{senses:[{id:f.senseId,definition:f.meaning,partOfSpeech:'verb',pronunciationId:f.pronunciation.id,dictationSentence:f.dictationSentence,dictationTargetTokenIndex:f.dictationTargetTokenIndex}],pronunciations:[f.pronunciation]},analyses:[{senseId:f.senseId,parts:[...f.parts],joins:[...f.joins],transformations:[...f.transformations],wordSum:f.wordSum,familyKey:'',componentPartId:f.parts[0].id,relationshipKind:'free_base',requestedSkillKeys:[]}]});
 const before=JSON.stringify(bundles),bytes=await buildReviewWorkbook({skill:ED_REGULAR_SKILL,title:'Regular -ed workbook regression',bundles,notes:new Map(),families:new Map(),supportingWordKeys:new Set([w.baseCanonicalWordId]),reviewedSupportingKeys:new Set([w.baseCanonicalWordId]),selectedSenseIds:new Map(bundles.map(b=>[b.wordId,b.senseSet.senses.map(s=>s.id)])),edFacts:new Map(words.map(x=>[`${x.canonicalWordId}:${x.senseId}`,{ed_teaching_base:x.base,ed_base_sense:x.baseFacts.senseId,ed_grammatical_function:x.grammaticalFunction}])),suffixFacts:new Map(bundles.map(b=>[b.wordId,{age_band:'early_primary',frequency_band:'high',complexity_band:'low',has_schwa:'No'}]))});
 const read=()=>readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,ED_REGULAR_SKILL);
 const first=await read(),retry=await read();assert.equal(first.csv,retry.csv);assert.equal(JSON.stringify(bundles),before);
 const parsed=parseMultiSenseCsv(first.csv);assert.equal(first.edFacts.size,3);assert.equal(first.supportingRevisionRows.size,1);assert.equal(parsed.length,4);
 for(const word of words){const b=parsed.find(x=>x.wordId===word.canonicalWordId)!;assert.deepEqual(b.analyses[0].requestedSkillKeys,[ED_REGULAR_SKILL],'all three pronunciations retain Regular identity');assert.equal(b.senseSet.senses[0].definition,word.meaning);}
 assert.deepEqual(parsed.find(b=>b.wordId===w.baseCanonicalWordId)!.analyses[0].requestedSkillKeys,[],'supporting bases are never assigned');
 assert([...first.edFacts.values()].every(x=>x.ed_teaching_base&&x.ed_base_sense));
 console.log('Regular -ed native workbook: three sounds stay Regular, supporting revisions, approved fact preservation and original retry passed.');
}
void main();
