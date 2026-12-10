import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "./evidence-authority";
export type PublicationActionResult = {
  href: string;
  error?: string;
  published?: number;
};
/** Do not attach an expensive review-page rebuild to a successful publication. */
export function finishDictionaryPublication(
  form: FormData,
  result: PublicationActionResult,
  legacyPaths: string[],
) {
  revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, "max");
  if (form.get("inline_publish") === "1") return result;
  for (const path of legacyPaths) revalidatePath(path);
  redirect(
    result.href +
      (result.error
        ? "&error=" + encodeURIComponent(result.error)
        : "&published=" + String(result.published ?? 1)),
  );
}
