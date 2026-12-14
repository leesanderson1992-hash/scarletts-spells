import type { MorphologyWordSnapshot } from "./payload";
import { forgeProgressValid, type GreekForgePiece, type GreekForgeProgress } from "./greek-activity-progress";

/** Forge only the exact contiguous, unchanged parts in the frozen word. */
export function meaningForgeWord(word: MorphologyWordSnapshot) {
  if (!word || typeof word.displayWord !== "string" || typeof word.derivedMeaning !== "string" ||
    !Array.isArray(word.parts) || !Array.isArray(word.joins) || word.parts.some(part => !part ||
      typeof part.id !== "string" || typeof part.text !== "string" || typeof part.sourceText !== "string" ||
      typeof part.gloss !== "string" || !["prefix", "root", "base", "suffix", "connector"].includes(part.role) ||
      !Number.isInteger(part.start) || !Number.isInteger(part.end))) return null;
  const meaning = word.partsMeaning;
  if (meaning?.version !== "dictionary_parts_v1" || typeof meaning.explanation !== "string" || !meaning.explanation.trim() || meaning.explanation.length > 1200 || !Array.isArray(meaning.components) ||
    meaning.components.length !== word.parts.length || meaning.components.some((part, i) => !part || part.text !== word.parts[i].text || part.role !== word.parts[i].role || part.meaning !== word.parts[i].gloss)) return null;
  let cursor = 0;
  if (!word.parts.length || !word.derivedMeaning.trim() || new Set(word.parts.map(p => p.id)).size !== word.parts.length ||
    word.parts.some(part => {
      const valid = part.start === cursor && part.end === cursor + part.text.length && part.sourceText === part.text && Boolean(part.gloss?.trim());
      cursor = part.end;
      return !valid;
    }) || cursor !== word.displayWord.length || word.parts.map(p => p.text).join("") !== word.displayWord ||
    word.joins.length !== word.parts.length - 1 || word.joins.some((join, i) => !join || join.joinType !== "none" || join.afterPartId !== word.parts[i].id || join.beforePartId !== word.parts[i + 1].id)) return null;
  return { id: word.canonicalWordId, definition: word.derivedMeaning,
    parts: word.parts.map(part => ({ id: part.id, kind: part.role, sourceText: part.sourceText,
      surfaceText: part.text, gloss: part.gloss!, displayRange: { start: part.start, end: part.end } })) };
}

/** Distractors also come from these immutable lesson facts. No invented roots. */
export function meaningForgeBank(word: MorphologyWordSnapshot, words: readonly MorphologyWordSnapshot[]): GreekForgePiece[] {
  const target = meaningForgeWord(word);
  if (!target) return [];
  const pieces: GreekForgePiece[] = target.parts.map(part => ({ id: part.id, text: part.surfaceText, role: part.kind as GreekForgePiece["role"], gloss: part.gloss }));
  for (const other of words) for (const part of meaningForgeWord(other)?.parts ?? []) {
    if (pieces.some(piece => piece.text === part.surfaceText && piece.role === part.kind && piece.gloss === part.gloss)) continue;
    let id = `forge-distractor-${pieces.length}`;
    while (pieces.some(piece => piece.id === id)) id += "-extra";
    pieces.push({ id, text: part.surfaceText, role: part.kind as GreekForgePiece["role"], gloss: part.gloss });
  }
  return pieces.sort((a, b) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id));
}

export function meaningForgeProgressValid(value: unknown, words: readonly MorphologyWordSnapshot[]): value is Record<string, GreekForgeProgress> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(([id, progress]) => {
    const word = words.find(w => w.canonicalWordId === id);
    return Boolean(word && meaningForgeWord(word) && forgeProgressValid(progress,
      word.parts.map(part => part.id), meaningForgeBank(word, words).map(piece => piece.id), { allowRetryPending: true }));
  });
}
