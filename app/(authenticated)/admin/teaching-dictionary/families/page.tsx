import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { familyManagementEnabled, findManagedFamilies, loadManagedFamilyIndex, loadManagedFamilyRowMembers, loadManagedFamilyDetail } from "@/lib/teaching-dictionary-manager/family-management";
import { resolveAdleRouteActivationEnvironment } from "@/lib/adle/route-activation-environment";
import { FAMILY_MANAGEMENT_PATH, familyManagementHref, familyReviewWordHref } from "@/lib/teaching-dictionary-manager/family-management-contract";
import { familyReviewControlsEnabled } from "@/lib/teaching-dictionary-manager/family-core-review";
import { loadFamilyReviewQueue, familyQueueCategoryLabel, type FamilyQueueCategory } from "@/lib/teaching-dictionary-manager/family-review-queue";
import { FamilyManagementList } from "./family-list";
import "./family-list.css";

export const dynamic = "force-dynamic";
export default async function FamilyManagementPage({ searchParams }: {
  searchParams: Promise<{ q?: string; filter?: string; page?: string; family?: string; compare?: string; queue?: string }>;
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
  const controls = familyReviewControlsEnabled();
  const environment = resolveAdleRouteActivationEnvironment();
  const queue = controls && filter === "review" && environment ? await loadFamilyReviewQueue(db,index,environment) : [];
  const queueKind = ["dictionary_facts","approval_review","core_meanings","confirm_core"].includes(params.queue??"") ? params.queue as FamilyQueueCategory : undefined;
  const queueRows = Object.fromEntries(queue.map(row=>[row.familyKey,row]));
  const selected = params.family && /^[a-z0-9_]{1,240}$/.test(params.family)
    ? index.find(f => f.family_key === params.family) : undefined;
  const compareTarget = params.compare && /^[a-z0-9_]{1,240}$/.test(params.compare)
    ? index.find(f => f.family_key === params.compare) : undefined;
  const compared = compareTarget?.canonical_base_word_id && (controls || compareTarget.canonical_base_sense_id)
    ? index.filter(f => f.is_current_family && f.canonical_base_word_id === compareTarget.canonical_base_word_id
      && (controls || f.canonical_base_sense_id === compareTarget.canonical_base_sense_id)) : [];
  const filtered = matching.filter(row => filter === "history" ? !row.is_current_family
    : row.is_current_family && (filter !== "review" || (queueKind ? queueRows[row.family_key]?.category===queueKind : row.reviewReasons.length > 0 || Boolean(queueRows[row.family_key]))));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.min(requestedPage, pageCount);
  const shown = compared.length ? compared : selected ? [selected] : filtered.slice((page - 1) * 20, page * 20);
  const [members, initialDetail] = await Promise.all([
    loadManagedFamilyRowMembers(db, index, shown),
    selected && environment ? loadManagedFamilyDetail(db, environment, selected.family_key) : Promise.resolve(undefined),
  ]);
  return <main className="mx-auto max-w-6xl p-4 text-[color:var(--ink)] sm:p-6">
    <nav className="mb-3 flex flex-wrap gap-4 text-xs"><Link prefetch={false} className="underline" href="/admin/teaching-dictionary">← Dictionary</Link><Link prefetch={false} className="underline" href="/admin/teaching-dictionary/base-families">Base Word lesson coverage</Link></nav>
    <header className="mb-4"><h1 className="text-2xl font-semibold">Word families</h1><p className="mt-1 text-sm text-[color:var(--mid)]">Manage reviewed meanings and members. Open saved tasks under their lessons.</p></header>
    <details className="mb-3 text-xs"><summary className="cursor-pointer">Family roles</summary><p className="mt-1">Word families share a reviewed core meaning. Root/component families connect meaningful parts. Grammatical relationships connect forms such as foot and feet; each lesson decides how to teach them.</p></details>
    {controls && environment === "staging" && <p className="mb-3 text-xs font-medium text-amber-900">Staging review tools. Changes here stay in staging until release.</p>}
    <form action={FAMILY_MANAGEMENT_PATH} className="mb-3 flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-1 gap-1 text-xs">Search family, meaning, whole member word or older key
        <input type="search" name="q" defaultValue={q} maxLength={120} className="min-w-0 rounded border border-[var(--border)] bg-[var(--white)] px-3 py-2 text-sm" /></label>
      <input type="hidden" name="filter" value={filter} />
      <button type="submit" className="rounded border border-[var(--border)] px-3 py-2 text-sm">Search</button>
      <nav className="flex flex-wrap gap-1" aria-label="Family filters">{[["current", "Current"], ["review", "Needs review"], ["history", "History"]].map(([value, label]) => <Link key={value} prefetch={false}
        aria-current={filter === value ? "page" : undefined} className={`rounded px-3 py-2 text-sm ${filter === value ? "bg-rose-50 font-semibold text-pink-700" : ""}`}
        href={familyManagementHref({ q, filter: value })}>{label}</Link>)}</nav>
    </form>
    {controls && filter === "review" && <section className="mb-3 border-y border-[var(--border)] py-2 text-xs" aria-label="Core family review queue">
      <div className="flex flex-wrap justify-between gap-3"><p>{queue.length} missing defining-meaning references in {environment}. These are review decisions, not a duplicate count. Related contexts and word classes can share one core.</p><a className="underline" href="/api/admin/teaching-dictionary/families/review-queue?format=csv">Download refreshed queue →</a></div>
      <nav className="mt-2 flex flex-wrap gap-3" aria-label="Review queue categories"><a className="underline" href={familyManagementHref({filter:"review",q})}>All review decisions</a>{(["dictionary_facts","approval_review","core_meanings","confirm_core"] as FamilyQueueCategory[]).map(category=><a key={category} aria-current={queueKind===category?"page":undefined} className="underline" href={familyManagementHref({filter:"review",q,queue:category})}>{familyQueueCategoryLabel(category)} · {queue.filter(r=>r.category===category).length}</a>)}<a className="underline" href={familyManagementHref({filter:"review",q,queue:queueKind})}>Refresh queue →</a></nav>
    </section>}
    <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-[color:var(--mid)]"><p>{compared.length ? `${compared.length} family records for this reviewed base` : selected ? "Selected family" : filter === "review" ? `${filtered.length} flagged records across ${new Set(filtered.map(row => row.canonical_base_word_id ?? row.family_key)).size} words · page ${page} of ${pageCount}` : `${filtered.length.toLocaleString("en-GB")} families · page ${page} of ${pageCount}`}</p>{(selected || q || compared.length > 0) && <Link prefetch={false} className="underline" href={familyManagementHref({ filter: compared.length ? "review" : filter })}>Back to family list</Link>}</div>
    {compared.length > 0 && compareTarget && <section className="mb-3 rounded border border-[var(--border)] bg-[var(--white)] p-3 text-sm" aria-label="Family meaning comparison">
      <h2 className="font-semibold">Compare {compareTarget.base_lemma} families</h2>
      <p className="mt-1 text-xs">Review the meanings, base/root roles and member links before deciding whether these records should merge. This comparison changes no records.</p>
      <div className="mt-2 flex flex-wrap gap-4 text-xs"><a className="font-semibold underline" href={familyReviewWordHref(compareTarget, "meaning")}>Review shared meaning →</a>
        <a className="font-semibold underline" href={familyReviewWordHref(compareTarget)}>Review this family link →</a></div>
    </section>}
    <FamilyManagementList key={`${filter}:${q}:${page}:${selected?.family_key ?? ""}:${compareTarget?.family_key ?? ""}`} families={shown} members={members} initialFamily={selected?.family_key} initialDetail={initialDetail} queueRows={queueRows} comparison={compared.length > 0} reviewControls={controls} />
    {!selected && !compared.length && pageCount > 1 && <nav className="mt-3 flex justify-between text-sm" aria-label="Family pages">
      {page > 1 ? <Link prefetch={false} className="underline" href={familyManagementHref({ q, filter, queue: queueKind, page: page - 1 })}>← Previous</Link> : <span />}
      {page < pageCount && <Link prefetch={false} className="underline" href={familyManagementHref({ q, filter, queue: queueKind, page: page + 1 })}>Next →</Link>}
    </nav>}
    <p className="mt-3 text-xs text-[color:var(--mid)]">Needs review lists family meaning decisions, unfinished revisions and records to compare. Existing word approvals stay in place.</p>
  </main>;
}
