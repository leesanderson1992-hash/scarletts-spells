import { SUFFIX_CURRICULUM } from "./suffix-curriculum";

/** Governed Dynamic Affix V3 profiles. This is route identity, not a suffix-string fallback. */
export const LEGACY_SUFFIX_PROFILE_KEYS = [
  "D4_MOR_SUFFIXES_NESS",
  "D4_MOR_SUFFIXES_ABLE_IBLE",
  "D4_MOR_SUFFIXES_MENT",
  "D4_MOR_SUFFIXES_FUL_LESS",
  "D4_MOR_SUFFIXES_AL",
  "D4_MOR_SUFFIXES_ITY",
  "D4_MOR_SUFFIXES_OUS",
  "D4_MOR_SUFFIXES_LY",
  "D4_MOR_SUFFIXES_TION",
  "D4_MOR_SUFFIXES_SION",
] as const;

/** Includes historical identities so issued lessons remain readable. */
export const DYNAMIC_SUFFIX_PROFILE_KEYS = [...new Set([
  ...LEGACY_SUFFIX_PROFILE_KEYS, ...SUFFIX_CURRICULUM.map(skill => skill.key),
])] as const;
