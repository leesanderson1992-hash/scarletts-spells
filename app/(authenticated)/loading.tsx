export default function AuthenticatedPageLoading() {
  return <div className="brand-card m-4 rounded-3xl p-5 md:m-6" role="status" aria-live="polite">
    <p className="text-lg font-semibold text-[var(--ink)]">Loading page…</p>
    <p className="mt-2 text-sm text-[var(--mid)]">Getting the latest information.</p>
  </div>;
}
