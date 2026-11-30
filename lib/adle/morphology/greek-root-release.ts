import { fingerprintSnapshotValue } from '@/lib/adle/composable-lesson/canonical-fingerprint';
import { validateAdleCurriculumReleaseManifestV2, type AdleCurriculumReleaseManifestV2 } from '@/lib/adle/curriculum-release-authority';
import type { GreekDictionaryClosure } from '@/lib/adle/loaders/greek-root-canonical-loader';
import { GREEK_ROOT_ROUTE, GREEK_ROOT_SKILL, GREEK_PILOT, GREEK_PILOT_SUMS, greekWordBlocker } from './greek-root-canonical';
import { greekTeachingAuthority } from './greek-root-teaching';
/** An inactive curriculum artifact contains no child, assignment or execution permit. */
export function buildGreekRootReleasePackage(input:{releaseKey:string;approvalRefs:readonly string[];closure:GreekDictionaryClosure}){
  const c=structuredClone(input.closure);
  if(!input.releaseKey.trim() || !input.approvalRefs.length || input.approvalRefs.some(r=>!r.trim()) || new Set(input.approvalRefs).size!==input.approvalRefs.length)throw Error('greek_release_approval_references_required');
  if(!c || Object.keys(c).length!==5 || c.sourceClass!=='canonical_reviewed' || c.families.length!==2 || c.words.length!==5 || c.roster.length!==5 || c.families.map(f=>f.root).join('|')!=='bio|geo')throw Error('greek_release_dictionary_incomplete');
  const {dictionaryFingerprint,...dictionary}=c;
  if(dictionaryFingerprint!==fingerprintSnapshotValue(dictionary))throw Error('greek_release_stale_dictionary');
  for(const [i,w] of c.words.entries()){
    const family=c.families.find(f=>f.familyKey===c.roster[i].familyKey);
    if(!family || family.root!==GREEK_PILOT[i][1] || w.spelling!==GREEK_PILOT[i][0] || w.wordSum!==GREEK_PILOT_SUMS[i] || greekWordBlocker(w,family,c.roster[i]))throw Error('greek_release_dictionary_invalid');
  }
  const common={schemaVersion:1 as const,microSkillKey:GREEK_ROOT_SKILL,routeId:GREEK_ROOT_ROUTE};
  const teaching=greekTeachingAuthority({facts:{families:c.families,words:c.words},roster:c.roster,contentVersion:c.dictionaryFingerprint});
  const projections=[
    {type:'family_membership' as const,projection:{...common,families:c.families,roster:c.roster}},
    {type:'teaching_content' as const,projection:{...common,teaching}},
    {type:'teaching_dictionary_closure' as const,projection:{...common,dictionary:c,dictionaryFingerprint:c.dictionaryFingerprint,selectionMode:'explicit_fixed_five' as const}},
  ];
  const authorities=projections.map(({type,projection})=>({authorityKey:`${input.releaseKey}:${GREEK_ROOT_SKILL}:${type}`,authorityType:type,schemaVersion:1 as const,semanticProjection:projection,semanticFingerprint:fingerprintSnapshotValue(projection)}));
  const manifest:AdleCurriculumReleaseManifestV2={schemaVersion:2,releaseKey:input.releaseKey,route:{routeId:GREEK_ROOT_ROUTE,routeVersion:'v1',activationRouteKey:'greek_root_word_lab:v1',payloadVersion:1},approvalRefs:[...input.approvalRefs].sort(),microSkills:[{microSkillKey:GREEK_ROOT_SKILL,dependencies:authorities.map(a=>({authorityKey:a.authorityKey,authorityType:a.authorityType,authoritySchemaVersion:1,semanticFingerprint:a.semanticFingerprint}))}]};
  const validation=validateAdleCurriculumReleaseManifestV2(manifest);if(!validation.valid)throw Error('greek_release_manifest_invalid:'+validation.errors.join(','));
  const body={schemaVersion:1 as const,activation:'inactive' as const,manifest,authorities};
  return {...body,packageSha256:fingerprintSnapshotValue(body)};
}
export type GreekRootReleasePackage=ReturnType<typeof buildGreekRootReleasePackage>;
/** Pure preflight against a fresh database closure. Publication itself remains a guarded database operation. */
export function greekRootReleasePreflight(value:unknown,fresh:GreekDictionaryClosure):boolean{
  try{const p=value as GreekRootReleasePackage;const expected=buildGreekRootReleasePackage({releaseKey:p.manifest.releaseKey,approvalRefs:p.manifest.approvalRefs,closure:fresh});return fingerprintSnapshotValue(value)===fingerprintSnapshotValue(expected);}catch{return false;}
}
