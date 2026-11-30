import 'server-only';
import { canonicalSnapshotJson } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadCanonicalGreekRootFacts } from '@/lib/adle/loaders/greek-root-canonical-loader';
import { GREEK_PILOT, GREEK_PILOT_SUMS, type GreekRootRosterBinding } from '@/lib/adle/morphology/greek-root-canonical';
import type { GreekCompilerAssessment, GreekRootLessonRow } from './greek-root-lesson-review';

/** Admin pool preflight only. No child demand, assignment, publication or activation writes. */
export async function assessNativeGreekPilotPool(db: SupabaseClient, rows: readonly GreekRootLessonRow[], morphologyIds: ReadonlyMap<string, string>) {
  const compiler = new Map<string, GreekCompilerAssessment>();
  const pilot = GREEK_PILOT.map(([word]) => rows.find(row => row.word.toLowerCase() === word));
  const roster: GreekRootRosterBinding[] = [];
  let issue = '';
  for (const [index, row] of pilot.entries()) {
    const root = GREEK_PILOT[index][1];
    const family = row?.families.filter(f => f.root === root && f.approved);
    const analysis = row?.bundle?.analyses.find(a => a.senseId === row.senseId);
    const links = analysis?.familyLinks?.filter(link => family?.some(f => f.familyKey === link.familyKey)) ?? [];
    if (!row || !row.canonicalVerified || row.excluded || !row.senseId || family?.length !== 1 || links.length !== 1) {
      issue = 'Save and verify all five approved pilot meanings and their exact current root-family links.';
      break;
    }
    roster.push({ canonicalWordId: row.id, senseId: row.senseId, familyKey: links[0].familyKey, componentPartId: links[0].componentPartId });
  }
  if (!issue) {
    try {
      const closure = await loadCanonicalGreekRootFacts(db, roster);
      if (closure.words.some((word, i) => {
        const row = pilot[i]!;
        const sense = row.bundle?.senseSet.senses.find(s => s.id === row.senseId);
        const pronunciation = row.bundle?.senseSet.pronunciations.find(p => p.id === sense?.pronunciationId);
        const analysis = row.bundle?.analyses.find(a => a.senseId === row.senseId);
        const saved = {definition:word.definition, partOfSpeech:word.partOfSpeech, pronunciationId:word.pronunciationId, ipa:word.ipa, spokenSyllableCount:word.spokenSyllableCount, stressPattern:word.stressPattern, sentence:word.sentence, targetTokenIndex:word.targetTokenIndex, parts:word.parts, joins:word.joins, transformations:word.transformations, wordSum:word.wordSum};
        const observed = {definition:sense?.definition, partOfSpeech:sense?.partOfSpeech, pronunciationId:sense?.pronunciationId, ipa:pronunciation?.ipa, spokenSyllableCount:pronunciation?.spokenSyllableCount, stressPattern:pronunciation?.stressPattern, sentence:sense?.dictationSentence, targetTokenIndex:sense?.dictationTargetTokenIndex, parts:analysis?.parts, joins:analysis?.joins, transformations:analysis?.transformations, wordSum:analysis?.wordSum};
        const family = row.families.find(f => f.familyKey === roster[i].familyKey)!;
        const freshFamily = closure.families.find(f => f.familyKey === family.familyKey);
        return word.morphologyId !== morphologyIds.get(`${row.id}:${row.senseId}`) || Date.parse(word.reviewedAt) !== Date.parse(row.bundle?.sourceSenseReviewedAt ?? '') || word.spelling.toLowerCase() !== GREEK_PILOT[i][0] || word.wordSum !== GREEK_PILOT_SUMS[i] || canonicalSnapshotJson(saved) !== canonicalSnapshotJson(observed) || !freshFamily || freshFamily.revision !== family.revision || freshFamily.rootWordId !== family.rootWordId || freshFamily.rootSenseId !== family.rootSenseId || freshFamily.meaning !== family.meaning;
      }) || closure.families.map(f => f.root).join('|') !== 'bio|geo') {
        issue = 'The saved pilot content does not match the approved five-word lesson.';
      }
    } catch {
      issue = 'The native lesson dictionary check is unavailable or its saved source has changed. Refresh after lesson setup is installed.';
    }
  }
  for (const row of rows) {
    const inPilot = GREEK_PILOT.some(([word]) => word === row.word.toLowerCase());
    compiler.set(row.id, {
      status: inPilot && !issue ? 'ready' : 'blocked',
      issues: inPilot ? (issue ? [issue] : []) : ['This word is outside the current five-word Greek pilot; adding it needs a matching lesson release.'],
      sourceFingerprint: row.sourceFingerprint,
      compilerRevision: 'greek_root_word_lab:v1:canonical-preflight',
      // A successful compiler check never establishes publication or activation.
      publishedSourceFingerprint: null,
    });
  }
  return compiler;
}
