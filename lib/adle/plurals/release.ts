import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import {validateAdleCurriculumReleaseManifestV2,type AdleCurriculumReleaseManifestV2} from '../curriculum-release-authority';
import {PLURAL_S_ROUTE,PLURAL_S_ROUTE_KEY,PLURAL_S_SKILL,pluralWordIssues,type PluralWord} from './contracts';
import {PLURAL_REFLECTION_PROMPT} from './native-lesson';

export const PLURAL_TEACHING_CONTENT={schemaVersion:1,microSkillKey:PLURAL_S_SKILL,teachingVersion:2,
 readingContentVersion:'plural_s_reading_v1',soundPanelVersion:'silent_e_fizz_v1',stageSequence:['teaching','sort','match','archery','cover','dictation','reflection'],
 reflectionPrompt:PLURAL_REFLECTION_PROMPT} as const;
export const pluralDictionaryClosure=(words:readonly PluralWord[])=>({schemaVersion:1,microSkillKey:PLURAL_S_SKILL,
 capability:'plural_s_selected_noun_word_and_sentence_audio',words:words.map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,
 facts:w.facts,baseCanonicalWordId:w.baseCanonicalWordId,baseSenseId:w.baseSenseId,baseFacts:w.baseFacts}))});

export function buildPluralReleasePackage(words:readonly PluralWord[],releaseKey:string){
 if(words.length<6||words.some(w=>pluralWordIssues(w).length)||new Set(words.map(w=>w.canonicalWordId)).size!==words.length||new Set(words.map(w=>w.word)).size!==words.length)
  throw Error('plural_published_pool_not_ready');
 const projections=[{authorityType:'plural_s_word_members' as const,semanticProjection:{schemaVersion:1,microSkillKey:PLURAL_S_SKILL,words}},
  {authorityType:'teaching_content' as const,semanticProjection:PLURAL_TEACHING_CONTENT},
  {authorityType:'teaching_dictionary_closure' as const,semanticProjection:pluralDictionaryClosure(words)}];
 const authorities=projections.map(a=>({...a,schemaVersion:1 as const,authorityKey:releaseKey+':'+a.authorityType,semanticFingerprint:fingerprintSnapshotValue(a.semanticProjection)}));
 const manifest:AdleCurriculumReleaseManifestV2={schemaVersion:2,releaseKey,route:{routeId:PLURAL_S_ROUTE,routeVersion:'v1',activationRouteKey:PLURAL_S_ROUTE_KEY,payloadVersion:1},
  approvalRefs:[...new Set(words.map(w=>w.approvalRef))].sort(),microSkills:[{microSkillKey:PLURAL_S_SKILL,dependencies:authorities.map(a=>({authorityKey:a.authorityKey,authorityType:a.authorityType,authoritySchemaVersion:1,semanticFingerprint:a.semanticFingerprint}))}]};
 const valid=validateAdleCurriculumReleaseManifestV2(manifest);if(!valid.valid)throw Error(valid.errors.join(','));
 const body={schemaVersion:1 as const,activation:'inactive' as const,manifest,authorities};return {...body,packageSha256:fingerprintSnapshotValue(body)};
}
