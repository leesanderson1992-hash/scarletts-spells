import assert from 'node:assert/strict';
import { familyRelationshipFeedback, relationshipSpellingExplanation, type ReviewedFamilyRelationship } from '../lib/teaching-dictionary-manager/family-relationship';
const record = (source: string, surface: string, kind = 'regular_inflection'): ReviewedFamilyRelationship => ({
  id: 'approval', canonical_word_id: 'word', sense_id: 'noun', sense_morphology_id: 'analysis',
  family_key: 'family', canonical_family_key: 'family', current_family_revision: 1, is_current_family: true,
  base_id: 'base', base_sense_id: 'noun', base: source, base_kind: 'free_base', base_part_of_speech: 'noun',
  component_part_id: 'base', relationship_kind: kind, grammatical_classification: null,
  spelling_projection_member: true, component: { id: 'base', kind: 'base', sourceText: source, surfaceText: surface },
  morphology_parts: [{ id: 'base', kind: 'base', sourceText: source, surfaceText: surface }], morphology_transformations: [],
});
const feet = { ...record('foot', 'feet', 'irregular_inflection'), grammatical_classification: 'grammatical_form', spelling_projection_member: false };
assert.equal(relationshipSpellingExplanation(feet), 'whole_form');
assert.match(familyRelationshipFeedback(feet, 'feet', true), /Saved irregular plural · Learn the changed spelling/);
assert.match(familyRelationshipFeedback(feet, 'feet', true), /Lesson requirements checked separately/);
const child = { ...record('child', 'child', 'irregular_inflection'), grammatical_classification: 'grammatical_form', spelling_projection_member: false };
assert.equal(relationshipSpellingExplanation(child), 'retained', 'Grammatical classification does not itself decide spelling usefulness');
const fly = record('fly', 'fli');
fly.morphology_transformations = [{ type: 'change_final_y_to_i', sourcePartId: 'base', sourceText: 'fly', surfaceText: 'fli' }];
assert.equal(relationshipSpellingExplanation(fly), 'reviewed_change');
assert.equal(relationshipSpellingExplanation({ ...fly, morphology_transformations: [] }), 'needs_review');
assert.equal(relationshipSpellingExplanation({ ...fly, morphology_transformations: [{ type: 'change_final_y_to_i', sourcePartId: 'other', sourceText: 'fly', surfaceText: 'fli' }] }), 'needs_review');
const actual = record('actual', 'actual', 'derived');
assert.equal(relationshipSpellingExplanation(actual), 'retained', 'A complete teaching base can have deeper morphology');
const book = record('book', 'book', 'derived'), shelf = record('shelf', 'shelv', 'derived');
assert.match(familyRelationshipFeedback(book, 'bookshelf'), /^book → bookshelf/);
assert.match(familyRelationshipFeedback(shelf, 'bookshelves'), /^shelf → bookshelves/);
const led = { ...record('lead', 'led', 'derived'), grammatical_classification: 'grammatical_form', spelling_projection_member: false };
assert.equal(relationshipSpellingExplanation(led), 'needs_review', 'Ambiguous legacy classification is retained for editorial review');
assert.equal(relationshipSpellingExplanation({ ...record('lie', 'lie'), component: null }), 'needs_review');
console.log('PASS: grammatical relationship, spelling explanation and lesson use remain separate for irregular forms, reviewed rules, complete bases and component families.');
