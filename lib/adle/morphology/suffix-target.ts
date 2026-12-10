import type { SuffixTarget } from './suffix-teaching-pattern';
import type { MorphologyWordSnapshot } from './payload';
export type { SuffixTarget };

export function suffixTargetParts(word: Pick<MorphologyWordSnapshot,'displayWord'|'parts'|'targetSuffix'>) {
  const t = word.targetSuffix;
  if (!t || !Number.isInteger(t.start) || !Number.isInteger(t.end) || t.start <= 0 || t.end <= t.start || t.end >= word.displayWord.length) return null;
  const target = word.parts.find(p => p.start === t.start && p.end === t.end && p.role === 'suffix');
  const later = word.parts.filter(p => p.start >= t.end);
  if (!target || target.text !== word.displayWord.slice(t.start,t.end) || !later.length || later.some(p => p.role !== 'suffix')
    || later.map(p=>p.text).join('') !== word.displayWord.slice(t.end)) return null;
  return { target, later, before: word.displayWord.slice(0,t.start), after: word.displayWord.slice(t.end), cuts: [t.start,t.end] };
}
