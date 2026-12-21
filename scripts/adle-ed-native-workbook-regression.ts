import assert from 'node:assert/strict';
import {buildReviewWorkbook,readReviewWorkbook,workbookRequestedSkill} from '../lib/teaching-dictionary-manager/review-workbook';
import {parseMultiSenseCsv,type MultiSenseCsvBundle} from '../lib/teaching-dictionary-manager/multi-sense-csv';
import {edPreviewPool,edPreviewFixture} from '../lib/adle/ed-sounds/preview-fixture';
import {ED_SKILL_FOR_SOUND,ED_SOUND_SKILLS} from '../lib/adle/ed-sounds/contracts';
import {edFunctionQuestion,edSpellingQuestions} from '../lib/adle/ed-sounds/lesson';
import {edFunctionFromContext} from '../lib/teaching-dictionary-manager/ed-overview-recipe';
import {soundBalloonWave,ED_ROUND_SOUNDS} from '../lib/adle/ed-sounds/balloons';
async function main(){
 assert.equal(edFunctionFromContext('verb past tense','She guessed the answer.',1),'past_tense');
 assert.equal(edFunctionFromContext('verb past participle','She has guessed the answer.',2),'past_participle');
 const words=edPreviewPool().slice(0,3);
 const bundles:MultiSenseCsvBundle[]=words.map(w=>({wordId:w.canonicalWordId,displayWord:w.word,sourceSenseReviewedAt:'',senseSet:{senses:[{id:w.senseId,definition:w.meaning,partOfSpeech:'verb',pronunciationId:w.pronunciationId,dictationSentence:w.dictationSentence,dictationTargetTokenIndex:w.dictationTargetTokenIndex}],pronunciations:[w.facts.pronunciation]},analyses:[{senseId:w.senseId,parts:[...w.facts.parts],joins:[...w.facts.joins],transformations:[...w.facts.transformations],wordSum:w.facts.wordSum,familyKey:'',componentPartId:w.facts.parts[0].id,relationshipKind:'regular_inflection',requestedSkillKeys:[]}]}));
 const original=JSON.stringify(bundles);
 const bytes=await buildReviewWorkbook({skill:ED_SOUND_SKILLS[0],title:'Synthetic shared sound workbook',bundles,notes:new Map(),families:new Map(),dictionaryDivisions:new Map(words.map(w=>[w.canonicalWordId,w.word==='wanted'?'want·ed':w.word])),selectedSenseIds:new Map(words.map(w=>[w.canonicalWordId,[w.senseId]])),edFacts:new Map(words.map(w=>[`${w.canonicalWordId}:${w.senseId}`,{ed_teaching_base:'',ed_base_sense:'',ed_grammatical_function:w.grammaticalFunction}]))});
 const read=()=>readReviewWorkbook(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer,ED_SOUND_SKILLS[0]);
 const a=await read(),b=await read();assert.equal(a.csv,b.csv,'original workbook retry is stable');assert.equal(JSON.stringify(bundles),original,'export does not alter approved facts');
 const parsed=parseMultiSenseCsv(a.csv);assert.equal(parsed.length,3);
 for(const word of words){const bundle=parsed.find(b=>b.displayWord===word.word)!;assert.deepEqual(bundle.analyses[0].requestedSkillKeys,[ED_SKILL_FOR_SOUND[word.sound]],'each word keeps its actual sound allocation');assert.equal(bundle.senseSet.senses[0].definition,word.meaning);}
 assert.equal(a.edFacts.size,3);assert([...a.edFacts.values()].every(v=>['Past action','Completed action'].includes(v.ed_grammatical_function)));
 assert.equal(workbookRequestedSkill(ED_SOUND_SKILLS[0],{ipa:'ˈveərɪd',part_1_kind:'base',part_1_underlying_form:'vary'}),ED_SOUND_SKILLS[1],'Reviewed happy-vowel IPA keeps varied in /d/');
 assert.throws(()=>workbookRequestedSkill(ED_SOUND_SKILLS[0],{ipa:'ˈfɑː',workbook_row:'4'}));
 assert.equal(edFunctionFromContext('verb','We have just cleaned the room.',3),'past_participle');assert.equal(edFunctionFromContext('adjective','The frightened child smiled.',1),'adjective');assert.equal(edFunctionFromContext('verb','The child was sad and jumped.',5),null,'ambiguous auxiliary context needs editorial review');
 const lesson=edPreviewFixture();assert(lesson.teaching.pages.flatMap(p=>p.edSoundExamples??[]).flatMap(g=>g.words).some(w=>w.word==='missed'));assert(!lesson.teaching.pages.flatMap(p=>p.edSoundExamples??[]).flatMap(g=>g.words).some(w=>w.word==='washed'));for(const word of lesson.words){const q=edFunctionQuestion(word);assert(q.options.some(o=>o.id===word.grammaticalFunction));}
 const questions=edSpellingQuestions(lesson);assert(questions.every(q=>q.options.some(o=>o.id===q.answer)&&q.options.every(o=>!o.text.includes('+'))));
 const pool=edPreviewPool().map(w=>({id:w.canonicalWordId,word:w.word,sound:w.sound}));
 for(const [round,sound]of ED_ROUND_SOUNDS.entries()){const wave=soundBalloonWave(pool,lesson.words.map(w=>w.canonicalWordId),round);assert.equal(wave.length,6);assert(wave.filter(w=>w.sound===sound).length>=2);assert(wave.filter(w=>w.sound!==sound).length>=2);}
 console.log('Native shared -ed workbook, canonical answer generation and mixed balloon rounds regression passed.');
}
void main();
