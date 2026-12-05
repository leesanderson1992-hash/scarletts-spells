type Example={affix:string;base:string;word:string;meaning:string};
type Introduction={examples:readonly Example[];spellingRules?:readonly string[]};
/** Keep authored instructions, replacing their embedded word examples from
 * the same canonical pool used by target and practice activities. */
export function canonicalSuffixIntroduction<T extends Introduction>(intro:T,words:readonly {
 displayWord:string;affixVariant?:string;semanticBaseText:string;derivedMeaning:string;
}[]):T{
 const mapped=intro.examples.map(old=>{
  const eligible=words.filter(w=>w.affixVariant===old.affix);
  const word=eligible.find(w=>w.displayWord===old.word)??[...eligible].sort((a,b)=>a.displayWord.localeCompare(b.displayWord,'en-GB'))[0];
  return {old,current:word?{affix:old.affix,base:word.semanticBaseText,word:word.displayWord,meaning:word.derivedMeaning}:undefined};
 });
 const rules=intro.spellingRules?.flatMap(rule=>{
  let current=rule;
  for(const example of mapped){
   const forms=[example.old.base+' → '+example.old.word,example.old.base+'- → '+example.old.word];
   if(!example.current&&forms.some(form=>current.includes(form)))return [];
   if(example.current)for(const form of forms)current=current.replaceAll(form,example.current.base+' → '+example.current.word);
  }
  return [current];
 });
 return {...intro,examples:mapped.flatMap(m=>m.current?[m.current]:[]),...(rules?{spellingRules:rules}:{})};
}
