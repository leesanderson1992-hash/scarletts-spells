import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { getAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { isCompoundWorkbookSkill } from "@/lib/teaching-dictionary-manager/compound-workbook";
import { isUuid } from "@/lib/writing-engine/whole-writing/knowledge-review";
import {
  readCompoundPublishJob,
  startCompoundPublishJob,
  processCompoundPublishJob,
} from "@/lib/teaching-dictionary-manager/compound-publish-jobs";
import { revalidateTag } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(request: Request) {
  return handle(request, false);
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Use this site's publishing controls." }, 403);
  return handle(request, true);
}
async function handle(request: Request, write: boolean) {
  try {
    const access = await getAdminUser();
    if (access.status !== "authorized")
      return json(
        { error: "Sign in as an admin to continue." },
        access.status === "unauthenticated" ? 401 : 403,
      );
    const environment = ingReviewEnvironment();
    if (!environment)
      return json({ error: "Publishing is unavailable here." }, 400);
    const body = write
      ? await request.json()
      : Object.fromEntries(new URL(request.url).searchParams);
    if (
      !isCompoundWorkbookSkill(body.skill) ||
      (body.jobId && !isUuid(body.jobId))
    )
      return json(
        { error: "Choose a compound lesson and saved publish job." },
        400,
      );
    const db = createServiceRoleClient(),
      scope = { environment, actor: access.user.id, skill: body.skill };
    let job;
    if (!write) job = await readCompoundPublishJob(db, scope, body.jobId);
    else if (body.action === "start") {
      if (
        !isUuid(body.requestId) ||
        !Array.isArray(body.draftIds) ||
        body.draftIds.length < 1 ||
        body.draftIds.length > 30 ||
        body.draftIds.some(
          (id: unknown) => typeof id !== "string" || !isUuid(id),
        )
      )
        return json({ error: "Choose up to 30 reviewed compounds." }, 400);
      job = await startCompoundPublishJob(
        db,
        scope,
        body.requestId,
        body.draftIds,
      );
    } else if (body.action === "process" && body.jobId) {
      job = await processCompoundPublishJob(db, scope, body.jobId);
      if (job?.phase === "verifying" || job?.phase === "completed")
        revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, { expire: 0 });
    } else return json({ error: "Choose a publishing action." }, 400);
    return json({ job });
  } catch (cause) {
    if (cause instanceof AuthCheckUnavailableError)
      return json(
        {
          error:
            "The sign-in check is temporarily unavailable. Saved words and progress are retained; resume shortly.",
        },
        503,
      );
    console.error(
      "Compound publishing request interrupted",
      cause instanceof Error ? cause.message : "Unknown error",
    );
    return json(
      {
        error:
          "Publishing was interrupted. Your progress is saved; Resume will retry the unfinished step.",
      },
      409,
    );
  }
}
