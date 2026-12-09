import type { MorphologyWordSnapshot } from "./payload";

/** Frozen frame retained for compatibility with issued lesson snapshots. */
export function mentMeaningFrame(baseDefinition: string) {
  return `The act, process or result of ${baseDefinition}`;
}

const activityVerbForms: Readonly<Record<string, string>> = {
  disagree: "disagreeing", speak: "speaking", share: "sharing", say: "saying", change: "changing",
  go: "going", give: "giving", take: "taking", grow: "growing", become: "becoming", succeed: "succeeding",
  make: "making", form: "forming", feel: "feeling",
};

/** Grammatical activity framing, without rewriting either Dictionary sense. */
export function mentActivityMeaning(baseDefinition: string) {
  const definition = baseDefinition.replace(/^to\s+/iu, "");
  const phrase = definition.replace(/(^|, | or | and )(\w+)\b/gu, (match, join: string, word: string) =>
    activityVerbForms[word.toLowerCase()] ? `${join}${activityVerbForms[word.toLowerCase()]}` : match);
  return mentMeaningFrame(/^cheerful\b/iu.test(phrase) ? `being ${phrase[0].toLowerCase()}${phrase.slice(1)}` : phrase);
}

/** Compose only a supported grammatical frame from the frozen canonical part
 * gloss. Never choose an act/process/result category from the word's letters. */
export function canonicalMentActivityMeaning(word: Pick<MorphologyWordSnapshot, "parts" | "baseMeaning" | "semanticBaseText"> & Partial<Pick<MorphologyWordSnapshot, "partsMeaning" | "derivedMeaning">> | undefined, legacyGrammar = false): string | null {
  if (!word) return null;
  if (word.partsMeaning?.version === "dictionary_parts_v1") return word.derivedMeaning?.trim() || null;
  const suffixes = word.parts.filter(part => part.role === "suffix" && part.sourceText === "ment" && part.text === "ment");
  if (suffixes.length !== 1 || !suffixes[0].gloss?.trim()) return null;
  let frame = suffixes[0].gloss.trim().replace(/[.!]$/u, "");
  if (/^the name of an action or result$/iu.test(frame)) frame += " of";
  if (!/\bof$/iu.test(frame)) return null;
  frame = frame[0].toUpperCase() + frame.slice(1);
  const separator = word.baseMeaning.indexOf(":");
  const baseMeaning = separator >= 0 && word.baseMeaning.slice(0, separator).trim().toLowerCase() === word.semanticBaseText?.toLowerCase()
    ? word.baseMeaning.slice(separator + 1).trim() : word.baseMeaning;
  const forms = { ...activityVerbForms, ...(!legacyGrammar ? { write: "writing" } : {}), enjoy: "enjoying", develop: "developing", achieve: "achieving", organise: "organising",
    control: "controlling", play: "playing", represent: "representing", manage: "managing", support: "supporting" };
  let phrase: string;
  if (/^to\s+/iu.test(baseMeaning)) {
    const definition = baseMeaning.replace(/^to\s+/iu, "");
    const first = definition.match(/^\w+/u)?.[0].toLowerCase();
    if (!first || !(first in forms)) return null;
    phrase = definition.replace(/(^|, | or | and )(\w+)\b/gu, (match, join: string, verb: string) => {
      const inflected = forms[verb.toLowerCase() as keyof typeof forms];
      return inflected ? `${join}${inflected}` : match;
    });
  } else if (/^cheerful\b/iu.test(baseMeaning)) phrase = `being ${baseMeaning[0].toLowerCase()}${baseMeaning.slice(1)}`;
  else return null;
  return `${frame} ${phrase}`;
}

/** Show only changes supported by the frozen source/surface word parts. */
export function mentBuildTransformation(word: MorphologyWordSnapshot) {
  const base = word.semanticBaseText;
  const stem = word.teachingBaseText;
  if (!base || !stem || base === stem || word.displayWord !== `${stem}ment`
    || !word.parts.some(part => part.role === "suffix" && part.sourceText === "ment" && part.text === "ment")
    || !word.parts.some(part => part.sourceText === base && part.text === stem)) return null;
  const explanation = base.endsWith("e") && stem === base.slice(0, -1) ? "Drop the final e before adding -ment."
    : base.endsWith("y") && stem === `${base.slice(0, -1)}i` ? "Change the final y to i before adding -ment." : null;
  return explanation ? { base, stem, ending: "ment", result: word.displayWord, explanation } : null;
}

/** Generated only from the frozen approved parts, never from a copied route gloss. */
export function mentPartsMeaning(parts: readonly { kind: string; sourceText: string; gloss: string }[], explanation: string, base?: { text: string; meaning: string; kind: "base" | "root" }): import("./payload").MorphologyPartsMeaning {
  return { version: "dictionary_parts_v1", ...(base ? { base } : {}), components: parts.map(part => ({ text: part.sourceText, meaning: part.gloss,
    role: part.kind as import("./payload").MorphologyPartRole })), ...(explanation ? { explanation } : {}) };
}
