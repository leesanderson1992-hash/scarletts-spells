import type {MultiSenseCsvBundle} from './multi-sense-csv';

/** A membership label is not a new meaning/parts approval. Reuse only the
 * same approved component and family; a different family needs explicit review. */
export function reusablePluralWorkbookFacts(incoming:MultiSenseCsvBundle,current:MultiSenseCsvBundle|undefined,replaced:readonly string[],allowComponentAdditions=false){
 if(!current||replaced.some(field=>field!=='family links'))return null;
 if(allowComponentAdditions){
  const links=(a:MultiSenseCsvBundle['analyses'][number])=>a.familyLinks?.length?a.familyLinks:a.familyKey?[{familyKey:a.familyKey,componentPartId:a.componentPartId,relationshipKind:a.relationshipKind}]:[];
  const additive=incoming.analyses.every(a=>{const saved=current.analyses.find(s=>s.senseId===a.senseId);return !!saved&&links(saved).every(old=>links(a).some(next=>next.familyKey===old.familyKey&&next.componentPartId===old.componentPartId));});
  // The environment-bound -ies component RPC validates each explicitly selected new link.
  // Keep every existing membership; removals/replacements need separate review.
  if(additive)return {...incoming,sourceSenseReviewedAt:current.sourceSenseReviewedAt};
  return null;
 }
 const same=incoming.analyses.every(a=>{const saved=current.analyses.find(s=>s.senseId===a.senseId);return !!saved&&a.familyKey===saved.familyKey&&a.componentPartId===saved.componentPartId;});
 if(!same)return null;
 return {...incoming,sourceSenseReviewedAt:current.sourceSenseReviewedAt,analyses:incoming.analyses.map(a=>{
  const saved=current.analyses.find(s=>s.senseId===a.senseId)!;
  return {...a,familyKey:saved.familyKey,componentPartId:saved.componentPartId,relationshipKind:saved.relationshipKind,...(saved.familyLinks?{familyLinks:saved.familyLinks}:{})};
 })};
}
