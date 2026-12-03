import {greekAncestryPath,greekRootAncestryValid,type GreekRootAncestryFact} from '@/lib/adle/morphology/greek-root-ancestry';
import {greekRootWrittenFormValid,type GreekRootWrittenFormFact} from '@/lib/adle/morphology/greek-root-written-form';
import type {MultiSenseCsvBundle} from './multi-sense-csv';
import type {GreekReviewFamily} from './greek-root-lesson-review';

export type GreekProofRow={id:string;canonical_word_id:string;sense_id:string;sense_morphology_id:string;source_sense_reviewed_at:string;family_key:string;family_revision:number;component_part_id:string;withdrawn_at:string|null;proof:unknown};
/** Equivalent current-source guards to the proof views, reusing facts already
 * read for this queue. The native SQL compiler/publisher remains authoritative. */
export function currentGreekProof(row:GreekProofRow,bundle:MultiSenseCsvBundle|undefined,family:GreekReviewFamily|undefined,morphologyId:string|undefined,approved:boolean,kind:'ancestry'|'written'){
 if(!approved||row.withdrawn_at!==null||!bundle||!family?.approved||family.origin!=='Greek'||family.familyKey!==row.family_key||family.revision!==row.family_revision||row.canonical_word_id!==bundle.wordId||row.sense_morphology_id!==morphologyId||row.source_sense_reviewed_at!==bundle.sourceSenseReviewedAt)return false;
 const sense=bundle.senseSet.senses.find(s=>s.id===row.sense_id),analysis=bundle.analyses.find(a=>a.senseId===row.sense_id);
 if(!sense||sense.partOfSpeech==='root'||!analysis)return false;
 const word={canonicalWordId:row.canonical_word_id,senseId:row.sense_id,morphologyId,parts:analysis.parts,transformations:analysis.transformations};
 if(kind==='ancestry'){const p=row.proof as GreekRootAncestryFact;return !!p&&p.id===row.id&&greekAncestryPath(p)===row.component_part_id&&greekRootAncestryValid(p,word,family);}
 const p=row.proof as GreekRootWrittenFormFact;return !!p&&p.id===row.id&&p.componentPartId===row.component_part_id&&greekRootWrittenFormValid(p,word,family);
}
