import 'server-only';
import{createHash}from'node:crypto';
import{parseMultiSenseCsv}from'./multi-sense-csv';
import csvAsset from'../../data/teaching-dictionary/greek-root-audit/greek-pilot-server-csv-asset.json';
import receipt from'../../docs/implementation/greek-root-pilot-package-approval-2026-11-29.json';
/** Original approved editorial bytes only; no storage, HTTP package or execution authority. */
export function greekApprovedPilotBundles(){
 const expected=receipt.approvedArtifacts.find(a=>a.path==='data/teaching-dictionary/greek-root-audit/greek-pilot-authoring.csv')?.sha256;
 if(receipt.status!=='owner_approved_five_word_review_package'||!expected||createHash('sha256').update(csvAsset.csv).digest('hex')!==expected||csvAsset.csvSha256!==expected)throw Error('Approved Greek pilot bytes do not match the owner receipt.');
 const bundles=parseMultiSenseCsv(csvAsset.csv),normalize=(s:string)=>s.trim().toLowerCase();
 if(JSON.stringify(bundles.map(b=>normalize(b.displayWord)).sort())!==JSON.stringify(receipt.words.map(normalize).sort()))throw Error('Approved Greek pilot word scope changed.');
 return bundles;
}
