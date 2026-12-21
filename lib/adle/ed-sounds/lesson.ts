import type { TeachingPagesConfig, TeachingPageConfig } from '@/components/adle/first-impression/teaching-pages';
import type { DegreeWord } from '../inflection/contracts';
import { auditCanonicalMorphology } from '@/lib/teaching-dictionary-manager/canonical-morphology';
import { ED_SOUNDS_ROUTE, ED_SOUNDS_CLUSTER, ED_SOUND_SKILLS, edSoundWordIssues, type EdSoundWord, type EdSoundsLesson, type EdFunction } from './contracts';
import { semanticJson } from '../inflection/semantic-json';

export type EdWordFacts = NonNullable<DegreeWord['facts']>;
export interface EdLessonWord extends EdSoundWord {
  meaningVariants?:readonly EdLessonWord[];
  facts: EdWordFacts;
  baseFacts: EdWordFacts;
  baseCanonicalWordId:string;
  base: string;
  /** Reviewed complete spelling immediately before adding -ed. */
  stem: string;
  grammaticalFunction: EdFunction;
  learningItemId: string | null;
}
export interface EdContrastWord {
  canonicalWordId: string;
  word: string;
  facts: EdWordFacts;
  approvalRef: string;
}
export interface EdLessonV1 extends EdSoundsLesson {
  contrastQuestionPolicy?: 'one_rotating_v1';
  authority: 'reviewed_content' | 'dev_fixture';
  microSkillKey: typeof ED_SOUND_SKILLS[number];
  words: readonly EdLessonWord[];
  balloonPool: readonly EdLessonWord[];
  contrasts: readonly EdContrastWord[];
  teaching: TeachingPagesConfig;
  reflectionPrompt: string;
}
export const ED_FUNCTION_COPY: Record<EdFunction,string> = {
  past_tense: 'It tells us about an action that happened in the past.',
  past_participle: 'It helps show that something has been done.',
  adjective: 'It describes someone or something.',
};
/** Shared approved copy. Spelling-change lessons can reuse this page unchanged. */
export function sharedEdIntroduction(): TeachingPageConfig {
  return {id:'why-ed',type:'teaching',centered:true,morphologyLayout:'rules',title:'What is the suffix -ed?',
    paragraphs:['The suffix -ed is a group of letters added to the end of a base word to change its meaning or grammatical function.'],
    highlightFocusWords:['-ed'],sections:[
      {heading:'It can show that something happened in the past.',paragraphs:[],comparison:{columns:['Base word','New word'],rows:[['walk','walked'],['jump','jumped']]}},
      {heading:'It can help describe a completed action.',paragraphs:[],comparison:{columns:['Base word','New word in context'],rows:[['finish','I have finished.'],['paint','The wall was painted.']]}},
      {heading:'It can form adjectives that describe someone or something.',paragraphs:[],comparison:{columns:['Base word','New word in context'],rows:[['frighten','A frightened child'],['talent','A talented singer']]}},
    ],callout:'Remember: Not every word ending in the letters ed contains a suffix. In bed, red and shed, these letters are part of the base word.'};
}
export function edTeachingPages(pool: readonly EdLessonWord[]): TeachingPageConfig[] {
  return [sharedEdIntroduction(), {id:'ed-sounds',type:'teaching',centered:true,title:'Three sounds, one spelling!',
    paragraphs:["The suffix -ed can be tricky because it doesn't always sound the way it is spelt!",'Sometimes our ears hear /d/, /t/ or /ɪd/, even though our eyes see -ed.'],
    edSoundExamples: ED_SOUND_SKILLS.map(skill=>({sound:skill===ED_SOUND_SKILLS[0]?'t' as const:skill===ED_SOUND_SKILLS[1]?'d' as const:'id' as const,
      words:(skill===ED_SOUND_SKILLS[0]?['jumped','missed','looked']:skill===ED_SOUND_SKILLS[1]?['played','called','cleaned']:['wanted','needed','started']).map(word=>{const w=pool.find(w=>w.word===word&&w.microSkillKey===skill);if(!w)throw Error('ed_teaching_example_not_published:'+word);return {word:w.word,senseId:w.senseId,ipa:w.pronunciationIpa};})})),
    callout:'So how do we know when to choose -ed instead of spelling the sound we hear?'},
    {id:'ed-detective',type:'teaching',centered:true,morphologyLayout:'rules',title:'Become a spelling detective!',
      paragraphs:["Don't let your ears trick you! Luckily, there are some brilliant clues to help you work out whether a word contains the suffix -ed."],sections:[
        {heading:'Clue 1 – Find the base word',paragraphs:['Can you hear a familiar base word with an ending added?'],examples:[{text:'jumped = jump + ed'},{text:'played = play + ed'},{text:'wanted = want + ed'}]},
        {heading:'Clue 2 – Investigate the meaning',paragraphs:['Look for one of the jobs that -ed performs.'],comparison:{columns:['Ask yourself','Example'],rows:[['Has an action happened in the past?','She jumped.'],['Has something been done?','I have cleaned.'],['Is it describing someone or something?','A talented singer.']]}},
        {heading:'Clue 3 – Watch out for sound impostors!',paragraphs:["Some words end in the same sounds but don't contain the suffix.",'Some irregular past-tense verbs, such as slept and sold, also have their own special spellings.'],comparison:{columns:['Contains -ed','Sound impostor'],rows:[['missed','mist'],['guessed','guest'],['banned','band'],['wanted','solid']]}},
      ],callout:'Top tip: Think about the meaning, not just the sound! If you recognise the suffix -ed, you already know how to spell its ending.'}];
}
export function edLessonWordIssues(w: EdLessonWord): string[] {
  const errors=edSoundWordIssues(w);
  if(w.baseSource!==w.facts?.parts.filter(p=>p.kind==='base').at(-1)?.sourceText)errors.push('canonical_base_context_required');
  if(w.meaningVariants?.some(v=>v.meaningVariants?.length||v.canonicalWordId!==w.canonicalWordId||v.word!==w.word||v.microSkillKey!==w.microSkillKey||v.senseId===w.senseId||edLessonWordIssues(v).length))errors.push("invalid_meaning_variant");
  if(!w.facts||!w.baseFacts||!w.baseCanonicalWordId||!w.base||!w.stem||!(w.grammaticalFunction in ED_FUNCTION_COPY)
    || w.facts.senseId!==w.senseId||w.facts.meaning!==w.meaning||w.facts.pronunciation.id!==w.pronunciationId
    || w.facts.pronunciation.ipa!==w.pronunciationIpa||w.facts.dictationSentence!==w.dictationSentence
    || w.facts.dictationTargetTokenIndex!==w.dictationTargetTokenIndex) errors.push('canonical_selected_facts_required');
  if(w.facts&&auditCanonicalMorphology({displayWord:w.word,parts:w.facts.parts,joins:w.facts.joins,linkedToFamily:true}).status!=='canonical')errors.push('canonical_parts_required');
  if(!w.word.endsWith('ed')||w.stem!==w.word.slice(0,-2))errors.push('reviewed_suffix_boundary_required');
  return errors;
}
export function compileEdLesson(input: {selection:EdSoundsLesson;pool:readonly EdLessonWord[];contrasts:readonly EdContrastWord[];authority?:EdLessonV1['authority'];contrastQuestionPolicy?:'one_rotating_v1'|'legacy_all_v1'}): EdLessonV1 {
  const words=input.selection.words.map(w=>{const source=input.pool.flatMap(p=>[p,...p.meaningVariants??[]]).find(p=>p.canonicalWordId===w.canonicalWordId&&p.senseId===w.senseId);if(!source)throw Error('ed_selected_sense_missing');return {...source,learningItemId:input.selection.targets.find(t=>t.canonicalWordId===w.canonicalWordId)?.learningItemId??null};});
  if(input.pool.some(w=>edLessonWordIssues(w).length)||input.contrasts.some(w=>!w.approvalRef||!w.facts?.meaning||!w.facts.dictationSentence))throw Error('ed_published_facts_incomplete');
  const selection={...input.selection};delete (selection as Partial<EdLessonV1>).contrastQuestionPolicy;
  return {...selection,...(input.contrastQuestionPolicy==='legacy_all_v1'?{}:{contrastQuestionPolicy:'one_rotating_v1' as const}),authority:input.authority??'reviewed_content',microSkillKey:input.selection.targets[0].microSkillKey,words,
    balloonPool:input.pool,contrasts:input.contrasts,teaching:{pages:edTeachingPages(input.pool),meetWords:{title:words.length===4?"Today's four words":"Today's six words",words:words.map(w=>({id:w.canonicalWordId,word:w.word,detail:w.meaning,label:`from ${w.base}`,audioSelection:{senseId:w.senseId,ipa:w.pronunciationIpa},wordParts:w.facts.parts.map(p=>p.sourceText),wordPartMeanings:w.facts.parts.map(p=>p.gloss)}))}},
    reflectionPrompt:'What will you remember about choosing -ed?'};
}
export function validateEdLesson(value:unknown,fixture=false): value is EdLessonV1 {
  try{const l=value as EdLessonV1;if(!l||l.schemaVersion!==1||l.routeId!==ED_SOUNDS_ROUTE||l.clusterKey!==ED_SOUNDS_CLUSTER||!l.assignmentKey||!['reviewed_content',...(fixture?['dev_fixture']:[])].includes(l.authority)
    ||![4,6].includes(l.words.length)||!l.targets.length||l.targets.length>l.words.length||new Set(l.words.map(w=>w.canonicalWordId)).size!==l.words.length||l.words.some(w=>edLessonWordIssues(w).length)
    ||ED_SOUND_SKILLS.some(s=>!l.balloonPool.some(w=>w.microSkillKey===s))||l.microSkillKey!==l.targets[0].microSkillKey
    ||l.targets.some(t=>!t.learningItemId||!l.words.some(w=>w.canonicalWordId===t.canonicalWordId&&w.senseId===t.senseId&&w.microSkillKey===t.microSkillKey&&w.learningItemId===t.learningItemId))
    ||l.words.some(w=>(w.learningItemId!==null)!==l.targets.some(t=>t.learningItemId===w.learningItemId))||new Set(l.targets.map(t=>t.learningItemId)).size!==l.targets.length)return false;
    const rebuilt=compileEdLesson({selection:l,pool:l.balloonPool,contrasts:l.contrasts,authority:l.authority,contrastQuestionPolicy:l.contrastQuestionPolicy??'legacy_all_v1'});return semanticJson(rebuilt)===semanticJson(l);
  }catch{return false;}
}
export function edFunctionQuestion(w:EdLessonWord){const answers=Object.entries(ED_FUNCTION_COPY).map(([id,text])=>({id,text}));return {id:`ed-function:${w.canonicalWordId}`,kind:'why' as const,prompt:'What has -ed done to this word?',options:[...answers,{id:'plural',text:'It makes the word plural.'}],correctOptionId:w.grammaticalFunction,explanation:ED_FUNCTION_COPY[w.grammaticalFunction]};}
export interface EdSpellingQuestion {id:string;stage:number;wordId:string;sentence:string;answer:string;options:readonly {id:string;text:string}[];explanation:string;ipa:string;senseId:string;practice:boolean}
/** Wrong spellings are orthographic choices, never fabricated Dictionary entries. */
export function edSpellingQuestions(l:EdLessonV1): EdSpellingQuestion[] {
  const seed=[...l.assignmentKey].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
  const selectedContrast=l.contrasts.length?l.contrasts[seed%l.contrasts.length]:undefined;
  const contrastStage=seed%l.words.length;
  return l.words.flatMap((w,stage)=>[{id:`target:${w.canonicalWordId}`,stage,wordId:w.canonicalWordId,sentence:w.dictationSentence,answer:w.word,
    options:['t','ed','id'].map(ending=>{const host=w.facts.parts.slice(0,-1).map(p=>p.sourceText).join('');const form=ending==='ed'?w.word:`${host}${ending}`;return {id:form,text:form};}),explanation:`${w.meaning} ${ED_FUNCTION_COPY[w.grammaticalFunction]}`,ipa:w.pronunciationIpa,senseId:w.senseId,practice:false},
    ...(l.contrastQuestionPolicy==='one_rotating_v1'?(stage===contrastStage&&selectedContrast?[selectedContrast]:[]):l.contrasts.slice(stage,stage+1)).map(c=>({id:`contrast:${c.canonicalWordId}`,stage,wordId:c.canonicalWordId,sentence:c.facts.dictationSentence,answer:c.word,
      options:[{id:c.word,text:c.word},{id:({mist:'missed',guest:'guessed',band:'banned'} as Record<string,string>)[c.word]??(c.word.endsWith('id')?`${c.word.slice(0,-2)}ed`:`${c.word}ed`),text:({mist:'missed',guest:'guessed',band:'banned'} as Record<string,string>)[c.word]??(c.word.endsWith('id')?`${c.word.slice(0,-2)}ed`:`${c.word}ed`)}],explanation:`${c.facts.meaning} This word does not contain the suffix -ed.`,ipa:c.facts.pronunciation.ipa,senseId:c.facts.senseId,practice:true}))]);
}
