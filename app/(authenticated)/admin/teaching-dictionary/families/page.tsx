import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { familyManagementEnabled, findManagedFamilies, loadManagedFamilyIndex, loadManagedFamilyRowMembers, loadManagedFamilyDetail } from "@/lib/teaching-dictionary-manager/family-management";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { FAMILY_MANAGEMENT_PATH, familyManagementHref } from "@/lib/teaching-dictionary-manager/family-management-contract";
import { FamilyManagementList } from "./family-list";
import "./family-list.css";

export const dynamic = "force-dynamic";
export default async function FamilyManagementPage({ searchParams }: {
  searchParams: Promise<{ q?: string; filter?: string; page?: string; family?: string }>;
}) {
  await requireAdminUser();
  if (!familyManagementEnabled()) notFound();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const filter = ["review", "history"].includes(params.filter ?? "") ? params.filter! : "current";
  const requestedPage = Math.max(1, Math.min(1000, Math.floor(Number(params.page) || 1)));
  const db = createServiceRoleClient();
  const index = await loadManagedFamilyIndex(db);
  const matching = await findManagedFamilies(db, index, q);
  const selected = params.family && /^[a-z0-9_]{1,240}$/.test(params.family)
    ? index.find(f => f.family_key === params.family) : undefined;
  const filtered = matching.filter(row => filter === "history" ? !row.is_current_family
    : row.is_current_family && (filter !== "review" || row.reviewReasons.length > 0));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.min(requestedPage, pageCount);
  const shown = selected ? [selected] : filtered.slice((page - 1) * 20, page * 20);
  const environment = resolveAdleRouteActivationEnvironment();
  const [members, initialDetail] = await Promise.all([
    loadManagedFamilyRowMembers(db, index, shown),
    selected && environment ? loadManagedFamilyDetail(db, environment, selected.family_key) : Promise.resolve(undefined),
  ]);
  return <main className="mx-auto max-w-6xl p-4 text-[color:var(--ink)] sm:p-6">
    <nav className="mb-3 flex flex-wrap gap-4 text-xs"><Link prefetch={false} className="underline" href="/admin/teaching-dictionary">← Dictionary</Link><Link prefetch={false} className="underline" href="/admin/teaching-dictionary/base-families">Base Word lesson coverage</Link></nav>
    <header className="mb-4"><h1 className="text-2xl font-semibold">Word families</h1><p className="mt-1 text-sm text-[color:var(--mid)]">Manage reviewed meanings and members. Open saved tasks under their lessons.</p></header>
    <form action={FAMILY_MANAGEMENT_PATH} className="mb-3 flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-1 gap-1 text-xs">Search family, meaning, whole member word or older key
        <input type="search" name="q" defaultValue={q} maxLength={120} className="min-w-0 rounded border border-[var(--border)] bg-[var(--white)] px-3 py-2 text-sm" /></label>
      <input type="hidden" name="filter" value={filter} />
      <button type="submit" className="rounded border border-[var(--border)] px-3 py-2 text-sm">Search</button>
      <nav className="flex flex-wrap gap-1" aria-label="Family filters">{[["current", "Current"], ["review", "Needs review"], ["history", "History"]].map(([value, label]) => <Link key={value} prefetch={false}
        aria-current={filter === value ? "page" : undefined} className={`rounded px-3 py-2 text-sm ${filter === value ? "bg-rose-50 font-semibold text-pink-700" : ""}`}
        href={familyManagementHref({ q, filter: value })}>{label}</Link>)}</nav>
    </form>
    <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-[color:var(--mid)]"><p>{selected ? "Selected family" : `${filtered.length.toLocaleString("en-GB")} families · page ${page} of ${pageCount}`}</p>{(selected || q) && <Link prefetch={false} className="underline" href={familyManagementHref({ filter })}>Show family list</Link>}</div>
    <FamilyManagementList key={`${filter}:${q}:${page}:${selected?.family_key ?? ""}`} families={shown} members={members} initialFamily={selected?.family_key} initialDetail={initialDetail} />
    {!selected && pageCount > 1 && <nav className="mt-3 flex justify-between text-sm" aria-label="Family pages">
      {page > 1 ? <Link prefetch={false} className="underline" href={familyManagementHref({ q, filter, page: page - 1 })}>← Previous</Link> : <span />}
      {page < pageCount && <Link prefetch={false} className="underline" href={familyManagementHref({ q, filter, page: page + 1 })}>Next →</Link>}
    </nav>}
    <p className="mt-3 text-xs text-[color:var(--mid)]">Needs review flags missing meaning anchors, draft revisions or competing identities. It is not a count of duplicate families or broken lessons.</p>
  </main>;
}
