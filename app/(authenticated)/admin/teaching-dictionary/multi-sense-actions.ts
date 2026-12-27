"use server";
import {loadPluralFamilyChoices} from '@/lib/teaching-dictionary-manager/plural-family-resolution';
import {isPluralWorkbookSkill} from '@/lib/teaching-dictionary-manager/plural-workbook-contract';

import { revalidateTag } from "next/cache";
import { requireAdminUser } from "@/lib/admin/access";
import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  importReviewedMultiSenseAsActor,
  workbookBasePartOfSpeech,
  type MultiSenseImportState,
} from "@/lib/teaching-dictionary-manager/multi-sense-import-service";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
import { supportsReviewWorkbook } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import { isRootReviewSkill } from "@/lib/teaching-dictionary-manager/latin-root-review";
import { loadCanonicalLatinRootFacts } from "@/lib/adle/loaders/latin-root-canonical-loader";
import { loadWorkbookFamilyChoices } from "@/lib/teaching-dictionary-manager/workbook-family-resolution";
export type { MultiSenseImportState } from "@/lib/teaching-dictionary-manager/multi-sense-import-service";

export async function importReviewedMultiSenseCsv(
  _previous: MultiSenseImportState,
  form: FormData,
): Promise<MultiSenseImportState> {
  let actor;
  try {
    actor = await requireAdminUser();
  } catch (cause) {
    if (cause instanceof AuthCheckUnavailableError)
      return {
        error:
          "The sign-in check is temporarily unavailable. Your file and saved facts are retained; resume shortly.",
      };
    throw cause;
  }
  const result = await importReviewedMultiSenseAsActor(actor.id, form);
  // Acknowledge the durable save without rebuilding the page in this response.
  if (result.words) revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, "max");
  return result;
}

export async function getWorkbookFamilyChoices(skill: string, base: string) {
  await requireAdminUser();
  if (!supportsReviewWorkbook(skill) || !/^[a-z][a-z'-]{0,119}$/u.test(base))
    throw new Error("Choose a workbook row with a base spelling.");
  if (isRootReviewSkill(skill)) {
    const db = createServiceRoleClient();
    const keys = await db
      .from("teaching_dictionary_root_skill_families")
      .select("family_key")
      .eq("root_text", base)
      .eq("micro_skill_key", skill);
    if (keys.error) throw Error("Could not read root family choices.");
    const facts = await loadCanonicalLatinRootFacts(
      db,
      keys.data.map((r) => r.family_key),
      skill,
    );
    return {
      families: facts.families.map((f) => ({
        key: f.familyKey,
        base: f.root,
        meaning: f.meaning,
        partOfSpeech: "root",
        kind: "bound_root" as const,
      })),
      bases: [],
      baseWordId: facts.families[0]?.rootWordId ?? null,
      basePartOfSpeech: null,
    };
  }
  if(isPluralWorkbookSkill(skill))return loadPluralFamilyChoices(createServiceRoleClient(),base);
  return loadWorkbookFamilyChoices(
    createServiceRoleClient(),
    base,
    true,
    workbookBasePartOfSpeech(skill),
  );
}
