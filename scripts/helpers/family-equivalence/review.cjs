/* eslint-disable @typescript-eslint/no-require-imports -- Node staging regression uses the existing CommonJS database harness. */
const assert=require('node:assert/strict');
/** Explicit review facts supplied by an authorised editor; no text similarity inference. */
function reviewedEquivalence({wordId,oldFamilyKey,canonicalFamilyKey,oldSenseId,canonicalSenseId,senseSet,morphology,actor,source,reason}) {
 const oldSense=senseSet.senses.find(s=>s.id===oldSenseId),canonicalSense=senseSet.senses.find(s=>s.id===canonicalSenseId);
 assert(oldSense&&canonicalSense&&oldSense.id!==canonicalSense.id&&reason&&actor&&source);
 const shot=id=>{const m=morphology.find(m=>m.sense_id===id);assert(m);return{id:m.id,parts:m.morphology_parts,joins:m.morphology_joins,transformations:m.morphology_transformations,wordSum:m.word_sum}};
 return{kind:'reviewed_equivalent_base_meaning',decision:'same_lexical_meaning',canonicalWordId:wordId,oldFamilyKey,canonicalFamilyKey,oldSense,canonicalSense,oldPronunciation:senseSet.pronunciations.find(p=>p.id===oldSense.pronunciationId),canonicalPronunciation:senseSet.pronunciations.find(p=>p.id===canonicalSense.pronunciationId),oldMorphology:shot(oldSenseId),canonicalMorphology:shot(canonicalSenseId),reviewedBy:actor,sourceReference:source,reason};
}
module.exports={reviewedEquivalence};
