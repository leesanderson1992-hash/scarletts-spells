import type {MultiSenseCsvBundle} from './multi-sense-csv';

/** A membership label is not a new meaning/parts approval. Reuse only the
 * same approved component and family; a different family needs explicit review. */
export function reusablePluralWorkbookFacts(incoming:MultiSenseCsvBundle,current:MultiSenseCsvBundle|undefined,replaced:readonly string[]){
 if(!current||replaced.some(field=>field!=='family links'))return null;
 const same=incoming.analyses.every(a=>{const saved=current.analyses.find(s=>s.senseId===a.senseId);return !!saved&&a.familyKey===saved.familyKey&&a.componentPartId===saved.componentPartId;});
 if(!same)return null;
 return {...incoming,sourceSenseReviewedAt:current.sourceSenseReviewedAt,analyses:incoming.analyses.map(a=>{
  const saved=current.analyses.find(s=>s.senseId===a.senseId)!;
  return {...a,familyKey:saved.familyKey,componentPartId:saved.componentPartId,relationshipKind:saved.relationshipKind,...(saved.familyLinks?{familyLinks:saved.familyLinks}:{})};
 })};
}
