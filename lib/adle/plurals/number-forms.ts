/** Published Dictionary grammar for one selected noun meaning. Never infer
 * grammatical number from a spelling or from a component-local word list. */
export interface NounNumberForms {
 singular: readonly string[];
 plural: readonly string[];
 context: {id:string;senseId:string;number:'plural';sentence:string;targetTokenIndex:number};
}
export const IRREGULAR_PLURAL_SKILL='D4_INF_IRREGULAR_INFLECTIONS_IRREGULAR_PLURALS' as const;
export function validNounNumberForms(value:unknown):value is NounNumberForms{
 const v=value as NounNumberForms;
 const forms=(a:unknown)=>Array.isArray(a)&&a.length>=1&&a.length<=2&&new Set(a).size===a.length&&a.every(s=>typeof s==='string'&&/^[a-z]+(?:-[a-z]+)*$/.test(s));
 return !!v&&forms(v.singular)&&forms(v.plural)&&!!v.context&&typeof v.context.id==='string'&&!!v.context.id&&typeof v.context.senseId==='string'&&!!v.context.senseId&&v.context.number==='plural'&&typeof v.context.sentence==='string'&&!!v.context.sentence&&Number.isInteger(v.context.targetTokenIndex)&&v.context.targetTokenIndex>=0;
}
export function nounNumberBin(spelling:string,forms:Pick<NounNumberForms,'singular'|'plural'>){
 const singular=forms.singular.includes(spelling),plural=forms.plural.includes(spelling);
 if(!singular&&!plural)throw Error('noun_number_form_not_reviewed');
 return singular&&plural?'both':singular?'singular':'plural';
}
/** Mask exactly the governed token, preserving punctuation and repeated words. */
export function sentenceGap(sentence:string,index:number,word:string){
 const tokens=[...sentence.matchAll(/[\p{L}]+(?:['’ʼ-][\p{L}]+)*/gu)],token=tokens[index];
 if(!token||token[0].toLocaleLowerCase('en-GB')!==word.toLocaleLowerCase('en-GB'))throw Error('plural_context_target_mismatch');
 return sentence.slice(0,token.index)+'_____'+sentence.slice(token.index!+token[0].length);
}
