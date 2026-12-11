import { SuffixPreviewConflict } from "@/lib/teaching-dictionary-manager/suffix-preview-conflict";
import { getAdminUser } from "@/lib/admin/access";
import { AuthCheckUnavailableError } from "@/lib/supabase/auth-check";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { ingReviewEnvironment } from "@/lib/teaching-dictionary-manager/ing-staging-scope";
import { isSuffixWorkbookPilot } from "@/lib/teaching-dictionary-manager/bulk-review-scope";
import {
  commitSuffixPublication,
  verifySuffixPublication,
  readSuffixPublication,
} from "@/lib/teaching-dictionary-manager/suffix-publication-service";
import { cancelSuffixPublication } from "@/lib/teaching-dictionary-manager/suffix-publication-plan";
import { revalidateTag } from "next/cache";
import { TEACHING_DICTIONARY_EVIDENCE_TAG } from "@/lib/teaching-dictionary-manager/evidence-authority";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (value: unknown, status = 200) =>
  Response.json(value, {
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
  const started = Date.now();
  let phase = "read";
  try {
    const access = await getAdminUser();
    if (access.status !== "authorized")
      return json(
        { error: "Sign in as an admin to resume. Saved facts are retained." },
        access.status === "unauthenticated" ? 401 : 403,
      );
    const environment = ingReviewEnvironment();
    if (!environment)
      return json({ error: "Publishing is unavailable here." }, 400);
    const body = write
      ? await request.json()
      : Object.fromEntries(new URL(request.url).searchParams);
    if (!isSuffixWorkbookPilot(body.skill))
      return json({ error: "Choose a suffix lesson." }, 400);
    const db = createServiceRoleClient(),
      scope = { environment, actor: access.user.id, skill: body.skill };
    if (!write)
      return json({ progress: await readSuffixPublication(db, scope) });
    if (
      typeof body.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.fingerprint) ||
      !["publish", "verify", "cancel"].includes(body.action)
    )
      return json({ error: "Open a current publication preview." }, 400);
    if (body.versionIds !== undefined && (!Array.isArray(body.versionIds) || !body.versionIds.length || body.versionIds.length > 1000
      || body.versionIds.some((id: unknown) => typeof id !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
      || new Set(body.versionIds).size !== body.versionIds.length))
      return json({ error: "Open a current ready word selection." }, 400);
    phase = body.action;
    if (body.action === "cancel") {
      await cancelSuffixPublication(db, scope, body.fingerprint);
      return json({ cancelled: true });
    }
    const progress =
      body.action === "publish"
        ? await commitSuffixPublication(db, scope, body.fingerprint, body.versionIds)
        : await verifySuffixPublication(db, scope, body.fingerprint);
    revalidateTag(TEACHING_DICTIONARY_EVIDENCE_TAG, { expire: 0 });
    console.info("dictionary_suffix_publication_step", {
      phase,
      durationMs: Date.now() - started,
    });
    return json({ progress });
  } catch (cause) {
    if (cause instanceof SuffixPreviewConflict) {
      console.warn("dictionary_suffix_preview_changed", { phase, submittedFingerprint: cause.submittedFingerprint,
        currentFingerprint: cause.currentFingerprint, readyWords: cause.readyWords, status: cause.status });
      return json({ code: cause.code, error: cause.message }, 409);
    }
    console.error("dictionary_suffix_publication_interrupted", {
      phase,
      durationMs: Date.now() - started,
      kind: cause instanceof Error ? cause.name : "unknown",
    });
    return json(
      {
        error:
          cause instanceof AuthCheckUnavailableError
            ? "The sign-in check is temporarily unavailable. Resume shortly; saved facts are retained."
            : cause instanceof Error
              ? cause.message
              : "Publishing was interrupted. Resume its saved progress.",
      },
      503,
    );
  }
}
