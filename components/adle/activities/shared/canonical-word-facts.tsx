import type { DegreeWord } from "@/lib/adle/inflection/contracts";

type Facts = NonNullable<DegreeWord["facts"]>;
const normalise = (text: string) => text.trim().toLocaleLowerCase("en-GB").replace(/[.!?]+$/, "");

/** A complete base can have deeper parts; its identical single-part gloss adds no information. */
export function additionalCanonicalParts(word: string, facts: Facts) {
  const [part] = facts.parts;
  return facts.parts.length === 1 && part.kind === "base"
    && normalise(part.sourceText) === normalise(word)
    && normalise(part.gloss) === normalise(facts.meaning) ? [] : facts.parts;
}

export function CanonicalWordFacts({ word, facts }: { word: string; facts: Facts }) {
  const parts = additionalCanonicalParts(word, facts);
  return <div className="canonical-word-facts mx-auto grid max-w-xl gap-2 rounded-2xl p-4 text-center">
    <p><strong>{word}</strong> — {facts.meaning}</p>
    {parts.length > 0 ? <p aria-label={`Parts of ${word}`}>{parts.map((part, index) => <span key={part.id}>
      {index ? " · " : ""}<strong>{part.sourceText}</strong>: {part.gloss}
    </span>)}</p> : null}
  </div>;
}
