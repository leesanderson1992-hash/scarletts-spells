import type { MultiSenseCsvBundle } from "./multi-sense-csv";

type Analysis = MultiSenseCsvBundle["analyses"][number];
type SelectedAnalysis = { word: string; senseId: string; analysis: Analysis };

/** Dictionary ancestry and the complete adjective comparison group are distinct.
 * Reviewed memberships remain attached to their actual canonical component. */
export function comparativeFamilyLinks(base: string, selected: SelectedAnalysis[]) {
  const predecessor = selected.find(item => item.word === base);
  if (!predecessor) return { blockers: [`${base}: review the complete adjective base.`] };
  const parts = predecessor.analysis.parts;
  const wholeBase = parts.length === 1 && parts[0].kind === "base"
    && parts[0].sourceText === base && parts[0].surfaceText === base;
  const components = new Set(parts.filter(p => p.kind === "base" || p.kind === "root")
    .map(p => p.sourceText));
  const blockers: string[] = [];
  let shared: Set<string> | undefined;
  for (const item of selected) {
    const expected = wholeBase ? item.word === base ? "free_base" : "regular_inflection" : "derived";
    const analysis = item.analysis;
    const links = analysis.familyLinks?.length ? analysis.familyLinks : [{
      familyKey: analysis.familyKey, componentPartId: analysis.componentPartId,
      relationshipKind: analysis.relationshipKind,
    }];
    const eligible = links.filter(link => link.familyKey && link.relationshipKind === expected
      && analysis.parts.some(part => part.id === link.componentPartId
        && (part.kind === "base" || part.kind === "root") && components.has(part.sourceText)));
    if (!eligible.length) blockers.push(`${item.word}: review its ${expected.replaceAll("_", " ")} Dictionary family relationship.`);
    const keys = new Set(eligible.map(link => link.familyKey));
    shared = shared === undefined ? keys : new Set([...shared].filter(key => keys.has(key)));
  }
  if (shared?.size !== 1) blockers.push("Link these selected meanings to one shared approved Dictionary family.");
  if (blockers.length || !shared) return { blockers };
  const dictionaryFamilyKey = [...shared][0];
  return { blockers, dictionaryFamilyKey,
    // Two adjectives sharing a root must remain distinct comparison groups.
    familyKey: wholeBase ? dictionaryFamilyKey
      : `comparison:en-GB:${base}:${encodeURIComponent(predecessor.senseId)}` };
}

/** Suppletive comparison groups do not share a fabricated morphological base. */
export function irregularComparisonLinks(base: string, selected: SelectedAnalysis[]) {
  const blockers: string[] = [];
  for (const item of selected) {
    const a = item.analysis;
    const links = a.familyLinks?.length ? a.familyLinks : [{familyKey:a.familyKey, componentPartId:a.componentPartId, relationshipKind:a.relationshipKind}];
    if (!links.some(link => link.familyKey && link.relationshipKind && a.parts.some(part =>
      part.id === link.componentPartId && (part.kind === "base" || part.kind === "root"))))
      blockers.push(`${item.word}: review its own Dictionary family relationship.`);
  }
  return {blockers, familyKey: `comparison:en-GB:irregular:${base}`, dictionaryFamilyKey: undefined};
}
