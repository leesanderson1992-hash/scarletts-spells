import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadSchwaDictionaryFamily } from '../lib/adle/weak-vowel/canonical-family-loader';

const base = '11111111-1111-4111-8111-111111111111';
const member = '22222222-2222-4222-8222-222222222222';
const old = { family_key: 'agree-old', canonical_family_key: 'agree-current', review_status: 'approved', canonical_base_word_id: base, base_lemma: 'agree' };
const current = { ...old, family_key: 'agree-current' };
function client(options: { wrongSense?: boolean; unapproved?: boolean; missingMember?: boolean } = {}) {
  const tables: Record<string, Record<string, unknown>[]> = {
    teaching_dictionary_families_with_current_meaning: [{ ...old, review_status: options.unapproved ? 'draft' : 'approved' }, current],
    teaching_dictionary_current_sense_family_memberships: [base, ...(options.missingMember ? [] : [member])].map(id => ({ family_key: current.family_key, canonical_word_id: id, sense_id: options.wrongSense ? 'another-meaning' : 'review' })),
    canonical_teaching_dictionary_words: [{ id: base, display_word: 'agree' }, { id: member, display_word: 'agreement' }].map(w => ({ ...w, row_status: 'active', review_status: 'approved_for_first_exposure', dialect_code: 'en-GB' })),
  };
  return { from(name: string) {
    let rows = [...(tables[name] ?? [])];
    const q = { select() { return q; }, eq(k: string, v: unknown) { rows = rows.filter(r => r[k] === v); return q; },
      in(k: string, vs: unknown[]) { rows = rows.filter(r => vs.includes(r[k])); return q; }, order() { return q; }, limit(n: number) { rows = rows.slice(0, n); return q; },
      then(resolve: (v: unknown) => unknown) { return Promise.resolve({ data: rows, error: null }).then(resolve); } };
    return q;
  } } as unknown as SupabaseClient;
}
const direct = await loadSchwaDictionaryFamily(client(), member, 'review', current.family_key);
const historical = await loadSchwaDictionaryFamily(client(), member, 'review', old.family_key);
assert(direct);
assert.deepEqual(historical, direct, 'A published predecessor resolves to the identical current family');
assert.equal(historical?.authorityId, 'dictionary:agree-current');
assert.deepEqual(historical?.members.map(m => m.spelling), ['agree', 'agreement']);
assert.equal(await loadSchwaDictionaryFamily(client({ wrongSense: true }), member, 'review', old.family_key), null, 'Another meaning cannot supply the family');
assert.equal(await loadSchwaDictionaryFamily(client({ unapproved: true }), member, 'review', old.family_key), null, 'Unreviewed predecessor cannot redirect');
assert.equal(await loadSchwaDictionaryFamily(client({ missingMember: true }), member, 'review', old.family_key), null, 'A retired membership cannot return through an alias');
assert.equal(await loadSchwaDictionaryFamily(client(), member, 'review', 'unrecorded-key'), null);
console.log('Schwa published family successor, exact meanings, missing members and approval guards passed.');
