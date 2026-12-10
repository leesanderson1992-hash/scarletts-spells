import { getAdminUser } from "@/lib/admin/access";
import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { importReviewedMultiSenseAsActor } from "@/lib/teaching-dictionary-manager/multi-sense-import-service";
import { revalidateTag } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(request: Request) {
  const started = Date.now();
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Use this site's workbook controls." }, 403);
  try {
    const access = await getAdminUser();
    if (access.status !== "authorized")
      return json(
        {
          error:
            "Sign in as an admin to resume. Your saved facts are retained.",
        },
        access.status === "unauthenticated" ? 401 : 403,
      );
    const form = await request.formData();
    if (!form.has("workbook_batch_size"))
      return json({ error: "Choose a resumable workbook batch." }, 400);
    const result = await importReviewedMultiSenseAsActor(access.user.id, form);
    if (result.words)
      revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, { expire: 0 });
    console.info("dictionary_workbook_batch", {
      durationMs: Date.now() - started,
      offset: result.progress?.offset,
      nextOffset: result.progress?.nextOffset,
      total: result.progress?.total,
      saved: result.words ?? 0,
    });
    return json(result, result.error ? 422 : 200);
  } catch (cause) {
    if (cause instanceof AuthCheckUnavailableError)
      return json(
        {
          error:
            "The sign-in check is temporarily unavailable. Your file and saved facts are retained; resume shortly.",
        },
        503,
      );
    console.error("dictionary_workbook_batch_interrupted", {
      kind: cause instanceof Error ? cause.name : "unknown",
    });
    return json(
      {
        error:
          "The batch was interrupted. Saved facts are retained; Resume retries the unfinished stage safely.",
      },
      503,
    );
  }
}
