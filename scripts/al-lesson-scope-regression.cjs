/* eslint-disable @typescript-eslint/no-require-imports -- Exercises server publication adapters without database writes. */
const assert = require('node:assert/strict');
const { isAlLessonSpelling } = require('../lib/adle/morphology/al-lesson-scope');
const { suffixTeachingPattern } = require('../lib/adle/morphology/suffix-teaching-pattern');
const { evaluateLessonCandidate } = require('../lib/teaching-dictionary-manager/lesson-candidate');
const { emptyMetadata, emptyMorphology, routeWithSharedFacts } = require('../lib/teaching-dictionary-manager/contracts');
const { canonicalWordSum } = require('../lib/teaching-dictionary-manager/canonical-morphology');
const { projectPublishedSuffixFacts } = require('../lib/teaching-dictionary-manager/published-suffix-runtime-facts');
const { prepareAbleIbleWord } = require('../lib/teaching-dictionary-manager/able-ible-review');
Object.assign(process.env, { ADLE_ROUTE_ACTIVATION_ENVIRONMENT: 'staging', NEXT_PUBLIC_SUPABASE_URL: 'https://qkpjbajicacbrphthibk.supabase.co' });
const skill = 'D4_MOR_SUFFIXES_AL';
function fixture(word, components, pos = 'adjective') {
  let cursor = 0;
  const parts = components.map(([kind, sourceText, surfaceText = sourceText], i) => {
    const start = cursor; cursor += surfaceText.length;
    return { id: 'p'+i, kind, sourceText, surfaceText, gloss: kind === 'suffix' ? 'connected with' : 'Reviewed component meaning', displayRange: { start, end: cursor } };
  });
  const joins = parts.slice(1).map((p,i) => ({ afterPartId: parts[i].id, beforePartId: p.id, joinType: 'none' }));
  const transformations = parts.filter(p => p.sourceText !== p.surfaceText).map(p => ({ type: 'other_reviewed_change', sourcePartId: p.id, sourceText: p.sourceText, surfaceText: p.surfaceText, explanation: 'Reviewed fixture stem spelling.' }));
  const senseSet = { senses: [{ id: 'selected', definition: 'Reviewed adjective meaning', partOfSpeech: pos, pronunciationId: 'uk', dictationSentence: 'A '+word+' example.', dictationTargetTokenIndex: 1 }], pronunciations: [{ id: 'uk', ipa: '/ˈtest.ə/', spokenSyllableCount: 2, stressPattern: 'primary-unstressed' }] };
  const morphology = { analysisStatus: 'approved', reviewStatus: 'approved_for_first_exposure', parts, joins, transformations, wordSum: canonicalWordSum(parts,word) };
  const familyLinks = [{ sense_id: 'selected', family_key: 'reviewed-family', component_part_id: parts.find(p => ['base','root'].includes(p.kind)).id, relationship_kind: 'derived' }];
  const payload = { displayWord: word, definition: senseSet.senses[0].definition, dictationSentence: senseSet.senses[0].dictationSentence, dictationTargetTokenIndex: 1, ageBand: 'upper_primary', frequencyBand: 'medium', complexityBand: 'medium', metadata: { ...emptyMetadata(), syllables: '2', phoneme_hint: '/ˈtest.ə/', stress_pattern: 'primary-unstressed', has_schwa: true }, canonicalMorphology: { ...emptyMorphology(), ...morphology, rawPartOfSpeech: pos }, senseSet, skillKeys: [skill], skillSenseIds: { [skill]: 'selected' }, routeContents: [] };
  payload.routeContents = [routeWithSharedFacts({ routeId: 'dynamic_affix_word_lab', routeVersion: 'v3', microSkillKey: skill, wordMeaning: '', wordSum: '', content: { meaningBinKey: 'connected_with', expectedProfileId: 'profile', expectedSourceRowHash: 'hash', teachingFamilyPartId: familyLinks[0].component_part_id } },payload)];
  return { word, parts, senseSet, morphology, familyLinks, payload, input: { wordId: word, displayWord: word, skillKey: skill, senseId: 'selected', senseSet, morphology, familyLinks } };
}
const accepted = [fixture('magical',[['base','magic'],['suffix','al']]), fixture('thermal',[['root','therm'],['suffix','al']]), fixture('geothermal',[['root','geo'],['root','therm'],['suffix','al']]), fixture('natural',[['base','nature','natur'],['suffix','al']]), fixture('serial',[['base','series','seri'],['suffix','al']]), fixture('unnatural',[['prefix','un'],['base','nature','natur'],['suffix','al']])];
const rejected = [fixture('financial',[['base','finance','financ'],['suffix','ial']]), fixture('facial',[['base','face','fac'],['connector','i'],['suffix','al']]), fixture('ritual',[['root','rit'],['connector','u'],['suffix','al']]), fixture('factual',[['base','fact','factu'],['suffix','al']]), fixture('partial',[['base','part','parti'],['suffix','al']]), fixture('proposal',[['base','propose','propos'],['suffix','al']],'noun')];
const original = process.env.ADLE_SUFFIX_CURRICULUM_V2;
(async () => {
 try {
  for (const flag of ['enabled','disabled']) {
   process.env.ADLE_SUFFIX_CURRICULUM_V2 = flag;
   for (const f of accepted) {
    const before = JSON.stringify(f.input);
    assert(isAlLessonSpelling(f.word,f.parts));
    assert(suffixTeachingPattern({ skill, word:f.word, partOfSpeech:'adjective', parts:f.parts }));
    assert.equal(evaluateLessonCandidate(f.input).status,'ready',f.word);
    const projected = projectPublishedSuffixFacts(f.payload,skill);
    assert(projected,'Published canonical facts rejected: '+f.word);
    assert.deepEqual(projected.parts,f.parts,'True root/base parts must survive');
    assert.equal(JSON.stringify(f.input),before,'Existing approvals must remain unchanged');
   }
   const seriRoot = fixture('serial',[['root','seri'],['suffix','al']]);
   assert(isAlLessonSpelling(seriRoot.word,seriRoot.parts));
   assert(suffixTeachingPattern({skill,word:seriRoot.word,partOfSpeech:'adjective',parts:seriRoot.parts}));
   assert(projectPublishedSuffixFacts(seriRoot.payload,skill));
   for (const f of rejected) {
    assert.equal(evaluateLessonCandidate(f.input).status,'not_match',f.word);
    assert.equal(suffixTeachingPattern({ skill,word:f.word,partOfSpeech:f.senseSet.senses[0].partOfSpeech,parts:f.parts }),null,f.word);
    assert.equal(projectPublishedSuffixFacts(f.payload,skill),null,f.word);
    assert(require('../lib/teaching-dictionary-manager/contracts').routeBlockers(f.payload.routeContents[0],f.payload).some(x=>x.includes('adjective-forming -al only')),f.word);
    await assert.rejects(prepareAbleIbleWord({ from(){throw new Error('Unexpected database access');} },{wordId:f.word,displayWord:f.word,senseSet:f.senseSet,analyses:[{senseId:'selected',...f.morphology}]},'selected',{},skill),/adjective-forming -al only/,f.word);
   }
  }
  process.env.ADLE_SUFFIX_CURRICULUM_V2 = 'enabled';
  const multi = accepted[2];
  const chosen = structuredClone(multi.payload);
  chosen.routeContents[0].content.teachingFamilyPartId = multi.parts[1].id;
  const projected = projectPublishedSuffixFacts(chosen,skill);
  assert(projected,'A reviewed second root can be selected');
  assert.equal(projected.route.content.semanticBaseText,'therm');
  assert.equal(projected.teachingParts[0].sourceText,'therm');
  assert.deepEqual(projected.parts,multi.parts,'Deeper analysis must remain intact');
  const missingSelection = structuredClone(chosen);delete missingSelection.routeContents[0].content.teachingFamilyPartId;
  assert.equal(projectPublishedSuffixFacts(missingSelection,skill),null,'Do not guess between several roots');
  const wrongSelection = structuredClone(chosen);wrongSelection.routeContents[0].content.teachingFamilyPartId='missing';
  assert.equal(projectPublishedSuffixFacts(wrongSelection,skill),null,'Invalid selected root cannot be used');
  for (const f of [accepted[1],multi,accepted[4],accepted[5]]) {
   const component = f.parts.find(p=>p.kind==='base'||p.kind==='root'); if(f===multi) assert.equal(component.id,f.parts[0].id); const selectedComponent=f===multi?f.parts[1]:component;
   const provenance = { sourceCategory:'internal_authored',sourceName:'Synthetic reviewed regression',sourceUrl:'',sourceLicence:'',sourceUseNote:'',confidence:'high' };
   const tables = { canonical_teaching_dictionary_suffix_profiles:{id:'profile',source_row_hash:'hash',meaning_bins:[{id:'connected_with'}]}, teaching_dictionary_current_sense_family_memberships:[{component_part_id:selectedComponent.id,base_meaning:selectedComponent.gloss}], teaching_dictionary_route_content_versions:null, canonical_teaching_dictionary_words:{source_category:provenance.sourceCategory,source_name:provenance.sourceName,confidence:'high'}, canonical_teaching_dictionary_word_metadata:{written_syllable_breakdown:f.word.slice(0,-2)+"·al"} };
   const db = { from(table) { assert(Object.hasOwn(tables,table),'Unexpected read '+table);const result={data:tables[table],error:null};const q={select(){return q},eq(){return q},order(){return q},limit(){return q},single(){return Promise.resolve(result)},maybeSingle(){return Promise.resolve(result)},then(resolve,reject){return Promise.resolve(result).then(resolve,reject)}};return q; } };
   const bundle = {wordId:f.word,displayWord:f.word,senseSet:f.senseSet,analyses:[{senseId:'selected',familyKey:'reviewed-family',...f.morphology}]};
   const prepared = await prepareAbleIbleWord(db,bundle,'selected',{age_band:'upper_primary',frequency_band:'medium',complexity_band:'medium',has_schwa:'Yes'},skill);
   assert.equal(prepared.payload.routeContents[0].content.teachingFamilyPartId,selectedComponent.id);
   assert.equal(projectPublishedSuffixFacts(prepared.payload,skill).route.content.semanticBaseText,selectedComponent.sourceText);
   assert.deepEqual(prepared.payload.canonicalMorphology.parts,f.parts,'Preparation reuses approved parts');
  }
  const { selectDynamicAffixWordLab, compileDynamicAffixWordLabPayload, validateDynamicAffixWordLabPayload } = require('../lib/adle/morphology/affix-word-lab');
  const seed = require('../docs/implementation/seed-data/teaching-dictionary/candidates/2026-07-28-dynamic-suffix-al/reviewed-staging-package.json');
  const mapParts = parts => parts.map(p=>({id:p.id,role:p.kind,text:p.surfaceText,sourceText:p.sourceText,gloss:p.gloss,start:p.displayRange.start,end:p.displayRange.end}));
  const runtimeWords = accepted.map(f=>{ const p=projectPublishedSuffixFacts(f.payload,skill),c=p.route.content;return {canonicalWordId:f.word,displayWord:f.word,audioText:p.sense.dictationSentence,semanticBaseText:c.semanticBaseText,semanticBaseKind:c.semanticBaseKind,teachingBaseText:f.word.slice(0,-2),baseMeaning:c.baseMeaning,derivedMeaning:p.sense.meaning,effect:'connected_with',affixVariant:'al',affixMeaning:'connected with',parts:mapParts(p.teachingParts),joins:p.teachingJoins,splitPoints:[f.word.length-2],dictationSentence:p.sense.dictationSentence,dictationTargetTokenIndex:1,trueMorphology:{parts:mapParts(p.parts),joins:p.joins,transformations:p.transformations,notes:'Reviewed synthetic fixture',provenance:{source:'published canonical Dictionary snapshot',status:'reviewed'}},approvedTransfer:true};});
  const profile={microSkillKey:skill,position:'after',productionEnabled:true,affixLabel:'-al',affixText:'al',affixMeaning:'connected with',meaningBins:seed.profile.meaningBins,includeMeaningSort:false,wordsByCanonicalId:new Map(runtimeWords.map(w=>[w.canonicalWordId,w])),choices:seed.profile.suffixChoices,reflection:seed.profile.reflection,introduction:seed.profile.introContent};
  const selection=selectDynamicAffixWordLab({profiles:[profile],learningItems:[{learningItemId:'thermal',childId:'fixture',canonicalWordId:'thermal',microSkillKey:skill,itemStatus:'pending',sourceKind:'verified_misspelling',sourceRef:'test',sourceAttemptText:null,reteachPriority:false,ejectedOn:null,intakeOn:'2026-12-09',rowStatus:'active'}]});
  assert(selection,'Approved root target can select a lesson');
  const lesson=compileDynamicAffixWordLabPayload(selection);assert(lesson&&validateDynamicAffixWordLabPayload(lesson),'Root target/practice lesson compiles');
  for(const word of lesson.words.lesson){const original=runtimeWords.find(w=>w.canonicalWordId===word.canonicalWordId);assert.equal(word.derivedMeaning,original.derivedMeaning);assert.equal(word.baseMeaning,original.baseMeaning);assert.deepEqual(word.parts,original.parts);}
  const root = accepted[1];
  assert.equal(evaluateLessonCandidate({...root.input,familyLinks:[]}).status,'needs_facts','A reviewed root family is still required');
  const supportOnly = structuredClone(root.input);supportOnly.senseSet.senses[0].partOfSpeech='root';
  assert.equal(evaluateLessonCandidate(supportOnly).status,'not_match','Standalone root entries remain support only');
  console.log('PASS: -al bases/roots accepted; -ial/-ual suffixes, connectors and added connecting letters rejected in assignment, preparation and published runtime; approvals preserved; retained seri + al accepted; un + nature + al preserved; both flag states checked.');
 } finally { if(original === undefined) delete process.env.ADLE_SUFFIX_CURRICULUM_V2; else process.env.ADLE_SUFFIX_CURRICULUM_V2=original; }
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
