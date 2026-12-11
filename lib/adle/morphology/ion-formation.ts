import { auditCanonicalMorphology } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import type { CanonicalPart } from "@/lib/teaching-dictionary-manager/canonical-morphology";
import type { SuffixAdjectiveSource } from "@/lib/teaching-dictionary-manager/suffix-adjective-source-facts";
import { suffixImmediateBaseMeaning } from "@/lib/teaching-dictionary-manager/suffix-immediate-base-facts";

export function ateIonResult(base: string, word: string) {
  return base.endsWith("ate") && word === base.slice(0, -1) + "ion";
}

/** A preserved deeper -ation analysis may teach a complete -ate verb + -ion.
 * Both analyses must agree on every preceding component; letters alone cannot
 * manufacture a verb or replace approved Dictionary parts. */
export function reviewedAteIonBase(word: string, parts: readonly CanonicalPart[], source?: SuffixAdjectiveSource) {
  const meaning = suffixImmediateBaseMeaning(source);
  const verb = source?.morphology?.parts;
  if (!meaning || !ateIonResult(meaning.text, word) || !verb || verb.at(-1)?.kind !== "suffix"
    || verb.at(-1)?.sourceText !== "ate" || parts.at(-1)?.sourceText !== "ation"
    || verb.map(p=>p.surfaceText).join("") !== meaning.text
    || auditCanonicalMorphology({parts:verb,joins:source!.morphology!.joins,displayWord:meaning.text,linkedToFamily:false}).status !== "canonical") return false;
  const identity = (items: readonly CanonicalPart[]) => JSON.stringify(items.map(p=>[p.kind,p.sourceText]));
  return identity(verb.slice(0,-1)) === identity(parts.slice(0,-1));
}

export function ionFormationEligible(word: string, parts: readonly CanonicalPart[], source?: SuffixAdjectiveSource, pendingBase = false) {
  const suffix = parts.at(-1);
  if (suffix?.kind !== "suffix") return false;
  if (suffix.sourceText === "ion") {
    if (!word.endsWith("ation")) return true;
    const base = parts.slice(0,-1).map(p=>p.sourceText).join("");
    return ateIonResult(base, word);
  }
  // Candidate selection may queue this formation for its scoped verb check.
  // Publishing and frozen runtime validation never enable pendingBase.
  return suffix.sourceText === "ation" && word.endsWith("ation") &&
    (reviewedAteIonBase(word, parts, source) || pendingBase && parts.slice(0,-1).every(p=>p.kind === "root" || p.kind === "prefix"));
}
