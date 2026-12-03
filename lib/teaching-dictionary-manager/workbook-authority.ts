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
