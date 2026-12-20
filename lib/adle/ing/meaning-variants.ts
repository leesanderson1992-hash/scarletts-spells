import type {IngDictionaryWordV1} from './contracts';
/** Stable per issued lesson, with exactly one selected meaning per spelling. */
export function selectIngMeaningVariants(words: readonly IngDictionaryWordV1[], seed: string) {
  return words.map(word=>{
    const {meaningVariants,...primary}=word;
    const variants: IngDictionaryWordV1[]=[primary,...meaningVariants??[]];
    let hash=0;for(const char of `${seed}:${word.canonicalWordId}`)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
    const selected={...variants[hash%variants.length]};
    delete selected.meaningVariants;
    return selected;
  });
}
