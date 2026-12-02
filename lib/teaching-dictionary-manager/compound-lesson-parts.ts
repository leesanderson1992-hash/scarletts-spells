/** Lesson components may include a noun's regular plural ending. The reviewed
 * morphology stays unchanged: shoe + lace + s is displayed as shoe | laces. */
export function compoundLessonParts(rawParts: readonly unknown[], rawJoins: readonly unknown[], partOfSpeech: string) {
  const parts = rawParts.map(value => value && typeof value === "object" ? value as Record<string, unknown> : {});
  const last = parts.at(-1);
  const plural = last?.kind === "suffix" && partOfSpeech === "noun"
    && ["s", "es"].includes(String(last.sourceText)) && last.sourceText === last.surfaceText;
  const bases = plural ? parts.slice(0, -1) : parts;
  if (bases.length < 2 || bases.some(part => part.kind !== "base"
    || typeof part.id !== "string" || typeof part.gloss !== "string"
    || typeof part.sourceText !== "string" || !part.sourceText
    || typeof part.surfaceText !== "string"
    || part.sourceText.toLowerCase() !== part.surfaceText.toLowerCase())) return null;
  if (rawJoins.length !== parts.length - 1) return null;
  const joins = rawJoins.map(value => value && typeof value === "object" ? value as Record<string, unknown> : {});
  if (joins.some((join, index) => join.afterPartId !== parts[index].id
    || join.beforePartId !== parts[index + 1].id || !["none", "space", "hyphen"].includes(String(join.joinType)))) return null;
  if (plural && joins.at(-1)?.joinType !== "none") return null;
  return {
    components: bases.map((part, index) => ({
      id: String(part.id), sourceText: String(part.sourceText),
      surfaceText: String(part.surfaceText) + (plural && index === bases.length - 1 ? String(last!.surfaceText) : ""),
      gloss: String(part.gloss),
    })),
    joins: joins.slice(0, bases.length - 1).map(join => join.joinType as "none" | "space" | "hyphen"),
  };
}
