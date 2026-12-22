"use server";

import { revalidatePath } from "next/cache";

import { generateParentAdleSession } from "@/lib/adle/parent-session-service";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export type TodayAdleActionState =
  | { state: "empty" }
  | {
      state: "ready";
      assignmentId: string;
      href: string;
      nextRequestId?: string;
      assignmentDate?: string;
      sessionNumber?: number;
    }
  | { state: "completed"; assignmentId: string; href: string }
  | { state: "no_eligible" }
  | { state: "rejected" }
  | { state: "failed"; message?: string; requestId?: string };

export async function generateTodayAdleAction(
  _previousState: TodayAdleActionState,
  formData: FormData,
): Promise<TodayAdleActionState> {
  const childId =
    typeof formData.get("childId") === "string"
      ? String(formData.get("childId")).trim()
      : "";
  if (!childId) return { state: "rejected" };

  const userClient = await createClient();
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return { state: "rejected" };

  // The form value is untrusted. Prove the exact active relationship before
  // creating a service-role client, then the application service proves it again.
  const { data: child, error } = await userClient
    .from("children")
    .select("id")
    .eq("id", childId)
    .eq("parent_user_id", user.id)
    .eq("is_archived", false)
    .maybeSingle();
  if (error || !child) return { state: "rejected" };

  const requestId = String(formData.get("requestId") ?? "");
  try {
    const result = await generateParentAdleSession({
      userClient,
      serviceClient: createServiceRoleClient(),
      parentUserId: user.id,
      childId,
      requestId,
    });
    revalidatePath("/dashboard");
    revalidatePath("/learn/week/adle");
    if (result.outcome === "ready")
      return {
        state: "ready",
        assignmentId: result.assignmentId,
        href: result.href,
        assignmentDate: result.assignmentDate,
        sessionNumber: result.sessionNumber,
        nextRequestId: randomUUID(),
      };
    return { state: "failed", message: result.message, requestId };
  } catch (error) {
    console.error(
      "[adle-parent-session] preparation failed",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      state: "failed",
      requestId,
      message:
        "This session could not be prepared. Your saved sessions are still available. Retry preparation.",
    };
  }
}


export type ArchiveAdleActionState = { state: "idle" | "archived" | "failed"; message?: string };
export async function archiveAdleSessionAction(_previous: ArchiveAdleActionState, form: FormData): Promise<ArchiveAdleActionState> {
  const assignmentId = String(form.get("assignmentId") ?? "");
  const childId = String(form.get("childId") ?? "");
  if (![assignmentId, childId].every(id => /^[0-9a-f-]{36}$/i.test(id))) return { state: "failed", message: "Session unavailable." };
  const userClient = await createClient();
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return { state: "failed", message: "Please sign in again." };
  const owned = await userClient.from("children").select("id").eq("id", childId).eq("parent_user_id", user.id).eq("is_archived", false).maybeSingle();
  if (owned.error || !owned.data) return { state: "failed", message: "Session unavailable." };
  try {
    const { archiveUnstartedAdleSession } = await import("@/lib/adle/session-archive");
    await archiveUnstartedAdleSession({ client: createServiceRoleClient(), assignmentId, parentUserId: user.id, childId });
    revalidatePath("/dashboard"); revalidatePath("/learn/week/adle");
    return { state: "archived", message: "Session archived. Saved work is kept and outstanding words are available to scheduling." };
  } catch {
    return { state: "failed", message: "This session cannot be archived safely. It may contain work in progress; please resume it." };
  }
}
