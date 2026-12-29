import assert from 'node:assert/strict';
import {buildReviewWorkbook,readReviewWorkbook} from '../lib/teaching-dictionary-manager/review-workbook';
import {prepareReviewedCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {displayPluralWorkbookSaveMessage,IRREGULAR_PLURAL_SKILL,pluralWorkbookSaveMessage,REGULAR_PLURAL_SKILL} from '../lib/teaching-dictionary-manager/plural-workbook-contract';

async function main(){
 const bundle:MultiSenseCsvBundle={wordId:'',displayWord:'feet',sourceSenseReviewedAt:'',senseSet:{pronunciations:[{id:'uk',ipa:'/ˈfiːt/',spokenSyllableCount:1,stressPattern:'primary'}],senses:[{id:'noun',definition:'More than one foot.',partOfSpeech:'noun',pronunciationId:'uk',dictationSentence:'My feet are warm.',dictationTargetTokenIndex:1}]},analyses:[{senseId:'noun',parts:[{id:'base',kind:'base',sourceText:'foot',surfaceText:'feet',gloss:'The part at the end of a leg.',displayRange:{start:0,end:4}}],joins:[],transformations:[{type:'other_reviewed_change',sourcePartId:'base',sourceText:'foot',surfaceText:'feet',explanation:'Learn the irregular plural feet.'}],wordSum:'foot → feet',familyKey:'foot_noun_family',componentPartId:'base',relationshipKind:'irregular_inflection',familyLinks:[{familyKey:'foot_noun_family',componentPartId:'base',relationshipKind:'irregular_inflection'}],requestedSkillKeys:[]}]};
 const bytes=await buildReviewWorkbook({skill:IRREGULAR_PLURAL_SKILL,title:'Explicit irregular family roundtrip',bundles:[bundle],notes:new Map(),families:new Map([['foot',['foot_noun_family']]]),selectedSenseIds:new Map([['feet',['noun']]]),pluralFacts:new Map([['feet:noun',{plural_teaching_base:'foot',plural_base_sense:'noun',plural_meaning_activity:'match_only',plural_singular_sort:'Yes',plural_number_use:'Plural only',plural_context_sentence:'My feet are warm.',plural_context_target_position:'2',plural_regular_variant:'None',plural_accept_regular_variant:'No'}]])});
 const result=await readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,IRREGULAR_PLURAL_SKILL,{decisions:[],resolve:async()=>({key:'foot_noun_family',base:'foot',meaning:'The part at the end of a leg.',partOfSpeech:'noun',kind:'free_base'})});
 assert.equal(result.pendingFamilies.length,0);const [entry]=prepareReviewedCsv(result.csv);assert(entry.bundle,entry.error!);assert.deepEqual(entry.bundle.analyses[0].familyLinks,bundle.analyses[0].familyLinks,'Explicit family memberships must reach the environment-bound membership RPC, including when canonical facts are reused.');
 const wordId = '00000000-0000-4000-8000-000000000001';
 const grammarOnly = {
  ...bundle, wordId, sourceSenseReviewedAt: '2026-12-29T00:00:00Z',
  analyses: bundle.analyses.map(a => ({ ...a, familyKey: '', componentPartId: '', relationshipKind: '', familyLinks: [] })),
 };
 const savedBytes = await buildReviewWorkbook({
  skill: IRREGULAR_PLURAL_SKILL, title: 'Saved grammatical link', bundles: [grammarOnly],
  notes: new Map(), families: new Map(), selectedSenseIds: new Map([[wordId, ['noun']]]),
  savedPluralRelationships: new Map([[wordId + ':noun', 'foot → feet · Saved irregular plural']]),
  pluralFacts: new Map([[wordId + ':noun', {
   plural_teaching_base: 'foot', plural_base_sense: 'foot-noun', plural_meaning_activity: 'match_only',
   plural_singular_sort: 'Yes', plural_number_use: 'Plural only', plural_context_sentence: 'My feet are warm.',
   plural_context_target_position: '2', plural_regular_variant: 'None', plural_accept_regular_variant: 'No',
  }]]),
 });
 const savedFile = savedBytes.buffer.slice(savedBytes.byteOffset, savedBytes.byteOffset + savedBytes.byteLength) as ArrayBuffer;
 const options = { decisions: [], resolve: async () => null };
 const unresolved = await readReviewWorkbook(savedFile, IRREGULAR_PLURAL_SKILL, options);
 assert.equal(unresolved.pendingFamilies.length, 1, 'Workbook display cannot authorize grammar reuse');
 const reused = await readReviewWorkbook(savedFile, IRREGULAR_PLURAL_SKILL, {
  ...options, reuseSavedPluralRelationship: async (id, sense, choice) => {
   assert.equal(id, wordId);
   assert.equal(sense, 'noun');
   assert.equal(choice.plural_teaching_base, 'foot');
   assert.equal(choice.plural_base_sense, 'foot-noun');
   return true;
  },
 });
 assert.equal(reused.pendingFamilies.length, 0);
 const [grammarRow] = prepareReviewedCsv(reused.csv);
 assert(grammarRow.bundle, grammarRow.error);
 assert.equal(grammarRow.bundle.analyses[0].familyKey, '');
 assert.equal(grammarRow.bundle.analyses[0].familyLinks?.length ?? 0, 0);
 const regularMessage = pluralWorkbookSaveMessage(REGULAR_PLURAL_SKILL);
 const irregularMessage = pluralWorkbookSaveMessage(IRREGULAR_PLURAL_SKILL);
 assert.match(regularMessage, /Reviewed regular plural facts/);
 assert.match(irregularMessage, /Reviewed irregular plural facts/);
 assert.equal(displayPluralWorkbookSaveMessage(IRREGULAR_PLURAL_SKILL, regularMessage), irregularMessage);
 assert.equal(displayPluralWorkbookSaveMessage(REGULAR_PLURAL_SKILL, regularMessage), regularMessage);
 assert.equal(displayPluralWorkbookSaveMessage(IRREGULAR_PLURAL_SKILL, 'Review the complete singular base.'), 'Review the complete singular base.');
 console.log('Irregular native workbook preserves explicit component family memberships.');
}
void main();
