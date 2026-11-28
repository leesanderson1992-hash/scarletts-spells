import { reviewedTransformation, type Transformation } from "@/lib/teaching-dictionary-manager/transformations";

export type LatinRootPartRole = "prefix" | "root" | "suffix" | "connector" | "base";
type Part = { id: string; kind: string; sourceText: string; surfaceText: string; gloss: string };

/** Accept reviewed structures without inventing a spelling change or a second meaning. */
export function latinRootMorphologyBlocker(input: {
  spelling: string; root: string; componentPartId: string; parts: readonly Part[];
  joins: readonly unknown[]; transformations: readonly unknown[];
}): string | null {
  const { parts, joins, transformations } = input;
  if (!parts.length || new Set(parts.map(p=>p.id)).size !== parts.length || parts.some(p=>
    !p.id || !["prefix","root","suffix","base","connector"].includes(p.kind) || !p.sourceText?.trim() || !p.surfaceText?.trim() ||
    p.id !== input.componentPartId && p.kind !== "connector" && !p.gloss?.trim()) ||
    parts.map(p=>p.surfaceText).join("") !== input.spelling) return "unsupported_or_incomplete_reviewed_word_parts";
  const anchor = parts.find(p=>p.id === input.componentPartId);
  if (!anchor || anchor.kind !== "root" || anchor.sourceText !== input.root) return "reviewed_root_component_mismatch";
  if (joins.length !== parts.length - 1 || joins.some((join,index)=> {
    if (!join || typeof join !== "object") return true;
    const value=join as Record<string,unknown>;
    return value.joinType !== "none" || value.afterPartId !== undefined && value.afterPartId !== parts[index].id ||
      value.beforePartId !== undefined && value.beforePartId !== parts[index+1].id;
  })) return "reviewed_word_joins_invalid";
  const changed = new Set<string>();
  for (const value of transformations) {
    if (!value || typeof value !== "object") return "reviewed_spelling_change_invalid";
    const change=value as Transformation;
    if ([change.type,change.sourcePartId,change.sourceText,change.surfaceText,change.explanation].some(v=>typeof v!=="string") || !change.explanation.trim() || changed.has(change.sourcePartId)) return "reviewed_spelling_change_invalid";
    const part=parts.find(p=>p.id===change.sourcePartId);
    if (!part || change.sourceText!==part.sourceText || change.surfaceText!==part.surfaceText) return "reviewed_spelling_change_invalid";
    try { reviewedTransformation(change); } catch { return "reviewed_spelling_change_invalid"; }
    changed.add(change.sourcePartId);
  }
  if (parts.some(p=>(p.sourceText!==p.surfaceText)!==changed.has(p.id))) return "reviewed_spelling_change_invalid";
  return null;
}
