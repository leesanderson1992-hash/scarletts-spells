import type { AdminApprovalStatus } from "@/lib/teaching-dictionary-manager/admin-approval-status";

export function ApprovalStatus({ scope, status }: { scope: "Dictionary" | "Family" | "Lesson link"; status: AdminApprovalStatus }) {
  return <span data-approval-scope={scope} className={`text-xs font-medium ${status.tone === "approved" ? "text-emerald-800" : status.tone === "pending" ? "text-amber-900" : "text-[color:var(--mid)]"}`}>
    {scope}: {status.label}
  </span>;
}
