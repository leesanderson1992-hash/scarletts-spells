import {pluralDefinition,type PluralSkill} from './definition';
import {fingerprintSnapshotValue} from '../composable-lesson/canonical-fingerprint';
import {validateAdleCurriculumReleaseManifestV2,type AdleCurriculumReleaseManifestV2} from '../curriculum-release-authority';
import {PLURAL_S_SKILL,pluralWordIssues,type PluralWord} from './contracts';
import {PLURAL_REFLECTION_PROMPT} from './native-lesson';

export const PLURAL_TEACHING_CONTENT={schemaVersion:1,microSkillKey:PLURAL_S_SKILL,teachingVersion:1,
 readingContentVersion:'plural_s_reading_v1',stageSequence:['teaching','sort','match','archery','cover','dictation','reflection'],
 reflectionPrompt:PLURAL_REFLECTION_PROMPT} as const;
export function pluralTeachingContent(skill:PluralSkill=PLURAL_S_SKILL){const c=pluralDefinition(skill);return {...PLURAL_TEACHING_CONTENT,microSkillKey:c.skill,readingContentVersion:c.reading,...((c.ending==='ies'||c.ending==='ves'||c.ending==='irregular')?{stageSequence:['teaching','sort','match','build','archery','cover','dictation','reflection']}: {})};}
export const pluralDictionaryClosure=(words:readonly PluralWord[],skill:PluralSkill=PLURAL_S_SKILL)=>({schemaVersion:1,microSkillKey:skill,
 capability:`plural_${pluralDefinition(skill).ending}_selected_noun_word_and_sentence_audio`,words:words.map(w=>({canonicalWordId:w.canonicalWordId,senseId:w.senseId,
 facts:w.facts,...(w.numberForms?{numberForms:w.numberForms}:{}),baseCanonicalWordId:w.baseCanonicalWordId,baseSenseId:w.baseSenseId,baseFacts:w.baseFacts}))});

export function buildPluralReleasePackage(words:readonly PluralWord[],releaseKey:string,skill:PluralSkill=PLURAL_S_SKILL){
 const config=pluralDefinition(skill);
 if(words.length<6||words.some(w=>pluralWordIssues(w,skill).length)||new Set(words.map(w=>w.canonicalWordId)).size!==words.length||new Set(words.map(w=>w.word)).size!==words.length)
  throw Error('plural_published_pool_not_ready');
 const projections=[{authorityType:config.members,semanticProjection:{schemaVersion:1,microSkillKey:skill,words}},
  {authorityType:'teaching_content' as const,semanticProjection:pluralTeachingContent(skill)},
  {authorityType:'teaching_dictionary_closure' as const,semanticProjection:pluralDictionaryClosure(words,skill)}];
 const authorities=projections.map(a=>({...a,schemaVersion:1 as const,authorityKey:releaseKey+':'+a.authorityType,semanticFingerprint:fingerprintSnapshotValue(a.semanticProjection)}));
 const manifest:AdleCurriculumReleaseManifestV2={schemaVersion:2,releaseKey,route:{routeId:config.route,routeVersion:'v1',activationRouteKey:config.routeKey,payloadVersion:1},
  approvalRefs:[...new Set(words.map(w=>w.approvalRef))].sort(),microSkills:[{microSkillKey:skill,dependencies:authorities.map(a=>({authorityKey:a.authorityKey,authorityType:a.authorityType,authoritySchemaVersion:1,semanticFingerprint:a.semanticFingerprint}))}]};
 const valid=validateAdleCurriculumReleaseManifestV2(manifest);if(!valid.valid)throw Error(valid.errors.join(','));
 const body={schemaVersion:1 as const,activation:'inactive' as const,manifest,authorities};return {...body,packageSha256:fingerprintSnapshotValue(body)};
}
