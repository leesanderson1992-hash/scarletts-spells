import {ROGUE_VERB_READING_PAGES} from './rogue-teaching';
import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import {validateAdleCurriculumReleaseManifestV2,type AdleCurriculumReleaseManifestV2} from '../curriculum-release-authority';
import {IRREGULAR_PAST_ROUTE,IRREGULAR_PAST_ROUTE_KEY,IRREGULAR_PAST_SKILL,pastWordIssues,type IrregularPastWord,type PastContrast} from './contracts';
export function buildPastReleasePackage(words:readonly IrregularPastWord[],contrasts:readonly PastContrast[],releaseKey:string){
 if(words.length<6||words.some(w=>pastWordIssues(w).length)||new Set(words.map(w=>w.canonicalWordId)).size!==words.length||!contrasts.length)throw Error('past_published_pool_not_ready');
 const projections=[{authorityType:'irregular_past_word_members' as const,semanticProjection:{schemaVersion:1,microSkillKey:IRREGULAR_PAST_SKILL,words}},
 {authorityType:'teaching_content' as const,semanticProjection:{schemaVersion:1,microSkillKey:IRREGULAR_PAST_SKILL,teachingVersion:1,readingPages:ROGUE_VERB_READING_PAGES,contrastPolicy:'one_rotating_v1',contrasts,reflectionPrompt:'What will help you remember an irregular past partner?'}},
 {authorityType:'teaching_dictionary_closure' as const,semanticProjection:{schemaVersion:1,microSkillKey:IRREGULAR_PAST_SKILL,capability:'irregular_past_selected_sense_word_and_sentence_audio',words:words.map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,facts:w.facts,baseCanonicalWordId:w.baseCanonicalWordId,baseFacts:w.baseFacts})),contrasts}}];
 const authorities=projections.map(a=>({...a,schemaVersion:1 as const,authorityKey:`${releaseKey}:${a.authorityType}`,semanticFingerprint:fingerprintSnapshotValue(a.semanticProjection)}));
 const manifest:AdleCurriculumReleaseManifestV2={schemaVersion:2,releaseKey,route:{routeId:IRREGULAR_PAST_ROUTE,routeVersion:'v1',activationRouteKey:IRREGULAR_PAST_ROUTE_KEY,payloadVersion:1},approvalRefs:[...new Set([...words.map(w=>w.approvalRef),...contrasts.map(c=>c.approvalRef)])].sort(),microSkills:[{microSkillKey:IRREGULAR_PAST_SKILL,dependencies:authorities.map(a=>({authorityKey:a.authorityKey,authorityType:a.authorityType,authoritySchemaVersion:1,semanticFingerprint:a.semanticFingerprint}))}]};
 const valid=validateAdleCurriculumReleaseManifestV2(manifest);if(!valid.valid)throw Error(valid.errors.join(','));const body={schemaVersion:1 as const,activation:'inactive' as const,manifest,authorities};return {...body,packageSha256:fingerprintSnapshotValue(body)};
}
