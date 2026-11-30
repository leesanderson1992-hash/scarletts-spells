import type {MultiSenseCsvBundle} from "./multi-sense-csv";
import type {GreekWordContext} from "./greek-root-decision-data";
import type {LatinRootWorkbookReview} from "./latin-root-review-groups";
import {inheritFamilyPartMeanings} from "./family-part-meanings";
import draft from "../../data/teaching-dictionary/greek-root-audit/greek-root-content-draft.json";

export const greekRootContentDraft=draft;
type Standard={key:string;kind:string;form:string;gloss:string;source:string;status:string;familyKey?:string};
const standards=new Map<string,Standard>(draft.standards.map(s=>[s.key,s]));
const rows=new Map(draft.rows.map(r=>[r.word,r]));
const prefixes=["kind","underlying_form","visible_letters","meaning","join_before","spelling_change_type","spelling_change_explanation"];
export type GreekDraftFieldMap=ReadonlyMap<string,ReadonlySet<string>>;
export function greekRootReferenceImportIssue(word:string){const row=rows.get(word.toLowerCase());return row?.referenceOnly?`${word} is a non-standalone ${row.partOfSpeech} retained for context. It needs no standalone IPA or sentence and is not an ordinary Greek-root lesson target. Review its prefix/root meaning separately; other complete words can continue.`:null;}
const describe=(a:MultiSenseCsvBundle['analyses'][number])=>a.parts.map(p=>`${p.sourceText} (${p.kind}): ${p.gloss}`).join("; ");

