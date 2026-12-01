import { fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import type { GreekRootFamilyFact, GreekRootWordFact } from './greek-root-canonical';
import type { Transformation } from '@/lib/teaching-dictionary-manager/transformations';

/** A word/sense/morphology-specific review; never a global PHON/PHONE alias. */
export interface GreekRootWrittenFormFact {
  id: string; canonicalWordId: string; senseId: string; morphologyId: string;
  familyKey: string; familyRevision: number; componentPartId: string;
  sourceText: string; surfaceText: string; meaning: string;
  transformation: Transformation;
  reviewedAt: string; approvalRef: string; sourceFingerprint: string;
}
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).length === keys.length && Object.keys(v).every(k => keys.includes(k));
const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
const uuid = (v: unknown): v is string => typeof v === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);

/** Deliberately admits only the owner-reviewed PHON → PHONE written ending.
 * The reviewed source loader must obtain this fact from its current ledger;
 * checking a self-contained fact is not permission to invent a ledger entry.
 */
export function greekRootWrittenFormValid(
  a: GreekRootWrittenFormFact,
  w: Pick<GreekRootWordFact, 'canonicalWordId'|'senseId'|'morphologyId'|'parts'|'transformations'>,
  f: Pick<GreekRootFamilyFact, 'familyKey'|'revision'|'root'|'meaning'>,
): boolean {
  try {
    if (!exact(a, ['id','canonicalWordId','senseId','morphologyId','familyKey','familyRevision',
      'componentPartId','sourceText','surfaceText','meaning','transformation','reviewedAt','approvalRef','sourceFingerprint']) ||
      !uuid(a.id) || !uuid(a.canonicalWordId) || !uuid(a.morphologyId) ||
      a.canonicalWordId !== w.canonicalWordId || a.senseId !== w.senseId || a.morphologyId !== w.morphologyId ||
      a.familyKey !== f.familyKey || a.familyRevision !== f.revision || !Number.isSafeInteger(a.familyRevision) || a.familyRevision < 1 ||
      ![a.senseId,a.componentPartId,a.meaning,a.reviewedAt,a.approvalRef].every(text) ||
      a.componentPartId.includes('/') || !Number.isFinite(Date.parse(a.reviewedAt)) ||
      f.root !== 'phon' || a.sourceText !== 'phon' || a.surfaceText !== 'phone' || a.meaning !== f.meaning) return false;
    const { sourceFingerprint, ...body } = a;
    if (sourceFingerprint !== fingerprintSnapshotValue(body)) return false;
    const matches = w.parts.filter(p => p.id === a.componentPartId);
    if (matches.length !== 1) return false;
    const part = matches[0];
    if (part.kind !== 'root' || part.sourceText !== a.sourceText || part.surfaceText !== a.surfaceText || part.gloss !== a.meaning) return false;
    const t = a.transformation;
    if (!exact(t, ['type','sourcePartId','sourceText','surfaceText','explanation']) ||
      t.type !== 'historical_written_form_variant' || t.sourcePartId !== part.id ||
      t.sourceText !== 'phon' || t.surfaceText !== 'phone' || !text(t.explanation)) return false;
    // One proof cannot excuse any unrelated spelling change, duplicate or hidden ending.
    const changes = w.parts.filter(p => p.sourceText !== p.surfaceText);
    return changes.length === 1 && changes[0].id === part.id && w.transformations.length === 1 &&
      fingerprintSnapshotValue(w.transformations[0]) === fingerprintSnapshotValue(t);
  } catch { return false; }
}
