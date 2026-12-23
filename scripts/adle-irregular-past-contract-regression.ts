import assert from 'node:assert/strict';
import {matchingPastFamilyKeys,parsedPastChoice} from '../lib/teaching-dictionary-manager/irregular-past-workbook';
import {isIrregularPastSkill,IRREGULAR_PAST_SKILL} from '../lib/adle/irregular-past/contracts';
assert(isIrregularPastSkill(IRREGULAR_PAST_SKILL));
assert(!isIrregularPastSkill('D4_INF_PAST_TENSE_ED_REGULAR'));
assert.deepEqual(parsedPastChoice({past_base_family:'',past_family_action:'Reuse approved family',past_base:'be',past_base_sense:'state',past_pattern:'Other learned pairs',past_subject:'you / we / they',past_build_mode:'Build the complete past form'}),{base:'be',baseSenseId:'state',pattern:'learned_pair',subject:'plural_or_you',buildMode:'whole_assembly'});
assert.throws(()=>parsedPastChoice({past_base_family:'',past_family_action:'',past_base:'',past_base_sense:'',past_pattern:'',past_subject:'',past_build_mode:''}));
console.log('PASS: irregular past uses a separate reviewed usage contract, with explicit missing-choice blockers.');

assert.deepEqual(matchingPastFamilyKeys([{family_key:'blow-verb',revision:1,canonical_base_sense_id:'air'},{family_key:'blow-verb',revision:2,canonical_base_sense_id:'air'}],'air','blow-verb'),['blow-verb']);
assert.deepEqual(matchingPastFamilyKeys([{family_key:'verb',revision:1,canonical_base_sense_id:null},{family_key:'verb',revision:2,canonical_base_sense_id:'other'}],'air','verb'),[],'A historical unbound row cannot bypass the current sense binding');
assert.equal(matchingPastFamilyKeys([{family_key:'one',revision:1,canonical_base_sense_id:'air'},{family_key:'two',revision:1,canonical_base_sense_id:'air'}],'air','').length,2,'Distinct approved families still require an explicit choice');
console.log('PASS: repeated legacy family revisions do not become false ambiguity; distinct identities and latest sense bindings are respected.');
assert.deepEqual(matchingPastFamilyKeys([{family_key:'be-verb',revision:2,canonical_base_sense_id:'exist'}],'state','be-verb',['be-verb']),['be-verb'],'An exact approved selected-sense free-base membership can reuse the family without changing its primary meaning');
assert.deepEqual(matchingPastFamilyKeys([{family_key:'be-verb',revision:2,canonical_base_sense_id:'exist'}],'state','be-verb',['unrelated']),[],'An unrelated approved membership cannot authorise this family');
