/** A display label only. Never use this in place of a family key or sense ID. */
export function familyDisplayName(family: {
  base: string; meaning?: string | null; coreMeaning?: string | null; partOfSpeech?: string | null; kind?: string | null;
}): string {
  const base = family.base.trim();
  const role = family.kind === "bound_root" ? "bound root" : "base";
  const meaning = (family.coreMeaning ?? family.meaning)?.trim().replace(/[.!]$/u, "");
  return `${base} (${role})${meaning ? ` — ${meaning}` : ""}`;
}

type LexicalFamilyLabel = {
  base_lemma: string;
  base_meaning?: string | null;
  core_meaning?: string | null;
  base_part_of_speech?: string | null;
  base_kind?: string | null;
};

export function lexicalFamilyDisplayName(family: LexicalFamilyLabel): string {
  return familyDisplayName({ base: family.base_lemma, meaning: family.base_meaning, coreMeaning: family.core_meaning,
    partOfSpeech: family.base_part_of_speech, kind: family.base_kind });
}

function displayLemma(lemma: string): string {
  const base = lemma.trim();
  return base.charAt(0).toLocaleUpperCase("en-GB") + base.slice(1);
}

export function adminLexicalFamilyDisplayName(family: LexicalFamilyLabel): string {
  if (family.core_meaning)
    return `${displayLemma(family.base_lemma)} — ${family.core_meaning.trim().replace(/[.!]$/u, "")}`;
  const role = family.base_part_of_speech?.trim();
  if (family.base_kind !== "free_base" || !role || !/^[a-z]+(?: [a-z]+)*$/u.test(role))
    return lexicalFamilyDisplayName(family);
  const meaning = family.base_meaning?.trim().replace(/[.!]$/u, "");
  return `${displayLemma(family.base_lemma)} (${role})${meaning ? ` — ${meaning}` : ""}`;
}

export function earlierFamilyDisplayName(lemma: string): string {
  return `Earlier ${displayLemma(lemma)} family`;
}

/** Only for historical records without a recorded base lemma. New labels use facts. */
export function legacyFamilyBase(key: string): string {
  return key.split(/_(?:noun|verb|adjective|adverb|preposition|pronoun|conjunction|determiner|function_word|bound_root|root|base_family)(?:_|$)/u)[0]
    .replaceAll("_", " ");
}
