import type { ActivatedBaseWordReleaseAuthority } from '../curriculum-release-activation';

/** Intake checks exact target memberships. Keep every released family containing
 * a target, including all its practice members, plus its immutable authority.
 * Assigned targets outside the old roster are discovered by the normal overlay.
 * The lesson assignment reader continues to use the complete release. */
export function scopeBaseWordIntakeActivation(activation: ActivatedBaseWordReleaseAuthority,
  canonicalWordIds: readonly string[], supportBaseWordIds: readonly string[] = []): ActivatedBaseWordReleaseAuthority {
  const targets = new Set(canonicalWordIds);
  const bases = new Set(supportBaseWordIds);
  const scoped = structuredClone(activation);
  scoped.family.families = scoped.family.families.filter(family =>
    bases.has(family.baseWordId) || family.members.some(member => targets.has(member.canonicalWordId)));
  const members = new Set(scoped.family.families.flatMap(family => family.members.map(member => member.canonicalWordId)));
  scoped.dictionaryWords = scoped.dictionaryWords.filter(word => members.has(word.canonicalWordId));
  return scoped;
}
