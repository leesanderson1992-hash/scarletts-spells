/** Historical -s identities stay stable; -es has separate release authority. */
export const PLURAL_DEFINITIONS = {
 D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS:{skill:'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS',ending:'irregular',route:'irregular_plural_word_lab',routeKey:'irregular_plural_word_lab:v1',members:'irregular_plural_word_members',reading:'irregular_plural_reading_v1',payload:'irregular_plural_lesson_v1',adapter:'irregular_plural_v1',renderer:'irregular_plural_guided',choices:'teaching_dictionary_current_plural_irregular_choices',label:'Irregular plurals'},
 D4_INF_PLURALS_S:{skill:'D4_INF_PLURALS_S',ending:'s',route:'plural_s_word_lab',routeKey:'plural_s_word_lab:v1',members:'plural_s_word_members',reading:'plural_s_reading_v1',payload:'plural_s_lesson_v1',adapter:'plural_s_v1',renderer:'plural_s_guided',choices:'teaching_dictionary_current_plural_s_choices',label:'Regular plurals with -s'},
 D4_INF_PLURALS_ES:{skill:'D4_INF_PLURALS_ES',ending:'es',route:'plural_es_word_lab',routeKey:'plural_es_word_lab:v1',members:'plural_es_word_members',reading:'plural_es_reading_v1',payload:'plural_es_lesson_v1',adapter:'plural_es_v1',renderer:'plural_es_guided',choices:'teaching_dictionary_current_plural_es_choices',label:'Plurals with -es'},
 D4_INF_PLURALS_IES:{skill:'D4_INF_PLURALS_IES',ending:'ies',route:'plural_ies_word_lab',routeKey:'plural_ies_word_lab:v1',members:'plural_ies_word_members',reading:'plural_ies_reading_v1',payload:'plural_ies_lesson_v1',adapter:'plural_ies_v1',renderer:'plural_ies_guided',choices:'teaching_dictionary_current_plural_ies_choices',label:'Plurals with -ies'},
 D4_INF_PLURALS_VES:{skill:'D4_INF_PLURALS_VES',ending:'ves',route:'plural_ves_word_lab',routeKey:'plural_ves_word_lab:v1',members:'plural_ves_word_members',reading:'plural_ves_reading_v1',payload:'plural_ves_lesson_v1',adapter:'plural_ves_v1',renderer:'plural_ves_guided',choices:'teaching_dictionary_current_plural_ves_choices',label:'Plurals with -ves'},
} as const;
export type PluralSkill=keyof typeof PLURAL_DEFINITIONS;
export type PluralDefinition=typeof PLURAL_DEFINITIONS[PluralSkill];
export function pluralDefinition(skill:PluralSkill='D4_INF_PLURALS_S'):PluralDefinition {
 const value=PLURAL_DEFINITIONS[skill];if(!value)throw Error('Unknown plural skill.');return value;
}
export function isPluralSkill(value:unknown):value is PluralSkill{return typeof value==='string'&&Object.hasOwn(PLURAL_DEFINITIONS,value);}
export function pluralSkillForRoute(route:unknown):PluralSkill|null{return route==='irregular_plural_word_lab'?'D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS':route==='plural_s_word_lab'?'D4_INF_PLURALS_S':route==='plural_es_word_lab'?'D4_INF_PLURALS_ES':route==='plural_ies_word_lab'?'D4_INF_PLURALS_IES':route==='plural_ves_word_lab'?'D4_INF_PLURALS_VES':null;}
export function pluralSpellingApplies(word:string,base:string,ending:'s'|'es'|'ies'|'ves'){
 if(ending==='ves')return /(?:[^f]f|fe)$/.test(base)&&word===(base.endsWith('fe')?base.slice(0,-2):base.slice(0,-1))+'ves';
 if(ending==='ies')return /[^aeiou]y$/i.test(base)&&word===base.slice(0,-1)+'ies';
 return word===base+ending&&(ending==='es'?/(s|sh|ch|x|z)$/i.test(base)&&!['quiz','fez'].includes(base):!/(s|sh|ch|x|z|[^aeiou]y)$/i.test(base));
}
