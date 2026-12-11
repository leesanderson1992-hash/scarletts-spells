import assert from 'node:assert/strict';
import { reviewedAffixMeanings, unreviewedAffixMeaningParts } from '../lib/teaching-dictionary-manager/affix-meanings';
const rows=['able','ible'].flatMap(form=>['able to be','Able to or worthy of','Able to','worthy of'].map(gloss=>({part_kind:'suffix',source_text:form,gloss})));
const choices=reviewedAffixMeanings([],[],[...rows,{part_kind:'suffix',source_text:'ment',gloss:'The action of'}],'suffix');
for(const form of ['able','ible']){assert.deepEqual(choices[form],['able to','worthy of']);for(const gloss of choices[form])assert.deepEqual(unreviewedAffixMeaningParts([{kind:'suffix',sourceText:form,gloss}],choices),[]);assert.deepEqual(unreviewedAffixMeaningParts([{kind:'suffix',sourceText:form,gloss:'Able to or worthy of'}],choices),[1]);}
assert.deepEqual(choices.ment,['The action of']);
assert.deepEqual(reviewedAffixMeanings([],[],[{part_kind:'suffix',source_text:'able',gloss:'able to be'}]).able,['able to be'],'An older catalogue remains readable without inventing an unapproved meaning');
console.log('PASS: editor and workbook expose the two distinct approved meanings, without changing other suffixes or inventing missing approvals.');
