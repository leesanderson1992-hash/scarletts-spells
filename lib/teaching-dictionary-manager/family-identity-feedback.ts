/** Shared feedback for individual, suggestion and workbook family decisions. */
export function familyIdentityFeedback(message: string): string | null {
  if (message.includes("CORE_FAMILY_MEANING_REVIEW_REQUIRED"))
    return "This base already has a shared core family. Review whether this meaning belongs to it before creating another family.";
  if (message.includes("FAMILY_IDENTITY_RETIRED_USE_PARENT"))
    return "This inflected form already has a reviewed parent family. Use that relationship in the Dictionary instead of creating a standalone family.";
  if (message.includes("FAMILY_RETIREMENT_REVIEW_CHANGED"))
    return "This family's retained relationship changed. Review its Dictionary meaning and word parts before using the older key.";
  if (message.includes("FAMILY_IDENTITY_MEANING_REVIEW_REQUIRED"))
    return "An existing family’s meaning needs review. Confirm which reviewed meaning it represents before creating another family.";
  if (message.includes("FAMILY_IDENTITY_KIND_CONFLICT"))
    return "This meaning and family disagree about being a whole-word base or a root. Review the existing family first.";
  if (message.includes("FAMILY_IDENTITY_CONFLICT"))
    return "More than one family identity needs review. Choose the correct existing family before creating another.";
  if (message.includes("FAMILY_IDENTITY_EXISTING_FAMILY_REQUIRED"))
    return "This family already exists. Use its reviewed meaning and family in the Dictionary.";
  if (message.includes("FAMILY_IDENTITY_FACTS_CHANGED"))
    return "The reviewed word parts changed. Reload the word and choose its meaning again.";
  if (message.includes("FAMILY_IDENTITY_REVIEW_REQUIRED"))
    return "Choose the exact reviewed base or root meaning first.";
  return null;
}
