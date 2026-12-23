import assert from 'node:assert/strict';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {IRREGULAR_PAST_SKILL} from '../lib/adle/irregular-past/contracts';
import {preserveApprovedPastMeanings} from '../lib/teaching-dictionary-manager/irregular-past-authority';
async function main(){
 const selected={id:'past',partOfSpeech:'verb',definition:'Moved to another place.',pronunciationId:'british',dictationSentence:'We went home.',dictationTargetTokenIndex:1};
 const bundle:MultiSenseCsvBundle={wordId:'11111111-1111-4111-8111-111111111111',displayWord:'went',sourceSenseReviewedAt:'2026-12-23T00:00:00Z',senseSet:{senses:[selected,{...selected,id:'unrelated',definition:'An existing unrelated use.'}],pronunciations:[{id:'british',ipa:'/ˈwent/',spokenSyllableCount:1,stressPattern:'primary'},{id:'alternative',ipa:'/ˈwent/',spokenSyllableCount:1,stressPattern:'primary'}]},analyses:[{senseId:'past',parts:[{id:'whole',kind:'base',sourceText:'went',surfaceText:'went',gloss:selected.definition}],joins:[],transformations:[],wordSum:'went',familyKey:'',componentPartId:'',relationshipKind:'',requestedSkillKeys:[]}]};
 const file=await buildReviewWorkbook({skill:IRREGULAR_PAST_SKILL,title:'Synthetic disposable workbook',bundles:[bundle],notes:new Map(),families:new Map(),dictionaryDivisions:new Map([[bundle.wordId,'went']]),selectedSenseIds:new Map([[bundle.wordId,['past']]]),preservedSenseKeys:new Set([`${bundle.wordId}:unrelated`]),pastFacts:new Map([[`${bundle.wordId}:past`,{past_base:'go',past_base_sense:'go-place',past_pattern:'learned_pair',past_subject:'any',past_build_mode:'whole_change',past_base_family:'',past_family_action:'Reuse approved family'}]])});
 const read=await readReviewWorkbook(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength) as ArrayBuffer,IRREGULAR_PAST_SKILL);
 const [parsed]=parseMultiSenseCsv(read.csv);assert.deepEqual(parsed.senseSet.senses,[selected]);assert.equal(read.pendingFamilies.length,0,'Whole past forms must not demand fake went-base morphology families');assert.equal(read.pastFacts.get(4)?.past_base,'go');assert.equal(read.pronunciationVariants.get('went')?.[0].id,'alternative');
 const merged=preserveApprovedPastMeanings(parsed,bundle,read.preservedMeanings.get('went'));
 assert.equal(merged.senseSet.senses.length,2);assert.deepEqual(merged.senseSet.senses[1],bundle.senseSet.senses[1]);assert.equal(merged.analyses.length,1);
 assert.throws(()=>preserveApprovedPastMeanings(parsed,{...bundle,sourceSenseReviewedAt:'newer'},read.preservedMeanings.get('went')),/changed since export/);
 assert.throws(()=>preserveApprovedPastMeanings(parsed,undefined,read.preservedMeanings.get('went')),/changed since export/);
 console.log('PASS: native irregular workbook roundtrip, unselected-meaning preservation, concurrency guard, alternatives, and no invented suffix/family.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
