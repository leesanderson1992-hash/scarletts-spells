/** Initial opt-in stays in Manage choices; only an expiring approval prompts automatically. */
export function isContextRenewalDue(status: string): boolean {
  return status === "due_soon" || status === "expired";
}
