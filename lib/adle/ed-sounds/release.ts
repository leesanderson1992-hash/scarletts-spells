import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import {validateAdleCurriculumReleaseManifestV2,type AdleCurriculumReleaseManifestV2} from '../curriculum-release-authority';
import {ED_SOUND_SKILLS,ED_SOUNDS_ROUTE} from './contracts';
import {edLessonWordIssues,edTeachingPages,type EdLessonWord,type EdContrastWord} from './lesson';
export function buildEdSoundsReleasePackage(words:readonly EdLessonWord[],contrasts:readonly EdContrastWord[],releaseKey:string,approvalRefs:readonly string[]){
 if(contrasts.length!==4||['mist','guest','band','solid'].some(word=>!contrasts.some(c=>c.word===word&&c.approvalRef&&c.facts?.senseId&&c.facts.pronunciation?.ipa&&c.facts.dictationSentence)))throw Error('ed_release_contrasts_not_ready');
 if(!releaseKey||!approvalRefs.length||words.some(w=>edLessonWordIssues(w).length)||new Set(words.map(w=>w.canonicalWordId)).size!==words.length||ED_SOUND_SKILLS.some(s=>words.filter(w=>w.microSkillKey===s).length<4))throw Error('ed_release_words_not_ready');
 const authorities=ED_SOUND_SKILLS.flatMap(skill=>[
  {authorityType:'ed_sound_word_members' as const,semanticProjection:{schemaVersion:1,microSkillKey:skill,words:words.filter(w=>w.microSkillKey===skill)}},
  {authorityType:'teaching_content' as const,semanticProjection:{schemaVersion:1,microSkillKey:skill,pages:edTeachingPages(words),contrasts,reflectionPrompt:'What will you remember about choosing -ed?'}},
  {authorityType:'teaching_dictionary_closure' as const,semanticProjection:{schemaVersion:1,microSkillKey:skill,capability:'ed_selected_sense_word_and_sentence_audio',words:words.flatMap(w=>[w,...w.meaningVariants??[]]).map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,word:w.word,ipa:w.pronunciationIpa,sentence:w.dictationSentence,targetTokenIndex:w.dictationTargetTokenIndex})),contrasts}},
 ].map(a=>({...a,schemaVersion:1 as const,authorityKey:`${releaseKey}:${skill}:${a.authorityType}`,semanticFingerprint:fingerprintSnapshotValue(a.semanticProjection)})));
 const manifest:AdleCurriculumReleaseManifestV2={schemaVersion:2,releaseKey,route:{routeId:ED_SOUNDS_ROUTE,routeVersion:'v1',activationRouteKey:`${ED_SOUNDS_ROUTE}:v1`,payloadVersion:1},approvalRefs:[...new Set(approvalRefs)].sort(),microSkills:[...ED_SOUND_SKILLS].sort().map(microSkillKey=>({microSkillKey,dependencies:authorities.filter(a=>a.semanticProjection.microSkillKey===microSkillKey).map(a=>({authorityKey:a.authorityKey,authorityType:a.authorityType,authoritySchemaVersion:a.schemaVersion,semanticFingerprint:a.semanticFingerprint}))}))};
 const result=validateAdleCurriculumReleaseManifestV2(manifest);if(!result.valid)throw Error(result.errors.join(','));const body={schemaVersion:1 as const,activation:'inactive' as const,manifest,authorities};return {...body,packageSha256:fingerprintSnapshotValue(body)};
}
