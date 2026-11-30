import type {MultiSenseCsvBundle} from "./multi-sense-csv";
import {greekApprovedPilotBundles} from "./greek-root-approved-pilot";
import {greekRootDecisionCatalog} from "./greek-root-decision-choices";
import directions from "../../data/teaching-dictionary/greek-root-audit/greek-root-decision-directions.json";

export type GreekWordContext={word:string;sense:string;source:string;meaning:string;sum:string;parts:string;families:string;direction:string;assignment?:string};
const describe=(a:MultiSenseCsvBundle['analyses'][number])=>a.parts.map(p=>`${p.sourceText} (${p.kind}): ${p.gloss||'meaning missing'}`).join("; ");

/** One complete meaning bundle per spelling; candidate groups never become links. */
export function prepareGreekRootDecisionData(input:{words:{id:string;display_word:string}[];bundles:MultiSenseCsvBundle[];notes?:Map<string,string>}){
  const notes=input.notes??new Map<string,string>(), bundles:MultiSenseCsvBundle[]=[],wordContext:GreekWordContext[]=[];
  const pilots=greekApprovedPilotBundles();
  for(const name of [...new Set(greekRootDecisionCatalog.rows.map(r=>r.word))]){
    const matches=input.words.filter(w=>w.display_word.toLowerCase()===name);
    if(matches.length>1)throw Error(`Multiple active Dictionary identities for ${name}; resolve the duplicate before exporting.`);
    const word=matches[0], saved=word&&input.bundles.find(b=>b.wordId===word.id),pilot=pilots.find(b=>b.displayWord.toLowerCase()===name);
    const direction=directions.directions[name as keyof typeof directions.directions]??"";
    let bundle:MultiSenseCsvBundle=saved?structuredClone(saved):{wordId:word?.id??"",displayWord:name,sourceSenseReviewedAt:"",senseSet:{pronunciations:[],senses:[{id:`candidate-${name}`,definition:"",partOfSpeech:"",pronunciationId:null}]},analyses:[]};
    if(saved)for(const sense of saved.senseSet.senses){const a=saved.analyses.find(a=>a.senseId===sense.id);wordContext.push({word:name,sense:sense.id,source:"Saved reviewed facts",meaning:sense.definition,sum:a?.wordSum??"Missing reviewed word sum",parts:a?describe(a):"Missing reviewed parts",families:a?.familyLinks?.map(l=>`${l.familyKey} (${l.componentPartId})`).join("; ")||a?.familyKey||"No current reviewed family link",direction});}
    if(pilot){
      const p=structuredClone(pilot),meaning=p.senseSet.senses[0];
      // Approved pilot wording/parts overlay the exact matching sense, preserving
      // every other reviewed meaning and all current component memberships.
      const prior=bundle.senseSet.senses.find(s=>s.id===meaning.id);
      if(!saved)bundle={...p,wordId:word?.id??"",sourceSenseReviewedAt:""};
      else if(prior){
        const currentAnalysis=bundle.analyses.find(a=>a.senseId===prior.id),approvedAnalysis=p.analyses[0];
        bundle.senseSet.senses=bundle.senseSet.senses.map(s=>s.id===prior.id?{...meaning}:s);
        for(const pron of p.senseSet.pronunciations){const old=bundle.senseSet.pronunciations.find(q=>q.id===pron.id);if(old&&JSON.stringify(old)!==JSON.stringify(pron)&&bundle.senseSet.senses.some(s=>s.id!==meaning.id&&s.pronunciationId===pron.id))throw Error(`Pilot pronunciation conflicts with another saved meaning for ${name}.`);bundle.senseSet.pronunciations=bundle.senseSet.pronunciations.filter(q=>q.id!==pron.id).concat(pron);}
        const analysis={...approvedAnalysis,familyKey:currentAnalysis?.familyKey??"",componentPartId:currentAnalysis?.componentPartId??"",relationshipKind:currentAnalysis?.relationshipKind??"",familyLinks:currentAnalysis?.familyLinks??[],requestedSkillKeys:[]};
        bundle.analyses=bundle.analyses.filter(a=>a.senseId!==meaning.id).concat(analysis);
      }else throw Error(`The approved pilot meaning for ${name} no longer matches the saved meaning set. Download a reviewed update.`);
      wordContext.push({word:name,sense:meaning.id,source:"Approved pilot draft (not execution)",meaning:meaning.definition,sum:p.analyses[0].wordSum,parts:describe(p.analyses[0]),families:"Keep exact current links; any new family link needs separate resolution",direction});
    }
    for(const draft of directions.drafts.filter(d=>d.word?.toLowerCase()===name)){
      wordContext.push({word:name,sense:draft.proposedTargetSenseId??"Proposed meaning",source:"Owner direction (not saved)",meaning:draft.definition??"Meaning needs confirmation",sum:draft.proposedSharedWordSum??"Missing proposed sum",parts:draft.proposedPartsWithMeanings??"Missing proposed parts",families:"Proposed groups are not saved memberships",direction:draft.ownerDirection??direction});
      // Add the two explicitly directed new senses without replacing saved ones.
      if(["photograph","politic"].includes(name)&&draft.proposedTargetSenseId?.startsWith("draft-")&&draft.definition&&draft.partOfSpeech!=="root"&&!bundle.senseSet.senses.some(s=>s.id===draft.proposedTargetSenseId)){
        bundle.senseSet.senses.push({id:draft.proposedTargetSenseId,definition:draft.definition,partOfSpeech:draft.partOfSpeech??"",pronunciationId:null});
        notes.set(word?.id??name,"Complete pronunciation and sentence for the owner-directed additional meaning. Preserve the saved meanings.");
      }
    }
    if(!saved&&!pilot)wordContext.push({word:name,sense:bundle.senseSet.senses[0].id,source:word?"Canonical identity; no reviewed meaning set":"No active canonical entry",meaning:"Complete the teaching meaning",sum:"Complete the exact parts and sum",parts:"Complete part roles and meanings",families:"No membership inferred",direction});
    notes.set(word?.id??name,[notes.get(word?.id??name),direction,!saved?"Complete missing canonical teaching facts. Candidate inclusion is not canonical approval.":"Preserve all saved meaning rows and component family links."].filter(Boolean).join(" "));
    bundles.push(bundle);
  }
  return{bundles,notes,wordContext};
}
