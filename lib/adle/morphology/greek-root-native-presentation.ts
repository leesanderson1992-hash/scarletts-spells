import { greekRootComponent, greekRootTreeParts } from './greek-root-ancestry';
import type { CompiledGreekRootSnapshotV3 } from './greek-root-snapshot';
import type { GreekRootReviewContent, GreekRootReviewWord } from '@/components/adle/morphology/greek-root-review-content';
export function greekNativePresentation(s:CompiledGreekRootSnapshotV3):GreekRootReviewContent{
 const l=s.payload.resolvedLesson;
 return {id:l.contentVersion,families:l.facts.families.map(f=>({id:f.familyKey,root:f.root,meaning:f.meaning})),words:l.facts.words.map((w,i)=>({id:w.canonicalWordId,word:w.spelling,definition:w.definition,sentence:w.sentence,familyId:l.roster[i].familyKey,wordSum:w.wordSum,parts:structuredClone(w.parts),...(w.rootAncestry?{treeParts:greekRootTreeParts(w,l.roster[i].componentPartId)}:{}),targetFamilyComponent:{partId:l.roster[i].componentPartId,displayRange:structuredClone(greekRootComponent(w,l.roster[i].componentPartId).displayRange)},apollo:{options:structuredClone(s.payload.teaching.archery.choices[i].options)}}))};
}

/** Root isolation exposes reviewed ancestry; Forge still uses primary parts. */
export function greekNativeRootSplit(word: GreekRootReviewWord) {
 const parts = word.treeParts ?? word.parts;
 return {
  components: parts.map(part => part.surfaceText),
  componentMeanings: parts.map(part => part.gloss),
  isolatedComponentIndex: parts.findIndex(part => part.id === word.targetFamilyComponent.partId),
 };
}
