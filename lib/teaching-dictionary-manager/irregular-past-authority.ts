import type {MultiSenseCsvBundle} from './multi-sense-csv';
import {semanticJson} from '@/lib/adle/inflection/semantic-json';
/** Explicit reuse is resolved on the server, never from editable workbook cells. */
export function preserveApprovedPastMeanings(incoming:MultiSenseCsvBundle,current:MultiSenseCsvBundle|undefined,reuse:{wordId:string;sourceRevision:string;senseIds:readonly string[]}|undefined){
 if(!reuse)return incoming;
 // A legacy-only meaning remains in its original approved storage. Do not turn
 // that old definition into a newly approved, analysis-free canonical sense.
 if(!reuse.sourceRevision){
   if(incoming.wordId!==reuse.wordId||current?.senseSet.senses.some(s=>reuse.senseIds.includes(s.id)))throw Error('This legacy meaning now has a structured revision. Download a fresh workbook.');
   return incoming;
 }
 if(!current||current.wordId!==reuse.wordId||incoming.wordId!==reuse.wordId||current.sourceSenseReviewedAt!==reuse.sourceRevision)throw Error('The reused meaning changed since export. Download a fresh workbook; no old facts have been restored.');
 const meanings=reuse.senseIds.map(id=>{const s=current.senseSet.senses.find(s=>s.id===id);if(!s||incoming.senseSet.senses.some(s=>s.id===id))throw Error('The reused meaning identity is invalid.');return s;});
 const pronunciations=[...incoming.senseSet.pronunciations];
 for(const s of meanings){const p=current.senseSet.pronunciations.find(p=>p.id===s.pronunciationId);if(!p)throw Error('The reused meaning has no saved pronunciation.');const match=pronunciations.find(q=>q.id===p.id);if(match&&semanticJson(match)!==semanticJson(p))throw Error('A reused meaning shares an edited pronunciation. Review that meaning explicitly.');if(!match)pronunciations.push(p);}
 const analyses=[...incoming.analyses,...current.analyses.filter(a=>reuse.senseIds.includes(a.senseId)).map(a=>({...a,requestedSkillKeys:[]}))];
 return {...incoming,senseSet:{senses:[...incoming.senseSet.senses,...meanings],pronunciations},analyses};
}
