/** Navigation for the owner's reviewed close-out packet, not approval authority.
 * Shown only while the corresponding current record is still flagged. */
export function familyCloseoutTask(key: string) {
  if (["desire_noun_base_family", "chocolate_noun_base_family", "scissor_verb_base_family", "the_function_word_base_family"].includes(key))
    return { label: "Review pronunciation and word recording", view: "pronunciation" as const, category: "dictionary_facts" as const,
      detail: "Careful British pronunciation is agreed. Match IPA, syllables and stress to an approved isolated-word recording; a sentence recording does not approve the word recording." };
  if (key === "is_verb_base_family")
    return { label: "Review Isn’t contraction facts", view: "pronunciation" as const, category: "dictionary_facts" as const, href: "/admin/teaching-dictionary/3ab638ff-4189-51ee-b223-8a7735d2643d#td-pronunciation-view",
      detail: "The Be → Is present-form link is reviewed. Preserve the older key until Isn’t has reviewed current meaning/parts, careful British pronunciation and its word recording, with a checked contraction History context." };
  if (key === "am_verb_base_family")
    return { label: "Review present-form relationship", view: "family" as const, category: "dictionary_facts" as const,
      detail: "The Be relationship is agreed. Complete its exact-meaning grammatical link and older-workbook History checks; no spelling clue or lesson assignment is created." };
  if (key === "cry_noun_base_family")
    return { label: "Review Cry cleanup", view: "family" as const,
      detail: "Tears and calling-out cores are agreed. Finish the noun-call and older-key compatibility checks while retaining saved meanings and lessons." };
  if (["meter_bound_root_base_family", "meter_noun_root_base_family"].includes(key))
    return { label: "Review Meter roles together", view: "family" as const,
      detail: "Teaching decision: distinguish the measuring-device word from the measure root before changing these records." };
  if (key === "poten_bound_root_base_family")
    return { label: "Review draft root", view: "family" as const,
      detail: "Teaching decision: review the draft root against the retained approved revision and decide which facts to keep." };
  return null;
}
