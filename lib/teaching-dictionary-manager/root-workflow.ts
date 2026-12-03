/** Separate curricula share mechanics, never their family choices or publication authority. */
export const ROOT_WORKFLOWS = {
  D4_MOR_ROOTS_COMMON_LATIN_ROOTS: {language:"Latin",routeId:"latin_root_word_lab",title:"Common Latin roots",origins:["Latin","Latin-derived"]},
  D4_MOR_ROOTS_COMMON_GREEK_ROOTS: {language:"Greek",routeId:"greek_root_word_lab",title:"Common Greek roots",origins:["Greek","Greek-derived"]},
} as const;
export type RootReviewSkill = keyof typeof ROOT_WORKFLOWS;
export const DEFAULT_ROOT_SKILL:RootReviewSkill="D4_MOR_ROOTS_COMMON_LATIN_ROOTS";
export function isRootReviewSkill(skill:unknown):skill is RootReviewSkill {
  return typeof skill==="string"&&Object.hasOwn(ROOT_WORKFLOWS,skill);
}
export function rootWorkflow(skill:RootReviewSkill=DEFAULT_ROOT_SKILL){return ROOT_WORKFLOWS[skill];}
export function rootOriginMatches(origin:string,skill:RootReviewSkill=DEFAULT_ROOT_SKILL){return (rootWorkflow(skill).origins as readonly string[]).includes(origin);}
export function rootReflectionPrompt(skill:RootReviewSkill=DEFAULT_ROOT_SKILL){return `How did finding the ${rootWorkflow(skill).language} root help you understand or spell a word?`;}
