/** Read the complete predecessor without replacing its canonical prefix parts. */
export function completeIngBase(parts: readonly {kind: string; sourceText: string; surfaceText: string}[]) {
  const stem = parts.slice(0, -1);
  if (parts.at(-1)?.kind !== "suffix" || parts.at(-1)?.sourceText !== "ing" || !stem.length
    || stem.at(-1)?.kind !== "base" || stem.slice(0, -1).some(p => p.kind !== "prefix")) return null;
  return stem.map(p => p.sourceText).join("");
}

export function ingPredecessorMatches(parts: readonly {kind: string; sourceText: string; surfaceText: string; gloss: string}[],
  base: {meaning: string; parts: readonly {kind: string; sourceText: string; surfaceText: string; gloss: string}[]}) {
  const stem = parts.slice(0, -1);
  if (stem.length === 1) return stem[0].gloss === base.meaning;
  return stem.length === base.parts.length && stem.every((p, i) => p.kind === base.parts[i].kind
    && p.sourceText === base.parts[i].sourceText && p.gloss === base.parts[i].gloss)
    && (stem.length > 1 || stem[0]?.gloss === base.meaning);
}
