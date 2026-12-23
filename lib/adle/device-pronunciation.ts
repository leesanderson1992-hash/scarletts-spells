export type DevicePronunciation = { word: string; ipa: string };

/** Playback-only respelling for words a device voice can misread.
 * The selected canonical IPA gates this; Dictionary facts and visible text stay intact.
 * Browser speech has no portable IPA/SSML phoneme support.
 */
export function deviceSpeechText(text: string, pronunciation?: DevicePronunciation): string {
  if (!pronunciation) return text;
  const word = pronunciation.word.toLowerCase();
  const ipa = pronunciation.ipa.replace(/[\/ˈˌ.\s]/g, "");
  const respelling = word === "retying" && ipa === "riːtaɪɪŋ" ? "ree tying"
    : word === "retie" && ipa === "riːtaɪ" ? "ree tie"
    : word === "copied" && ipa === "kɒpid" ? "cop eed" : null;
  if (!respelling) return text;
  const matches = [...text.matchAll(/\b(?:retying|retie|copied)\b/gi)].filter(match => match[0].toLowerCase() === word);
  if (matches.length !== 1) return text;
  const match = matches[0];
  return text.slice(0, match.index) + respelling + text.slice(match.index! + match[0].length);
}
