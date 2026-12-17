/** Final single vowel letter + single consonant; u in qu belongs to the consonant spelling. */
export function hasDoublingSpelling(base: string): boolean {
  return /(?:^|[^aeiou]|qu)[aeiou][b-df-hj-np-tv-z]$/.test(base) && !/[wxy]$/.test(base);
}

/** Use the selected reviewed pronunciation, not an assumed short-vowel flag. */
export function hasReviewedShortVowel(ipa: string): boolean {
  const spoken = ipa.replace(/[\/ˈˌ.\s]/g, '');
  return /^[^aeiouɑɒɔəɜɪʊʌæɛɐ]*[æeɛɪɒʌ][^aeiouɑɒɔəɜɪʊʌæɛɐ]*$/.test(spoken) && !/[ːˑ]/.test(spoken);
}
