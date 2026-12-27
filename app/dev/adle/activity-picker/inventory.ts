import rawCode from "./code-inventory.json";
import rawLive from "./skill-inventory.json";
import type { ActivityCatalogueEntry } from "@/lib/adle/activity-catalogue";

type CodeInventory={auditedAt:string;sourceSha:string;registrations:{concept:string;mode:string;component:string|null}[];catalogue:ActivityCatalogueEntry[];routes:{id:string;version:string;skills:string[];activities:string[];state:string;activationAuthority:string}[]};
type Skill={key:string;name:string;cluster:string;family:string;practiceRoute:string;templates:string[];assignable:boolean;active:boolean};
const code=rawCode as unknown as CodeInventory;
const live=rawLive as {auditedAt:string;source:string;skills:Skill[]};

export type PickerEntry = {
  id: string; concept: string; mode: string; name: string; purpose: string;
  status: "Implemented" | "Compatibility" | "Catalogue only";
  component: string | null; skills: string[]; routes: string[]; inputs: string[];
  group?: string; candidate?: string; href?: string; special?: string; note: string;
};
const concepts: Record<string,string> = { INTRODUCTION:"introduction",READING_PAGE:"introduction",MEANING_DISCOVERY:"discovery",WORD_FAMILY_REVEAL:"family_reveal",CLEAVER:"cleaver",WORD_ASSEMBLY:"word_build",SCRABBLE:"word_build",COMPOUND_JIGSAW:"compound_jigsaw",MEANING_MATCH:"meaning_match",MEANING_SORT:"meaning_sort",COVER_CHECK:"cover_check",DICTATION:"dictation",LESSON_REFLECTION:"reflection",CALL_IT_TO_DINNER:"call_it_to_dinner",VOWEL_DETECTIVE:"vowel_detective" };
const candidate: Record<string,[string,string]> = { INTRODUCTION:["teaching","teaching-pages"],READING_PAGE:["teaching","teaching-pages"],MEANING_DISCOVERY:["meaning","discovery"],WORD_FAMILY_REVEAL:["teaching","family-reveal"],CLEAVER:["split","base-cleave"],WORD_ASSEMBLY:["build","prefix-build"],COMPOUND_JIGSAW:["build","compound-generalized"],MEANING_MATCH:["meaning","meaning-connection"],MEANING_SORT:["meaning","bin-sort"],COVER_CHECK:["spell","cover-check"],DICTATION:["spell","generic-dictation"],LESSON_REFLECTION:["reflection","morphology-reflection"],COLD_WORD_RECALL:["spell","review-cold-recall"],ERROR_REPAIR:["spell","error-repair"] };
const modeNames: Record<string,string> = {teaching_page:"Teaching pages and Meet the Words",historical_generic_read_only:"Historical introduction",prefix:"Meaning discovery · prefix",suffix:"Meaning discovery · suffix",base_led_family:"Word family reveal",find_boundaries:"Cleaver · find boundaries",isolate_component:"Cleaver · isolate the base",transform_target:"Cleaver · comparison transformation",ing_transform_target:"Cleaver · -ing / -ed spelling change",ed_transform_target:"Cleaver · -ed spelling and word function",ed_spelling_choice:"Choose your spelling · rocket",ending_sound:"Balloon Burst · ending sounds",timed_sentence_choice:"Balloon Pop · sentence choice",definition_word_builder:"Build · word parts",sentence_suffix:"Build · sentence suffix",sentence_whole_word:"Build · whole comparison word",ing_tiles:"Scrabble · -ing tiles",jigsaw_multi_target:"Compound Jigsaw",word_to_definition:"Meaning Match · definitions",component_clues:"Meaning Match · component clues",comparison_relationship:"Meaning Match · irregular comparison",historical_free_response:"Historical meaning response",meaning:"Sort by meaning",prefix_form:"Sort by prefix form",whole_word:"Cover Check · whole word",component_marked:"Cover Check · marked parts",ratio_close_policy:"Cover Check · close-answer policy",whole_sentence:"Dictation · whole sentence",target_token:"Dictation · target word feedback",target_span:"Dictation · target span feedback",single_word_gap:"Dictation · one word gap",two_word_gaps:"Dictation · two word gaps",paired_word_gaps:"Dictation · paired comparisons",standard_lesson_reflection:"Lesson Reflection",surface_to_source:"Spelling transformation reveal",scheduled_review:"Cold recall · scheduled review",diagnostic_probe:"Cold recall · diagnostic",reveal_hide_retry:"Error repair · reveal, hide, retry",child_authored_cue:"Make a memory cue",first_impression_transfer:"Historical free writing · first impression",review_transfer:"Historical free writing · review",compatibility_noop:"Retired review sort"};
const compatibility = new Set(["historical_generic_read_only","historical_free_response","first_impression_transfer","review_transfer","compatibility_noop"]);
const fixture=(concept:string,mode:string):Partial<PickerEntry>=>{
  if(mode==='suffix')return{href:'/dev/adle/dynamic-affix-v3',note:'Complete suffix lesson preview. Continue past teaching to the discovery activity.'};
  if(mode==='historical_generic_read_only')return{group:'teaching',candidate:'intro-activity'};
  if(mode==='ed_spelling_choice')return{special:'ed-rocket'};
  if(mode==='ending_sound')return{special:'ed-balloons'};
  if(mode==='ed_transform_target')return{special:'ed-cleaver'};
  if(mode==='timed_sentence_choice')return{special:'balloons'};
  if(mode==='ing_tiles')return{href:'/dev/adle/ing-endings?task=scrabble'};
  if(mode==='ing_transform_target')return{href:'/dev/adle/ing-endings?task=cleaver'};
  if(['transform_target','sentence_suffix'].includes(mode))return{special:'comparison-'+mode};
  if(mode==='comparison_relationship'||mode==='sentence_whole_word')return{href:'/dev/adle/comparative-superlative',note:'Open the irregular comparison rule in this complete lesson preview.'};
  if(['paired_word_gaps','two_word_gaps','single_word_gap'].includes(mode))return{special:mode};
  if(mode==='surface_to_source')return{special:'transformation'};
  if(concept==='CALL_IT_TO_DINNER')return{href:'/dev/adle/call-it-to-dinner'};
  if(concept==='VOWEL_DETECTIVE')return{href:'/dev/adle/family-tree-detective'};
  if(concept==='MEMORY_CUE'||mode==='historical_free_response')return{special:'memory'};
  const match=candidate[concept];return match?{group:match[0],candidate:mode==='prefix_form'?'prefix-form-sort':mode==='diagnostic_probe'?'diagnostic-cold-recall':match[1]}:{};
};
export const activities: PickerEntry[] = code.registrations.map(r=>{
  const c=code.catalogue.find(c=>c.activityKey===r.concept);
  const routes=code.routes.filter(route=>route.activities.includes(concepts[r.concept]));
  return {id:`${r.concept}.${r.mode}`,concept:r.concept,mode:r.mode,name:modeNames[r.mode]||r.mode.replaceAll('_',' '),purpose:c?.pedagogicalPurpose|| (r.concept==='CALL_IT_TO_DINNER'?'Say and hear reviewed syllables, then notice the target letters.':'Find missing vowel letters using a related word family.'),status:compatibility.has(r.mode)?'Compatibility':'Implemented',component:r.component,skills:[...new Set([...(c?.usedByMicroSkills||[]),...routes.flatMap(r=>r.skills)])],routes:routes.map(r=>r.id),inputs:c?[...c.requiredInputs]:['Reviewed word-level activity annotations'],note:'Real component with illustrative fixture content. Association does not certify mode eligibility or live activation.',...fixture(r.concept,r.mode)};
});
for(const c of code.catalogue.filter(c=>!activities.some(a=>a.concept===c.activityKey))){activities.push({id:c.activityKey+'.reference',concept:c.activityKey,mode:'reference',name:c.displayName,purpose:c.pedagogicalPurpose,status:c.activityKey==='READING_PAGE'?'Implemented':c.status==='COMPATIBILITY_ONLY'?'Compatibility':'Catalogue only',component:c.canonicalComponent,skills:[...c.usedByMicroSkills],routes:[...c.usedByRoutes],inputs:[...c.requiredInputs],note:c.notes||c.whenNotToUse,...fixture(c.activityKey,'reference')});}
const extra: [string,string,string,string,string][] = [
 ['ROOT_TREE','Growing root-family tree','Explore root families and build related words.','latin_root_word_lab','/dev/adle/latin-roots'],
 ['SPELL_CLASS','Latin roots · Spell Class','Retrieve spellings in the Latin-root lesson’s spelling stage.','latin_root_word_lab','/dev/adle/latin-roots?stage=spell'],
 ['GREEK_TREE','Greek roots · olive tree','Explore the themed root-family tree.','greek_root_word_lab','/dev/adle/greek-roots'],
 ['FORGE','Meaning Forge','Build and explain meaning in the Greek-root lesson.','greek_root_word_lab','/dev/adle/greek-roots'],
 ['HOMOPHONE_CONTEXT','Homophone sentence choices','Use sentence context to choose the correct homophone.','homophone_contextual_choice','/dev/adle/homophone-convergence'],
 ['REVIEW_CONUNDRUM','Review · Spelling Conundrum','Try the existing review wheel and spelling challenge.','review','/dev/adle/review-conundrum'],
 ['REVIEW_WRITING','Review · Writing Challenge','Use target spellings in writing through the disposable development gateway.','review','/dev/adle/review-writing-challenge'],
];
for(const[id,name,purpose,route,href]of extra)activities.push({id,concept:id,mode:'lesson_context',name,purpose,status:'Implemented',component:'Existing specialist lesson renderer',skills:code.routes.filter(r=>r.id===route).flatMap(r=>r.skills),routes:[route],inputs:['Reviewed specialist lesson content'],href,note:'Complete lesson preview. Navigate to this activity within the lesson; sample content may still require editorial review.'});
activities.push({id:'ARCHERY',concept:'BALLOON_POP',mode:'archery',name:'Archery · untimed spelling choice',purpose:'Choose the correct spelling with the existing Archery presentation.',status:'Implemented',component:'BalloonPop / ArcheryArena',skills:code.routes.filter(r=>r.id==='greek_root_word_lab').flatMap(r=>r.skills),routes:['greek_root_word_lab'],inputs:['Spelling choices','Correct answer'],special:'archery',note:'Actual Archery renderer with a synthetic round.'});
activities.push({id:'DISCUS',concept:'MEANING_MATCH',mode:'discus',name:'Discus Throw · Meaning Match',purpose:'Connect words and meanings through the Greek-root presentation.',status:'Implemented',component:'MeaningConnectionActivity',skills:code.routes.filter(r=>r.id==='greek_root_word_lab').flatMap(r=>r.skills),routes:['greek_root_word_lab'],inputs:['Words and meanings'],special:'discus',note:'Actual themed Meaning Match renderer with synthetic words.'});
export const skills=live.skills;
export const audit={at:live.auditedAt,bindings:code.registrations.length,routes:code.routes.length,catalogueConcepts:code.catalogue.length,codeSha:code.sourceSha};
export function associated(entry:PickerEntry,key:string){const skill=skills.find(s=>s.key===key),c=code.catalogue.find(c=>c.activityKey===entry.concept);return entry.skills.includes(key)||Boolean(skill?.templates.some(t=>c?.templateKeys.includes(t)));}