/** Editorial layer only: identities, source guards and inclusion choices stay intact. */
export function prefillGreekRootContent(input:{bundles:MultiSenseCsvBundle[];wordContext?:GreekWordContext[]}){
 const wordContext=(input.wordContext??[]).filter(c=>c.meaning!=="Complete the teaching meaning"),draftFields=new Map<string,Set<string>>(),nonStandaloneRows=new Set<string>(),rootLessonReview=new Map<string,LatinRootWorkbookReview>();
 const bundles=input.bundles.map(incoming=>{
  const name=incoming.displayWord.toLowerCase(),row=rows.get(name);
  if(!row)return incoming;
  const bundle=structuredClone(incoming),issueList=[...row.issues];
  if(row.legacyContext?.sentence)wordContext.push({word:name,sense:"Earlier published/legacy context",source:"Dated source context, not a new reviewed sense",meaning:row.legacyContext.definition??"",sum:row.legacyContext.canonicalWordSum??"",parts:row.legacyContext.partsWithMeanings??"",families:"No new membership inferred",direction:`Original sentence: ${row.legacyContext.sentence} Source observed: ${row.legacyContext.sourceObservedAt}. Retained separately from the selected blue draft sense.`});
  for(const old of incoming.senseSet.senses){
   const a=incoming.analyses.find(a=>a.senseId===old.id);
   if((old.definition||a)&&!wordContext.some(c=>c.word.toLowerCase()===name&&c.sense===old.id&&c.meaning===old.definition&&(!a||c.sum===a.wordSum)))
    wordContext.push({word:name,sense:old.id,source:old.id.startsWith("draft-")?"Earlier owner-directed draft":incoming.sourceSenseReviewedAt?"Saved reviewed Dictionary facts":"Existing export/legacy context (not reviewed)",meaning:old.definition,sum:a?.wordSum??"No reviewed sum",parts:a?describe(a):"No reviewed parts",families:a?.familyLinks?.map(l=>`${l.familyKey} (${l.componentPartId})`).join("; ")||a?.familyKey||"No membership asserted",direction:"Original source facts retained separately from the blue editorial draft."});
  }
  const sameCapturedRevision=incoming.sourceSenseReviewedAt===row.expectedSourceSenseReviewedAt;
  if(sameCapturedRevision&&(name!=="bible"||incoming.senseSet.senses.length===1))bundle.displayWord=row.displayWord;
  bundle.senseSet.senses=bundle.senseSet.senses.map(s=>{
   const oldAnalysis=incoming.analyses.find(a=>a.senseId===s.id);
   const reference=row.referenceOnly||s.partOfSpeech==="root";
   const oldSaved=Boolean(incoming.sourceSenseReviewedAt&&!s.id.startsWith("draft-"));
   const approvedPilot=Boolean(row.preserveApprovedWholeWordFacts);
   const fields=new Set<string>();
   const fieldKey=`${bundle.wordId||name}:${s.id}`;
   if(reference)nonStandaloneRows.add(fieldKey);
   if(!row.targetSenseIds.includes(s.id)||!sameCapturedRevision){
    // A new or independently reviewed sibling is never an implicit draft target.
    return s;
   }
   // The old POLITIC/PHYSIC references retain their current identity and meaning.
   // Desired POLIT/PHYS components are distinct proposals in the ordinary words.
   if(reference&&!row.referenceOnly){
    wordContext.push({word:name,sense:s.id,source:"Saved root reference",meaning:s.definition,sum:oldAnalysis?.wordSum??"",parts:oldAnalysis?describe(oldAnalysis):"",families:oldAnalysis?.familyKey??"",direction:"Non-standalone root reference. No pronunciation, sentence or audio is required."});
    return {...s,pronunciationId:null,dictationSentence:undefined,dictationTargetTokenIndex:undefined};
   }
   let next={...s};
   if(reference){
    if(name!=="physic"){
     next={...s,definition:row.definition,partOfSpeech:row.partOfSpeech==="root"?"root":"",pronunciationId:null,dictationSentence:undefined,dictationTargetTokenIndex:undefined};
     fields.add("definition");fields.add("part_of_speech");
    }
   }else{
    const directedMeaning=name==="photograph"&&s.id==="draft-photograph-verb"||name==="politic"&&s.id==="draft-politic-prudent-adjective";
    if(!oldSaved&&!approvedPilot&&!directedMeaning){next.definition=row.definition;next.partOfSpeech=row.partOfSpeech;fields.add("definition");fields.add("part_of_speech");}
    if(directedMeaning){fields.add("definition");fields.add("part_of_speech");}
    if(!s.dictationSentence){
     next.dictationSentence=name==="photograph"&&s.partOfSpeech==="verb"?"We photograph birds in the garden.":row.sentence;
     const tokens=next.dictationSentence.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)??[];
     next.dictationTargetTokenIndex=tokens.findIndex(t=>t.toLowerCase()===name);
     fields.add("dictation_sentence");fields.add("dictation_target_token_index");
    }
    const oldPron=bundle.senseSet.pronunciations.find(p=>p.id===s.pronunciationId);
    if(!oldPron?.ipa||!oldPron.spokenSyllableCount||!oldPron.stressPattern){
     const id=`uk-draft-${name}-${s.id}`;
     bundle.senseSet.pronunciations.push({id,ipa:row.ipa??"",spokenSyllableCount:row.spokenSyllableCount,stressPattern:row.stressPattern??""});
     next.pronunciationId=id;
     for(const k of["ipa","spoken_syllable_count","stress_pattern"])fields.add(k);
    }
   }
   if(name!=="physic"){
    let position=0;const usedIds=new Set<string>();
    const parts=row.partStandardKeys.map((key,index)=>{
     const standard=standards.get(key)!;
     const prior=oldAnalysis?.parts.find(p=>p.kind===standard.kind&&p.sourceText===standard.form&&!usedIds.has(p.id));
     let id=prior?.id??oldAnalysis?.parts[index]?.id??`draft-${name}-${s.id}-part-${index+1}`;
     if(usedIds.has(id))id=`draft-${name}-${s.id}-part-${index+1}`;
     usedIds.add(id);
     const part={id,kind:standard.kind as MultiSenseCsvBundle['analyses'][number]['parts'][number]['kind'],sourceText:standard.form,surfaceText:standard.form,gloss:standard.gloss,displayRange:{start:position,end:position+standard.form.length}};
     position=part.displayRange.end;return part;
    });
    const inherited=inheritFamilyPartMeanings(parts,parts.flatMap((p,i)=>{const standard=standards.get(row.partStandardKeys[i])!;return standard.status==="reviewed_family_meaning"?[{component_part_id:p.id,base_meaning:standard.gloss}]:[];}));
    const a={senseId:s.id,parts:inherited,joins:parts.slice(1).map((p,i)=>({afterPartId:parts[i].id,beforePartId:p.id,joinType:"none" as const})),transformations:[],wordSum:`${parts.map(p=>p.sourceText).join(" + ")} → ${bundle.displayWord}`,familyKey:oldAnalysis?.familyKey??"",componentPartId:oldAnalysis?.componentPartId??"",relationshipKind:oldAnalysis?.relationshipKind??"",familyLinks:oldAnalysis?.familyLinks??[],requestedSkillKeys:[]};
    bundle.analyses=bundle.analyses.filter(a=>a.senseId!==s.id).concat(a);
    for(let i=1;i<=6;i++)for(const key of prefixes)fields.add(`part_${i}_${key}`);
    wordContext.push({word:name,sense:s.id,source:"Blue owner-directed editorial draft (not saved)",meaning:next.definition,sum:a.wordSum,parts:describe(a),families:"Group choices create no memberships. Keep exact saved links; resolve changed components independently.",direction:[reference?row.referenceNote:"Review blue draft facts before upload. Normalised part meanings do not alter the original approval bytes.",...row.issues,`Sources: ${row.sources.join("; ")}`].filter(Boolean).join(" ")});
   }
   draftFields.set(fieldKey,fields);
   return next;
  });
  if(row.referenceOnly)issueList.unshift(row.referenceNote??"Non-standalone reference; no IPA or sentence is needed.");
  const rootFacts={status:"Draft content — review",spreadsheetFixes:issueList.length?issueList:["Check the blue draft facts before upload; exact family authority remains separate."],lessonDevelopment:[],publicationRequirements:["Inclusion choice is separate from Dictionary verification and native lesson readiness."]};
  rootLessonReview.set(bundle.wordId||name,rootFacts);
  return bundle;
 });
 return{bundles,wordContext,draftFields,nonStandaloneRows,rootLessonReview};
}
