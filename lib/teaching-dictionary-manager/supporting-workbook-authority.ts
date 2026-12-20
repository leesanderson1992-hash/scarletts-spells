import type { MultiSenseCsvBundle } from "./multi-sense-csv";
import {semanticJson} from "@/lib/adle/inflection/semantic-json";

/** Supporting rows add missing meanings; they never replace an existing
 * approved sense, pronunciation or analysis. Changes belong in the word editor. */
export function supportingWorkbookAuthority(incoming: MultiSenseCsvBundle, current?: MultiSenseCsvBundle, reviewedRevision = false) {
  if (!current) return { bundle: incoming, addsFacts: true };
  if(reviewedRevision){const facts=(b:MultiSenseCsvBundle)=>({senseSet:b.senseSet,analyses:b.analyses.map(a=>({senseId:a.senseId,parts:a.parts,joins:a.joins,transformations:a.transformations,wordSum:a.wordSum,familyKey:a.familyKey,componentPartId:a.componentPartId,relationshipKind:a.relationshipKind}))});
    return {bundle:incoming,addsFacts:semanticJson(facts(incoming))!==semanticJson(facts(current))};}
  const newSenses = incoming.senseSet.senses.filter(sense => !current.senseSet.senses.some(saved => saved.id === sense.id));
  const newIds = new Set(newSenses.map(sense => sense.id));
  const pronunciations = incoming.senseSet.pronunciations.filter(pronunciation =>
    newSenses.some(sense => sense.pronunciationId === pronunciation.id) &&
    !current.senseSet.pronunciations.some(saved => saved.id === pronunciation.id));
  return { addsFacts: newSenses.length > 0, bundle: { ...current,
    senseSet: { senses: [...current.senseSet.senses, ...newSenses],
      pronunciations: [...current.senseSet.pronunciations, ...pronunciations] },
    analyses: [...current.analyses, ...incoming.analyses.filter(analysis => newIds.has(analysis.senseId))]
      .map(analysis => ({ ...analysis, requestedSkillKeys: [] })) } };
}

/** Legacy spellings can lack a reviewed sense bundle while already having
 * approved parts. Filling missing fields is allowed; replacing stored parts is not. */
export function assertSupportingPartsPreserved(incoming: MultiSenseCsvBundle, stored: unknown) {
  if (!Array.isArray(stored) || !stored.length) return;
  const parts = stored.map(raw => ({ kind: raw.kind ?? raw.type ?? raw.role ?? raw.partType,
    sourceText: raw.sourceText, surfaceText: raw.surfaceText ?? raw.text, gloss: raw.gloss ?? raw.meaning }));
  for (const analysis of incoming.analyses) {
    if (analysis.parts.length !== parts.length || parts.some((part, index) =>
      (["kind", "sourceText", "surfaceText", "gloss"] as const).some(key =>
        Boolean(part[key]) && part[key] !== analysis.parts[index]?.[key])))
      throw new Error("This supporting entry already has approved word parts. Keep them unchanged; edit the word page separately to propose a change.");
  }
}
