import type {PluralSkill} from '@/lib/adle/plurals/definition';
import {ingReviewEnvironment} from './ing-staging-scope';
import {isPluralWorkbookSkill,ES_PLURAL_SKILL,IES_PLURAL_SKILL,VES_PLURAL_SKILL} from './plural-workbook-contract';

/** Bind every native plural operation to the configured database/environment. */
export const pluralReviewEnvironment = ingReviewEnvironment;
export function requirePluralReviewEnvironment(){
 const environment=pluralReviewEnvironment();
 if(!environment)throw Error('Choose a configured regular plural Dictionary environment.');
 return environment;
}
export function pluralNativeWorkbookEnabled(skill:unknown):skill is PluralSkill{
 if(skill==='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS')return pluralReviewEnvironment()==='staging'&&process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'')==='https://qkpjbajicacbrphthibk.supabase.co'&&process.env.ADLE_IRREGULAR_PLURAL_NATIVE_WORKBOOK==='enabled';
 if(skill===VES_PLURAL_SKILL)return pluralReviewEnvironment()!==null&&process.env.ADLE_PLURAL_VES_NATIVE_WORKBOOK==='enabled';
 if(skill===IES_PLURAL_SKILL)return pluralReviewEnvironment()!==null&&process.env.ADLE_PLURAL_IES_NATIVE_WORKBOOK==='enabled';
 if(skill===ES_PLURAL_SKILL)return pluralReviewEnvironment()!==null&&process.env.ADLE_PLURAL_ES_NATIVE_WORKBOOK==='enabled';
 return isPluralWorkbookSkill(skill)&&pluralReviewEnvironment()!==null&&process.env.ADLE_PLURAL_NATIVE_WORKBOOK==='enabled';
}
