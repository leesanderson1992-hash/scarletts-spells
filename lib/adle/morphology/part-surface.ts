/** Reproduce approved visible parts without discarding orthographic joins. */
export function joinedPartSurface(parts: unknown, joins: unknown): string | null {
  if (!Array.isArray(parts) || !parts.length || !Array.isArray(joins) || joins.length !== parts.length - 1) return null;
  let surface = "";
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    if (!part || typeof part !== "object" || typeof part.id !== "string") return null;
    const text = part.surfaceText ?? part.text;
    if (typeof text !== "string" || !text) return null;
    if (index) {
      const join = joins[index - 1];
      if (!join || join.afterPartId !== parts[index - 1].id || join.beforePartId !== part.id
        || !["none", "space", "hyphen"].includes(join.joinType)) return null;
      surface += join.joinType === "hyphen" ? "-" : join.joinType === "space" ? " " : "";
    }
    surface += text;
  }
  return surface;
}

/** This lesson teaches the outer prefix; inner prefixes remain approved parts. */
export function prefixTeachingBoundary(parts: readonly { kind: string; surfaceText: string; displayRange: { start: number; end: number } }[],
  joins: unknown, displayWord: string, prefixText: string) {
  const prefix = parts[0];
  if (!prefixText || prefix?.kind !== "prefix" || prefix.surfaceText !== prefixText
    || prefix.displayRange.start !== 0 || prefix.displayRange.end !== prefixText.length
    || joinedPartSurface(parts, joins) !== displayWord || prefixText.length >= displayWord.length) return null;
  return { splitPoints: [prefixText.length], teachingBuildText: displayWord.slice(prefixText.length) };
}
