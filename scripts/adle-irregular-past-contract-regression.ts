import assert from 'node:assert/strict';
import {parsedPastChoice} from '../lib/teaching-dictionary-manager/irregular-past-workbook';
import {isIrregularPastSkill,IRREGULAR_PAST_SKILL} from '../lib/adle/irregular-past/contracts';
assert(isIrregularPastSkill(IRREGULAR_PAST_SKILL));
assert(!isIrregularPastSkill('D4_INF_PAST_TENSE_ED_REGULAR'));
assert.deepEqual(parsedPastChoice({past_base_family:'',past_family_action:'Reuse approved family',past_base:'be',past_base_sense:'state',past_pattern:'Other learned pairs',past_subject:'you / we / they',past_build_mode:'Build the complete past form'}),{base:'be',baseSenseId:'state',pattern:'learned_pair',subject:'plural_or_you',buildMode:'whole_assembly'});
assert.throws(()=>parsedPastChoice({past_base_family:'',past_family_action:'',past_base:'',past_base_sense:'',past_pattern:'',past_subject:'',past_build_mode:''}));
console.log('PASS: irregular past uses a separate reviewed usage contract, with explicit missing-choice blockers.');
