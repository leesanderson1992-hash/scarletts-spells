import {ingReviewEnvironment} from './ing-staging-scope';
import {isPluralWorkbookSkill} from './plural-workbook-contract';
export function pluralNativeWorkbookEnabled(skill:unknown){
 return isPluralWorkbookSkill(skill)&&ingReviewEnvironment()==='staging'&&process.env.ADLE_PLURAL_NATIVE_WORKBOOK==='enabled';
}
