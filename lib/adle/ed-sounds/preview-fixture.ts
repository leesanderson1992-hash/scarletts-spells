import {compileEdLesson,type EdLessonWord,type EdWordFacts} from './lesson';
import {selectEdSoundsLesson} from './selection';
import {ED_SKILL_FOR_SOUND,type EdSound,type EdFunction} from './contracts';
import type {LearningItemFact} from '../learning-items';
const seeds:readonly [string,string,EdSound,string,string,string,number,EdFunction][]=[
 ['jump','jumped','t','ˈdʒʌmpt','Pushed off the ground and moved into the air.','The dog jumped over the garden fence.',1,'past_tense'],
 ['clean','cleaned','d','ˈkliːnd','Made something clean by removing dirt.','We have cleaned the kitchen.',1,'past_participle'],
 ['want','wanted','id','ˈwɒntɪd','Wished to have or do something.','I wanted to visit the museum.',2,'past_tense'],
 ['frighten','frightened','d','ˈfraɪtənd','Feeling afraid.','The frightened child held my hand.',2,'adjective'],
 ['look','looked','t','ˈlʊkt','Used the eyes to see.','We looked at the bird.',1,'past_tense'],
 ['need','needed','id','ˈniːdɪd','Required something.','We needed some help.',2,'past_tense'],
 ['play','played','d','ˈpleɪd','Took part in a game.','We played in the garden.',1,'past_tense'],
 ['miss','missed','t','ˈmɪst','Failed to hit or catch something.','We missed the ball.',1,'past_tense'],
 ['call','called','d','ˈkɔːld','Said something loudly to someone.','We called for help.',1,'past_tense'],
 ['start','started','id','ˈstɑːtɪd','Began doing something.','We started the game.',2,'past_tense'],
 ['kick','kicked','t','ˈkɪkt','Hit something with a foot.','We kicked the ball.',1,'past_tense'],
 ['end','ended','id','ˈendɪd','Finished or came to a stop.','The game ended at noon.',2,'past_tense'],
];
function baseFacts(base:string,count:number):EdWordFacts{return {senseId:'fixture-base',meaning:'Synthetic base meaning.',pronunciation:{id:'fixture-base-pron',ipa:'ˈbeɪs',spokenSyllableCount:count,stressPattern:count===1?'primary':'primary-unstressed'},spokenDivisions:base,parts:[{id:'base',kind:'base',sourceText:base,surfaceText:base,gloss:'Synthetic base meaning.',displayRange:{start:0,end:base.length}}],joins:[],transformations:[],wordSum:base,dictationSentence:`We ${base} today.`,dictationTargetTokenIndex:1};}
export function edPreviewPool():EdLessonWord[]{return seeds.map(([base,word,sound,ipa,meaning,sentence,count,grammaticalFunction],i)=>{const baseCount=count-(sound==='id'?1:0),bf=baseFacts(base,baseCount);const facts:EdWordFacts={senseId:'fixture-sense',meaning,pronunciation:{id:'fixture-pron',ipa,spokenSyllableCount:count,stressPattern:count===1?'primary':'primary-unstressed'},spokenDivisions:word,parts:[{...bf.parts[0]},{id:'ed',kind:'suffix',sourceText:'ed',surfaceText:'ed',gloss:grammaticalFunction==='adjective'?'describes someone or something':'this happened in the past',displayRange:{start:base.length,end:word.length}}],joins:[{afterPartId:'base',beforePartId:'ed',joinType:'none'}],transformations:[],wordSum:`${base} + ed → ${word}`,dictationSentence:sentence,dictationTargetTokenIndex:sentence.toLowerCase().split(/\s+/).findIndex(t=>t.replace(/[.!?]/g,'')===word)};
 return {baseSource:base,canonicalWordId:`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,senseId:facts.senseId,pronunciationId:facts.pronunciation.id,pronunciationIpa:ipa,spokenSyllableCount:count,baseSpokenSyllableCount:baseCount,word,meaning,sound,microSkillKey:ED_SKILL_FOR_SOUND[sound],dictationSentence:sentence,dictationTargetTokenIndex:facts.dictationTargetTokenIndex,approvalRef:'SYNTHETIC_DEVELOPMENT_ONLY',facts,baseFacts:bf,baseCanonicalWordId:`10000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,base,stem:base,grammaticalFunction,learningItemId:null};});}
export function edPreviewFixture(assignmentKey='fixture:ed-sounds'){
 const pool=edPreviewPool();const items:LearningItemFact[]=pool.slice(0,4).map((w,i)=>({learningItemId:`fixture:item:${i}`,canonicalWordId:w.canonicalWordId,childId:'fixture-child',microSkillKey:w.microSkillKey,itemStatus:'pending',sourceKind:'verified_misspelling',sourceRef:'synthetic-only',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-21',rowStatus:'active'}));
 const selected=selectEdSoundsLesson({childId:'fixture-child',assignmentKey,pool,learningItems:items,allowOneWordBackup:false});if(!selected.ok)throw Error(selected.blockers.join(','));
 return compileEdLesson({selection:selected.lesson,pool,contrasts:[],authority:'dev_fixture'});
}
