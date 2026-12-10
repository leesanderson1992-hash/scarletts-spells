import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { getAdminUser } from "@/lib/admin/access";
import { revalidatePath, revalidateTag } from "next/cache";
import { publishReadyBaseWordBatch } from "@/lib/teaching-dictionary-manager/base-word-bulk-publish-service";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Use this site's publishing controls." }, 403);
  try {
    const access = await getAdminUser();
    if (access.status !== "authorized")
      return json(
        { error: "Sign in as an admin to continue." },
        access.status === "unauthenticated" ? 401 : 403,
      );
    const body = await request.json();
    const result = await publishReadyBaseWordBatch(
      body?.choices,
      access.user.id,
    );
    const verified = [
      ...result.publishedWordIds,
      ...result.alreadyActiveWordIds,
    ];
    if (verified.length) {
      revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, { expire: 0 });
      revalidatePath("/admin/teaching-dictionary/lesson-updates");
      revalidatePath("/admin/adle-lesson-readiness");
      for (const id of verified)
        revalidatePath("/admin/teaching-dictionary/" + id);
    }
    return json(result, result.error ? 400 : 200);
  } catch (cause) {
    if (cause instanceof AuthCheckUnavailableError)
      return json(
        {
          error:
            "The sign-in check is temporarily unavailable. Saved words and progress are retained; resume shortly.",
        },
        503,
      );
    return json(
      {
        error:
          "Publishing was interrupted. Completed words stay Active. Resume to check the remaining selection.",
      },
      409,
    );
  }
}
