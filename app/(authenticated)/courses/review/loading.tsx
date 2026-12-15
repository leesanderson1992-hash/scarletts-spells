export default function ReviewQueueLoading() {
  return <main className="mx-auto max-w-6xl p-4 md:p-6" role="status" aria-live="polite">
    <section className="brand-card rounded-3xl p-5">
      <p className="brand-eyebrow">Review work</p>
      <h1 className="mt-2 text-xl font-semibold text-[var(--ink)]">Loading review queue…</h1>
      <p className="mt-2 text-sm text-[var(--mid)]">Checking submitted work and review progress.</p>
    </section>
  </main>;
}
