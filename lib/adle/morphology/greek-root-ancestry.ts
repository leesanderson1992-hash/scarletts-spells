import { fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { latinRootMorphologyBlocker } from './latin-root-morphology';
import type { GreekRootFamilyFact, GreekRootWordFact } from './greek-root-canonical';

type Part = GreekRootWordFact['parts'][number];
/** Reference-only analysis of one exact base component, never a teaching word. */
export interface GreekRootAncestryFact {
 id:string; canonicalWordId:string; senseId:string; morphologyId:string; basePartId:string;
 familyKey:string; familyRevision:number; rootPartId:string; meaning:string;
 parts:Part[]; joins:unknown[]; transformations:unknown[]; wordSum:string;
 reviewedAt:string; approvalRef:string; sourceFingerprint:string;
}
const text=(v:unknown):v is string=>typeof v==='string'&&!!v.trim();
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const exact=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&Object.keys(v).every(k=>keys.includes(k));
export const greekAncestryPath=(a:Pick<GreekRootAncestryFact,'basePartId'|'rootPartId'>)=>`${a.basePartId}/${a.rootPartId}`;
export function greekRootAncestryValid(a:GreekRootAncestryFact,w:Pick<GreekRootWordFact,'canonicalWordId'|'senseId'|'morphologyId'|'parts'>,f:Pick<GreekRootFamilyFact,'familyKey'|'revision'|'root'|'meaning'>):boolean{
 try{
 if(!exact(a,['id','canonicalWordId','senseId','morphologyId','basePartId','familyKey','familyRevision','rootPartId','meaning','parts','joins','transformations','wordSum','reviewedAt','approvalRef','sourceFingerprint'])||!uuid(a.id)||a.canonicalWordId!==w.canonicalWordId||a.senseId!==w.senseId||a.morphologyId!==w.morphologyId||a.familyKey!==f.familyKey||a.familyRevision!==f.revision||!text(a.basePartId)||!text(a.rootPartId)||a.basePartId.includes('/')||a.rootPartId.includes('/')||!text(a.meaning)||!text(a.approvalRef)||!text(a.reviewedAt)||!Number.isFinite(Date.parse(a.reviewedAt)))return false;
 const {sourceFingerprint,...body}=a;if(sourceFingerprint!==fingerprintSnapshotValue(body))return false;
 if(w.parts.some(p=>p.id.includes('/'))||a.parts.some(p=>p.id.includes('/')))return false;
 const bases=w.parts.filter(p=>p.id===a.basePartId);if(bases.length!==1)return false;const base=bases[0];
 if(base.kind!=='base'||base.sourceText!==base.surfaceText||base.gloss!==a.meaning||a.parts.length<1||a.parts.length>8||a.transformations.length||a.parts.some(p=>p.sourceText!==p.surfaceText))return false;
 let offset=0;for(const p of a.parts){if(!exact(p,['id','kind','sourceText','surfaceText','gloss','displayRange'])||!text(p.gloss)||!exact(p.displayRange,['start','end'])||p.displayRange.start!==offset||p.displayRange.end!==offset+p.surfaceText.length)return false;offset=p.displayRange.end;}
 const root=a.parts.find(p=>p.id===a.rootPartId);if(root?.gloss!==f.meaning)return false;
 return a.wordSum===`${a.parts.map(p=>p.sourceText).join(' + ')} → ${base.sourceText}`&&!latinRootMorphologyBlocker({spelling:base.sourceText,root:f.root,componentPartId:a.rootPartId,parts:a.parts,joins:a.joins,transformations:a.transformations});
 }catch{return false;}
}
/** The primary word structure is unchanged; this resolves a reviewed inner root. */
export function greekRootComponent(w:GreekRootWordFact,path:string){
 const direct=w.parts.find(p=>p.id===path);if(direct)return direct;
 const proofs=w.rootAncestry?.filter(a=>greekAncestryPath(a)===path)??[];if(proofs.length!==1)throw Error('greek_root_ancestry_unavailable');
 const a=proofs[0],base=w.parts.find(p=>p.id===a.basePartId),root=a.parts.find(p=>p.id===a.rootPartId);
 if(!base||!root)throw Error('greek_root_ancestry_unavailable');
 return {...root,id:path,displayRange:{start:base.displayRange.start+root.displayRange.start,end:base.displayRange.start+root.displayRange.end}};
}
/** Tree leaves can expose reviewed inner parts without rewriting the forge sum. */
export function greekRootTreeParts(w:GreekRootWordFact,path:string):Part[]{
 if(w.parts.some(p=>p.id===path))return structuredClone(w.parts);
 const a=w.rootAncestry?.find(a=>greekAncestryPath(a)===path);if(!a)throw Error('greek_root_ancestry_unavailable');
 return w.parts.flatMap(p=>p.id===a.basePartId?a.parts.map(inner=>({...inner,id:`${p.id}/${inner.id}`,displayRange:{start:p.displayRange.start+inner.displayRange.start,end:p.displayRange.start+inner.displayRange.end}})):[structuredClone(p)]);
}
