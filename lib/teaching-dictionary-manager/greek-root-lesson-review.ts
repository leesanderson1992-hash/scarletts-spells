import {greekRootWrittenFormValid,type GreekRootWrittenFormFact} from '@/lib/adle/morphology/greek-root-written-form';
import {greekAncestryPath,greekRootAncestryValid,type GreekRootAncestryFact} from '@/lib/adle/morphology/greek-root-ancestry';
import type { GreekRootWordFact } from '@/lib/adle/morphology/greek-root-canonical';
import type{MultiSenseCsvBundle}from'@/lib/teaching-dictionary-manager/multi-sense-csv';
import{latinRootMorphologyBlocker as reviewedRootMorphologyBlocker}from'@/lib/adle/morphology/latin-root-morphology';
import{fingerprintSnapshotValue as greekRootFactHash}from'@/lib/adle/composable-lesson/canonical-fingerprint';
export const GREEK_ROOT_REVIEW_SKILL='D4_MOR_ROOTS_COMMON_GREEK_ROOTS';
export const GREEK_ROOT_REVIEW_ROUTE='greek_root_word_lab';
export const isGreekRootReviewSkill=(skill:unknown):skill is typeof GREEK_ROOT_REVIEW_SKILL=>skill===GREEK_ROOT_REVIEW_SKILL;
export type GreekReviewFamily={familyKey:string;revision:number;root:string;meaning:string;origin:string;rootWordId:string;rootSenseId:string;approved:boolean};
export type GreekCompilerAssessment={status:'unavailable'|'blocked'|'ready';issues:string[];sourceFingerprint:string;compilerRevision:string|null;publishedSourceFingerprint:string|null};
export type GreekRootLessonRow={id:string;word:string;href:string;bundle:MultiSenseCsvBundle|null;senseId:string|null;ownerChoice:'Include'|'Exclude'|null;assigned:boolean;effectiveMeaningAssigned:boolean;canonicalVerified:boolean;partsVerified:boolean;familiesVerified:boolean;familyKeys:string[];familyComponents:{familyKey:string;componentPartId:string}[];rootAncestry:GreekRootAncestryFact[];rootWrittenForms:GreekRootWrittenFormFact[];families:GreekReviewFamily[];wordSum:string|null;parts:string[];spreadsheetFixes:string[];lessonDevelopment:string[];publicationRequirements:string[];status:'already-live'|'ready-to-publish'|'needs-attention'|'excluded';note:string;sourceFingerprint:string;active:boolean;ready:boolean;excluded:boolean;root:string;issues:string[]};
export type GreekRootReviewInput={rootWrittenForms?:ReadonlyMap<string,GreekRootWrittenFormFact[]>;rootAncestry?:ReadonlyMap<string,GreekRootAncestryFact[]>;words:{id:string;word:string;approved:boolean}[];bundles:MultiSenseCsvBundle[];families:GreekReviewFamily[];assignedIds:readonly string[];bindings:{wordId:string;senseId:string}[];requests:{wordId:string;senseId:string|null}[];excludedIds:readonly string[];ownerChoices:ReadonlyMap<string,'Include'|'Exclude'>;pilotBundles?:MultiSenseCsvBundle[];publishedWords?:readonly GreekRootWordFact[];sourceIdentities?:ReadonlyMap<string,unknown>;membershipFacts?:{canonical_word_id:string;sense_id:string;sense_morphology_id:string;family_key:string;current_family_revision:number;component_part_id:string}[];currentMorphologyIds?:ReadonlyMap<string,string>;compiler?:ReadonlyMap<string,GreekCompilerAssessment>};
/** Read-only assessment. Assignment, source-backed dictionary facts and compiler authority are independent. */
export function assessGreekRootLessonReview(input:GreekRootReviewInput){
 const rows:GreekRootLessonRow[]=input.words.map(word=>{
  const bundle=input.bundles.find(b=>b.wordId===word.id)??null;
  const bound=[...new Set(input.bindings.filter(b=>b.wordId===word.id).map(b=>b.senseId))],requested=[...new Set(input.requests.filter(r=>r.wordId===word.id&&r.senseId).map(r=>r.senseId!))];
  const ordinary=bundle?.senseSet.senses.filter(s=>s.partOfSpeech!=='root')??[];
  const senseId=bound.length===1?bound[0]:bound.length>1?null:requested.length===1?requested[0]:requested.length>1?null:ordinary.length===1?ordinary[0].id:null;
  const sense=bundle?.senseSet.senses.find(s=>s.id===senseId),analysis=bundle?.analyses.find(a=>a.senseId===senseId),pronunciation=bundle?.senseSet.pronunciations.find(p=>p.id===sense?.pronunciationId);
  const rootAncestry=input.rootAncestry?.get(`${word.id}:${senseId}`)??[];
  const rootWrittenForms=input.rootWrittenForms?.get(`${word.id}:${senseId}`)??[];
  const links=[...(analysis?.familyLinks??(analysis?.familyKey?[{familyKey:analysis.familyKey,componentPartId:analysis.componentPartId,relationshipKind:analysis.relationshipKind}]:[])),...rootAncestry.map(a=>({familyKey:a.familyKey,componentPartId:greekAncestryPath(a),relationshipKind:'derived'}))];
  const families=input.families.filter(f=>links.some(l=>l.familyKey===f.familyKey));
  const spreadsheetFixes:string[]=[],publicationRequirements:string[]=[],lessonDevelopment:string[]=[];
  if(!word.approved)spreadsheetFixes.push('Approve the active en-GB Dictionary entry.');
  if(!bundle?.sourceSenseReviewedAt)spreadsheetFixes.push('Review the Dictionary meaning and pronunciation; copied legacy facts are unverified.');
  if(!sense)spreadsheetFixes.push('Choose one reviewed non-root teaching meaning.');
  else if(sense.partOfSpeech==='root')spreadsheetFixes.push('A root-only support meaning cannot be a spelling target.');
  if(!sense?.definition.trim()||!sense.partOfSpeech)spreadsheetFixes.push('Complete the selected meaning and part of speech.');
  if(!pronunciation?.ipa.trim()||!pronunciation.spokenSyllableCount||!pronunciation.stressPattern.trim())spreadsheetFixes.push('Complete British IPA, spoken syllable count and stress for this meaning.');
  const tokens=sense?.dictationSentence?.match(/[\p{L}]+(?:['’ʼ-][\p{L}]+)*/gu)??[],target=sense?.dictationTargetTokenIndex;
  if(!Number.isInteger(target)||tokens[target??-1]?.toLowerCase()!==word.word.toLowerCase()||tokens.filter(t=>t.toLowerCase()===word.word.toLowerCase()).length!==1)spreadsheetFixes.push('Review the exact sentence and target position for this meaning.');
  const structuralFixes:string[]=[];
  if(!analysis?.wordSum.trim())structuralFixes.push('Approve the current word sum and parts for this meaning.');
  if(!families.length)structuralFixes.push('Resolve an exact reviewed Greek root-family component for this meaning.');
  for(const family of families){
   if(!family.approved||family.origin!=='Greek')structuralFixes.push(`Verify current Greek root authority for ${family.root}.`);
   const link=links.find(l=>l.familyKey===family.familyKey)!;
   if(input.membershipFacts&&!input.membershipFacts.some(m=>m.canonical_word_id===word.id&&m.sense_id===senseId&&m.family_key===family.familyKey&&m.current_family_revision===family.revision&&m.component_part_id===link.componentPartId&&m.sense_morphology_id===input.currentMorphologyIds?.get(`${word.id}:${senseId}`)))structuralFixes.push(`Recheck the exact current ${family.root} component membership and revision.`);
   const proof=rootAncestry.find(a=>a.familyKey===family.familyKey&&greekAncestryPath(a)===link.componentPartId),proofValid=Boolean(proof&&analysis&&greekRootAncestryValid(proof,{canonicalWordId:word.id,senseId:senseId!,morphologyId:input.currentMorphologyIds?.get(`${word.id}:${senseId}`)??'',parts:analysis.parts},{familyKey:family.familyKey,revision:family.revision,root:family.root,meaning:family.meaning}));
   if(analysis?.parts.some(p=>p.sourceText!==p.surfaceText)){
    const writtenProof=rootWrittenForms.find(p=>p.familyKey===family.familyKey&&p.componentPartId===link.componentPartId);
    if(rootWrittenForms.length!==1||!writtenProof||!greekRootWrittenFormValid(writtenProof,{canonicalWordId:word.id,senseId:senseId!,morphologyId:input.currentMorphologyIds?.get(`${word.id}:${senseId}`)??'',parts:analysis.parts,transformations:analysis.transformations},{familyKey:family.familyKey,revision:family.revision,root:family.root,meaning:family.meaning}))structuralFixes.push('Review the exact Greek root written form for this word and meaning.');
   }
   if(analysis){const issue=reviewedRootMorphologyBlocker({spelling:word.word,root:family.root,componentPartId:link.componentPartId,parts:analysis.parts,joins:analysis.joins,transformations:analysis.transformations});if(issue&&!(issue==='reviewed_root_component_mismatch'&&proofValid))structuralFixes.push(`${family.root}: ${issue.replaceAll('_',' ')}.`);}
  }
  if(analysis?.parts.some(p=>p.kind!=='connector'&&!p.gloss.trim()))structuralFixes.push('Confirm each part’s meaning without changing its reviewed role.');
  const approvedPilot=input.pilotBundles?.find(b=>b.displayWord.toLowerCase()===word.word.toLowerCase()),pilotAnalysis=approvedPilot?.analyses.find(a=>a.senseId===senseId);
  const projection=(a:Pick<GreekRootWordFact,'parts'|'joins'|'transformations'|'wordSum'>)=>({parts:a.parts,joins:a.joins,transformations:a.transformations,wordSum:a.wordSum});
  // A fresh governed, enabled package supersedes the original editorial pilot.
  // Compare exact saved IDs, glosses and structure; never infer approval from spelling alone.
  const publishedWord=input.publishedWords?.find(w=>w.canonicalWordId===word.id&&w.senseId===senseId);
  const approvedAnalysis=publishedWord??pilotAnalysis;
  if(approvedAnalysis&&analysis&&(!publishedWord||publishedWord.morphologyId===input.currentMorphologyIds?.get(`${word.id}:${senseId}`))&&greekRootFactHash(projection(approvedAnalysis))!==greekRootFactHash(projection(analysis)))structuralFixes.push(publishedWord?'Saved word-parts differ from the current published Greek package.':'The approved pilot word-parts update is not saved yet; carry forward its existing approval.');
  spreadsheetFixes.push(...structuralFixes);
  const assigned=input.assignedIds.includes(word.id),effectiveMeaningAssigned=assigned&&bound.includes(senseId??'');
  if(!effectiveMeaningAssigned)publicationRequirements.push('This teaching meaning is not yet included in the Greek lesson.');
  const sourceFingerprint=greekRootFactHash({word,bundle,senseId,families,assigned,effectiveMeaningAssigned,...(rootWrittenForms.length?{rootWrittenForms}:{}),identities:input.sourceIdentities?.get(word.id)??null}),compiler=input.compiler?.get(word.id);
  const compilerMatches=compiler?.sourceFingerprint===sourceFingerprint;
  if(!compilerMatches||compiler.status==='unavailable')lessonDevelopment.push('Greek lesson setup is still in progress.');
  else lessonDevelopment.push(...compiler.issues);
  const ownerChoice=input.ownerChoices.get(word.id)??null,excluded=input.excludedIds.includes(word.id)||ownerChoice==='Exclude';
  const canonicalVerified=spreadsheetFixes.length===0,ready=canonicalVerified&&effectiveMeaningAssigned&&compilerMatches&&compiler.status==='ready'&&Boolean(compiler.compilerRevision)&&lessonDevelopment.length===0;
  const active=Boolean(ready&&compiler?.publishedSourceFingerprint===sourceFingerprint);
  const status=excluded?'excluded':active?'already-live':ready?'ready-to-publish':'needs-attention';
  const issues=[...new Set([...spreadsheetFixes,...lessonDevelopment,...publicationRequirements])];
  return{id:word.id,word:word.word,href:`/admin/teaching-dictionary/${word.id}#td-overview`,bundle,senseId,ownerChoice,assigned,effectiveMeaningAssigned,canonicalVerified,partsVerified:Boolean(analysis&&structuralFixes.length===0),familiesVerified:families.length>0&&families.every(f=>f.approved)&&!structuralFixes.some(s=>/membership|authority|component membership/.test(s)),familyKeys:families.map(f=>f.familyKey),familyComponents:links.filter(l=>families.some(f=>f.familyKey===l.familyKey)).map(l=>({familyKey:l.familyKey,componentPartId:l.componentPartId})),rootAncestry,rootWrittenForms,families,wordSum:analysis?.wordSum??null,parts:analysis?.parts.map(p=>`${p.sourceText} [${p.kind}]: ${p.gloss||'meaning not stored'}`)??[],spreadsheetFixes:[...new Set(spreadsheetFixes)],lessonDevelopment,publicationRequirements,status,note:issues.join(' '),sourceFingerprint,active,ready,excluded,root:families.map(f=>f.root).join(' / '),issues};
 });
 const members=(key:string)=>rows.filter(r=>r.canonicalVerified&&r.effectiveMeaningAssigned&&!r.excluded&&r.familyKeys.includes(key));
 const eligibleFamilies=input.families.filter(f=>members(f.familyKey).length>=1);
 const poolCapacity=eligibleFamilies.some((a,i)=>eligibleFamilies.slice(i).some(b=>new Set([...members(a.familyKey),...members(b.familyKey)].map(r=>r.id)).size>=5));
 for(const row of rows)if(!row.excluded){
  if(!row.familyKeys.some(key=>eligibleFamilies.some(f=>f.familyKey===key)))row.publicationRequirements.push('This family needs a verified word before it can be used in a lesson.');
  if(!poolCapacity)row.publicationRequirements.push('The lesson needs five verified words across one or two families.');
  if(row.publicationRequirements.length){row.ready=false;row.active=false;row.status='needs-attention';row.issues=[...new Set([...row.spreadsheetFixes,...row.lessonDevelopment,...row.publicationRequirements])];row.note=row.issues.join(' ');}
 }
 const familySummary=input.families.map(f=>({...f,members:rows.filter(r=>r.familyKeys.includes(f.familyKey)).map(r=>({id:r.id,word:r.word,draft:r.id.startsWith('draft-pilot:'),canonicalVerified:r.canonicalVerified})),candidates:rows.filter(r=>r.familyKeys.includes(f.familyKey)).length,canonicalReady:rows.filter(r=>r.familyKeys.includes(f.familyKey)&&r.canonicalVerified&&!r.excluded).length,ready:rows.filter(r=>r.familyKeys.includes(f.familyKey)&&r.ready&&!r.excluded).length}));
 const groups=([{key:'already-live',label:'Already live'},{key:'ready-to-publish',label:'Ready to publish'},{key:'needs-attention',label:'Needs attention'},{key:'excluded',label:'Excluded'}]as const).map(g=>({...g,rows:rows.filter(r=>r.status===g.key)}));
 return{rows,familySummary,groups,writeExecutable:false as const};
}

/** Current words come only from rows matched to a fresh enabled native package. */
export function greekRootActiveWords(rows:readonly GreekRootLessonRow[]){
 return rows.filter(r=>r.active&&!r.excluded).map(r=>{
  const sense=r.bundle!.senseSet.senses.find(s=>s.id===r.senseId)!;
  return{canonicalWordId:r.id,word:r.word,base:r.root,meaning:sense.definition,dictationSentence:sense.dictationSentence??'',senseId:sense.id,pronunciationIpa:r.bundle!.senseSet.pronunciations.find(p=>p.id===sense.pronunciationId)?.ipa??''};
 });
}
export function greekRootPublicationSummary(rows:readonly GreekRootLessonRow[]){
 const live=rows.filter(r=>r.active&&!r.excluded).length,ready=rows.filter(r=>r.ready&&!r.active&&!r.excluded).length;
 if(live)return`${live} words are live in Greek lessons. Other candidates retain their individual review requirements.`;
 if(ready)return`${ready} words are ready for publication review. Greek lessons are not currently live.`;
 return'Greek lessons are not ready to publish yet. Your assignments and approved Dictionary facts are retained.';
}
