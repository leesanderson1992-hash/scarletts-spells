import assert from 'node:assert/strict';
import {canonicalPrefixRevalidationEnabled} from '../lib/teaching-dictionary-manager/lesson-revalidation-scope';
import {revalidateLessonFacts,draftLessonBundle} from '../lib/teaching-dictionary-manager/lesson-fact-revalidation';
import {prefixWorkbookChoiceForPart} from '../lib/teaching-dictionary-manager/prefix-workbook';
import type {WordDraftPayload} from '../lib/teaching-dictionary-manager/contracts';
process.env.ADLE_ROUTE_ACTIVATION_ENVIRONMENT='staging';
process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkpjbajicacbrphthibk.supabase.co';
process.env.ADLE_CANONICAL_LESSON_REVALIDATION='enabled';
const skill='D4_MOR_PREFIXES_UN';
assert.equal(canonicalPrefixRevalidationEnabled(skill),true,'un- must use canonical revalidation');
assert.equal(canonicalPrefixRevalidationEnabled('D4_MOR_PREFIXES_DIS_MIS'),false,'Unaudited pools keep their existing readers');
for(const [word,base,gloss] of [['unfair','fair','not'],['unclip','clip','reverse']]){
 const payload={displayWord:word,metadata:{has_schwa:false},senseSet:{senses:[{id:'meaning',definition:'Reviewed meaning.',partOfSpeech:'adjective',pronunciationId:'uk',dictationSentence:`It is ${word}.`,dictationTargetTokenIndex:2}],pronunciations:[{id:'uk',ipa:'/test/',spokenSyllableCount:2,stressPattern:'unstressed-primary'}]},canonicalMorphology:{parts:[{id:'prefix',kind:'prefix',sourceText:'un',surfaceText:'un',gloss,displayRange:{start:0,end:2}},{id:'base',kind:'base',sourceText:base,surfaceText:base,gloss:'Reviewed base meaning.',displayRange:{start:2,end:word.length}}],joins:[{afterPartId:'prefix',beforePartId:'base',joinType:'none'}],transformations:[],wordSum:`un + ${base} → ${word}`},skillSenseIds:{[skill]:'meaning'}} as unknown as WordDraftPayload;
 const b=draftLessonBundle('00000000-0000-4000-8000-000000000001',payload);b.sourceSenseReviewedAt='2026-12-03T12:00:00Z';Object.assign(b.analyses[0],{familyKey:base,componentPartId:'base',relationshipKind:'derived'});
 assert.equal(revalidateLessonFacts({bundle:b,skill}).status,'ready_to_publish');
 assert.equal(prefixWorkbookChoiceForPart(skill,b.analyses[0].parts[0])?.id,gloss);
 b.analyses[0].parts[0].gloss='not, the opposite of, or reverse';
 const check=revalidateLessonFacts({bundle:b,skill});
 assert.equal(check.status,'needs_facts','A broad un- gloss cannot silently choose Not or Reverse');
 assert.match(check.issues.join(' '),/prefix meaning/i);
}
console.log('PASS: un- cutover uses canonical facts and requires a specific Not/Reverse meaning.');
