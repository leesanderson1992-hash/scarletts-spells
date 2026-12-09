import type { MorphologyPartsMeaning } from "@/lib/adle/morphology/payload";

export function ApprovedPartsMeaning({ value, showExplanation = false }: { value: MorphologyPartsMeaning; showExplanation?: boolean }) {
  return <section className="grid gap-3 rounded-2xl border border-cyan-200/30 bg-white/5 p-4 text-left" aria-label="Approved word parts and meanings">
    <p className="text-sm font-bold text-cyan-100">Word parts and meanings</p>
    {showExplanation && value.base ? <p><strong>{value.base.kind === "root" ? "Root" : value.base.text === value.components.slice(0, -1).map(part => part.text).join("") ? "Base word" : "Base inside the word"}: {value.base.text}</strong> — {value.base.meaning}</p> : null}
    <ul className="flex flex-wrap gap-3">{value.components.map((part, index) => <li key={index}
      className={part.role === "suffix" && part.text === "ment" ? "rounded-xl bg-cyan-100 px-3 py-2 text-cyan-950" : "rounded-xl bg-white/10 px-3 py-2 text-white"}>
      <strong>{part.role === "root" ? "Root" : part.role === "base" ? "Base" : part.role === "prefix" ? "Prefix" : "Suffix"} {part.text}</strong><span> — {part.meaning}</span>
    </li>)}</ul>
    {showExplanation && value.explanation ? <p className="font-semibold text-cyan-50">{value.explanation}</p> : null}
  </section>;
}
