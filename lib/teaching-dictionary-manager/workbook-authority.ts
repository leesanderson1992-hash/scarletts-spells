import {normaliseWord} from "./contracts";
import { semanticJson } from "../adle/inflection/semantic-json";
import type { MultiSenseCsvBundle } from "./multi-sense-csv";

/** A reviewed workbook supersedes saved facts, while the RPC still guards concurrent writes. */
export function reviewedWorkbookAuthority(incoming: MultiSenseCsvBundle, current?: MultiSenseCsvBundle) {
  if (!current) return { bundle: incoming, replacedFields: [] as string[] };
  const replacedFields: string[] = [];
  if (semanticJson(incoming.senseSet.senses) !== semanticJson(current.senseSet.senses))
    replacedFields.push("meanings and dictation");
  if (semanticJson(incoming.senseSet.pronunciations) !== semanticJson(current.senseSet.pronunciations))
    replacedFields.push("pronunciation and syllables");
  const parts = (bundle: MultiSenseCsvBundle) => bundle.analyses.map(({ senseId, parts, joins, transformations }) =>
    ({ senseId, parts, joins, transformations }));
  if (semanticJson(parts(incoming)) !== semanticJson(parts(current))) replacedFields.push("word parts and spelling changes");
  const families = (bundle: MultiSenseCsvBundle) => bundle.analyses.map(({ senseId, familyKey, componentPartId, relationshipKind }) =>
    ({ senseId, familyKey, componentPartId, relationshipKind }));
  if (semanticJson(families(incoming)) !== semanticJson(families(current))) replacedFields.push("family links");
  return { bundle: { ...incoming, sourceSenseReviewedAt: current.sourceSenseReviewedAt }, replacedFields };
}

/** A partially imported new row still has no ID in its original workbook.
 * Match only the exact active British spelling; explicit IDs stay authoritative. */
export function matchWorkbookIdentity(incoming: MultiSenseCsvBundle, match: {
  id: string; normalised_word: string; dialect_code: string; row_status: string;
} | null) {
  if (incoming.wordId || !match) return incoming;
  if (match.row_status !== "active" || match.dialect_code !== "en-GB"
    || match.normalised_word !== normaliseWord(incoming.displayWord))
    throw new Error("The saved word does not match this workbook spelling.");
  return {...incoming, wordId: match.id};
}

/** Blank family cells in an original partial workbook mean unresolved, rather
 * than a request to erase a decision already saved in Bulk review. Restore only
 * an approved link whose meaning and complete morphology are unchanged. */
export function resumeWorkbookFamilies(incoming: MultiSenseCsvBundle, current: MultiSenseCsvBundle | undefined,
  pendingSenseIds: ReadonlySet<string>, approvedFamilyKeys: ReadonlySet<string>) {
  const resolvedSenseIds=new Set<string>();
  if (!current) return {bundle:incoming,resolvedSenseIds};
  const analyses=incoming.analyses.map(analysis=>{
    if (!pendingSenseIds.has(analysis.senseId)) return analysis;
    const prior=current.analyses.find(item=>item.senseId===analysis.senseId);
    const sense=incoming.senseSet.senses.find(item=>item.id===analysis.senseId);
    const priorSense=current.senseSet.senses.find(item=>item.id===analysis.senseId);
    if (!prior?.familyKey || !approvedFamilyKeys.has(prior.familyKey) || (analysis.familyKey && analysis.familyKey !== prior.familyKey) || !sense || !priorSense
      || semanticJson(sense)!==semanticJson(priorSense)
      || semanticJson({parts:analysis.parts,joins:analysis.joins,transformations:analysis.transformations,wordSum:analysis.wordSum})
        !==semanticJson({parts:prior.parts,joins:prior.joins,transformations:prior.transformations,wordSum:prior.wordSum})) return analysis;
    resolvedSenseIds.add(analysis.senseId);
    return {...analysis,familyKey:prior.familyKey,componentPartId:prior.componentPartId,relationshipKind:prior.relationshipKind,
      ...(prior.familyLinks?{familyLinks:prior.familyLinks}:{})};
  });
  return {bundle:{...incoming,analyses},resolvedSenseIds};
}
