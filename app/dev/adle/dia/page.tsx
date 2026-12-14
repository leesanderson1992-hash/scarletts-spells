import Link from "next/link";
import { notFound } from "next/navigation";
import { canOpenAdleDesignPreview } from "@/lib/adle/design-preview-access";
import { DIA_PREFIX_SKILL, DIA_PREFIX_MEANINGS } from "@/lib/teaching-dictionary-manager/dia-prefix";
import { compileDynamicPrefixWordLabDecision } from "@/lib/adle/morphology/dynamic-prefix-compiler-rollout";
import { dynamicPrefixRuntime } from "@/lib/adle/morphology/dynamic-prefix-runtime";
import { buildDynamicPrefixAssignmentPlan } from "@/lib/adle/morphology/dynamic-prefix-assignment-plan";
import type { DynamicPrefixWord, DynamicPrefixProfile } from "@/lib/adle/morphology/dynamic-prefix-contracts";
import type { ComposedDailyPlan, DailyPlanFacts } from "@/lib/adle/daily-assignment-composer";
import type { AdleSessionItem } from "@/lib/adle/loaders/daily-plan-surface";
import { selectReviewedPrefixFixture } from "@/scripts/lib/adle-reviewed-prefix-package-fixture";
import { PrefixWordLabPreview } from "../prefix-word-lab/preview";
import { diaTeachingScreens, diaMeaningConnections } from "./teaching";
import proposed from "./proposed-words.json";
import { DIA_PREVIEW_GROUPS as groups, DIA_PREVIEW_HELD_WORDS } from "./preview-groups";
import styles from "./preview.module.css";
import { PreviewThemeControl } from "../preview/preview-theme-control";

export const dynamic = "force-dynamic";

export default async function DiaDesignPage({ searchParams }: { searchParams: Promise<{ group?: string; run?: string; stage?: string }> }) {
  if (!canOpenAdleDesignPreview()) notFound();
  const { group: requested, run, stage } = await searchParams;
  const reflectionPreview = stage === "reflection";
  const previewRun = run && /^[a-z0-9-]{1,40}$/.test(run) ? `-${run}` : "";
  const group = requested && Object.hasOwn(groups, requested) ? requested as keyof typeof groups : "introduction";
  const sample = groups[group].map(word => proposed.find(row => row.word === word)!);
  const review = <details className="my-3 rounded border bg-white p-3">
    <summary className="cursor-pointer font-semibold">Review the word parts · all 13 starter words</summary>
    <p className="my-2 text-sm">These are proposed teaching groupings awaiting owner approval. Written pieces and historical Greek formations are not always the same. Bound parts need a separate support entry; they are not standalone spelling targets.</p>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Word</th><th>Proposed written parts</th><th>Review decision</th></tr></thead>
      <tbody>{proposed.map(row => <tr className="border-t" key={row.word}><td className="p-2 font-semibold">{row.word}</td>
        <td className="p-2">{row.parts.map(part => part.text).join(" + ")}</td>
        <td className="p-2">{DIA_PREVIEW_HELD_WORDS.includes(row.word)
          ? "Hold the split. Review history and stem formation separately."
          : row.word === "diagonally" ? "Keep -al and -ly visible: in a slanting way across something."
          : ["diagram", "dialect", "diaphragm"].includes(row.word) ? "Historical clue; use modern meaning matching. Review the bound element and its type."
          : "Plausible teaching grouping; review the bound element and its type before approval."}</td></tr>)}</tbody></table></div>
    <p className="mt-2 text-sm">The health preview uses the owner-directed dia + bet + es and dia + bet + ic classroom groupings. Historical sources place the deeper boundary at be + tes; those source notes remain separate. Rrhoea is a suffix; lysis is the root meaning loosening/separating. Diagnose still needs a reviewed written-form mapping.</p>
  </details>;
  const held = sample.filter(row => DIA_PREVIEW_HELD_WORDS.includes(row.word));
  if (held.length) return <main className="brand-shell min-h-screen space-y-4 px-4 py-4">
    <h1 className="text-2xl font-black">Word parts needing review</h1>
    <p>The modern meanings and word histories can be reviewed here. Prefix splitting and building stay unavailable until the exact analyses are reviewed.</p>
    <nav className="flex flex-wrap gap-2">{Object.keys(groups).map(key => <Link key={key} className="brand-secondary-btn capitalize" href={`/dev/adle/dia?group=${key}`}>{key}</Link>)}</nav>
    {review}
    {held.map(row => <section key={row.word} className="brand-card rounded-xl p-4">
      <h2 className="text-xl font-bold">{row.word}</h2><p>{row.meaning}</p>
      <p className="mt-2">{row.word === "diabetic" ? "The word uses the stem diabet- with -ic. Its connection to dia- is inherited through the history of diabetes. A root bet meaning go/pass has not been established."
        : row.word === "diabetes" ? "Keep the approved whole-word analysis. Greek history includes dia- and a go/pass stem with an agent ending; betes should not be treated as a simple English root. The traditional passing-through explanation refers to excessive urination."
        : "Diagnose was back-formed from diagnosis in English. Do not assume gnose is an independently reviewed Greek root."}</p>
    </section>)}
  </main>;
  const words: DynamicPrefixWord[] = sample.map(row => {
    let start = 0;
    const parts: DynamicPrefixWord["parts"] = row.parts.map((part, i) => {
      const position = start; start += part.text.length;
      return { id: `part_${i + 1}`, text: part.text, sourceText: part.text,
        role: part.role as DynamicPrefixWord["parts"][number]["role"], gloss: part.meaning, start: position, end: start };
    });
    const root = parts.find(p => p.role === "root") ?? parts[1];
    return { canonicalWordId: `dia-design-${row.word}`, displayWord: row.word, audioText: row.sentence,
      baseWord: root.text, teachingBuildText: row.word.slice(3), baseMeaning: root.gloss!, derivedMeaning: row.meaning,
      effect: row.category, parts, joins: parts.slice(1).map((p, i) => ({ afterPartId: parts[i].id, beforePartId: p.id, joinType: "none" })),
      splitPoints: [3], dictationSentence: row.sentence, dictationTargetTokenIndex: row.token,
      prefixText: "dia", prefixLabel: "dia-", prefixMeaning: parts[0].gloss,
      partsMeaning: { version: "dictionary_parts_v1", components: parts.map(part => ({ text: part.text, role: part.role, meaning: part.gloss! })), explanation: diaMeaningConnections[row.word] }, approvedTransfer: true };
  });
  const profile: DynamicPrefixProfile = {
    microSkillKey: DIA_PREFIX_SKILL, productionEnabled: true, prefixText: "dia", prefixLabel: "dia-", prefixMeaning: "through or across; apart; between",
    meaningBins: DIA_PREFIX_MEANINGS.map(m => ({ id: m.id, label: m.label, description: m.gloss, prefixText: "dia" })),
    wordsByCanonicalId: new Map(words.map(word => [word.canonicalWordId, word])), transferCanonicalWordIds: words.map(w => w.canonicalWordId),
    prefixChoices: [{ text: "dia", label: "dia-", meaning: "through or across; apart; between", outcome: null, status: "target" },
      { text: "di", label: "di-", meaning: null, outcome: null, status: "unsupported" }],
    reflection: { promptKey: "dia-design-reflection", promptText: "How did the prefix, root or word history help you remember one of today's words?" },
  };
  const selection = selectReviewedPrefixFixture(profile, words[0]);
  const decision = compileDynamicPrefixWordLabDecision(selection, { mode: "shared_authoritative", sourceKind: "reviewed_fixture" });
  if (!decision.ok) throw new Error(`Dia design blocked: ${JSON.stringify(decision)}`);
  const runtime = dynamicPrefixRuntime(decision.payload);
  if (!runtime) throw new Error("Dia design runtime blocked");
  // Explicit local layout fixture; synthetic attempts never enter a real lesson.
  const reflectionState = reflectionPreview ? {
    stage: "reflect", introIndex: 0, discoverIndex: 0, discoverAddedPrefix: false,
    splitMisses: 0, splitCorrect: true, splitIndex: 0, matchComplete: true,
    buildIndex: 3, controlledIndex: 3, dictationIndex: 3,
    controlledAttempts: Object.fromEntries(runtime.words.lesson.map(word => [word.canonicalWordId, word.displayWord.slice(0, -1)])),
    controlledChecked: Object.fromEntries(runtime.words.lesson.map(word => [word.canonicalWordId, true])),
    sentenceAttempts: Object.fromEntries((runtime.activities.find(activity => activity.type === "sentence_dictation")?.sentences ?? []).map(sentence => [sentence.canonicalWordId, sentence.sentence])),
    checkedSentence: false, guidedBindings: [], muted: true, helpLevel: 0, reflectionText: "",
  } : undefined;
  runtime.activities.find(activity => activity.type === "introduction")!.introScreens = diaTeachingScreens(runtime.words.lesson);
  // Historical parts explain origins, while the matching board checks modern meanings.
  for (const card of runtime.activities.find(activity => activity.type === "discovery")!.discoveryCards ?? [])
    card.meaningActivity = "meaning_match";
  const plan = buildDynamicPrefixAssignmentPlan({ basePlan: { childId: "dev-prefix-child", planDate: "2026-12-14",
    composerPolicyVersion: "design", schedulePolicyVersion: "design", throttle: {}, partOne: {}, partTwo: {},
    budget: { budgetResponses: 0, estimatedResponses: 0, guidedWordCount: 0, introTrimmed: false, trims: [] } } as unknown as ComposedDailyPlan,
    facts: {} as DailyPlanFacts, selection, payload: decision.payload });
  const items: AdleSessionItem[] = plan.partTwo.sections.flatMap(section => section.items.map((item, i) => ({
    id: `dia-design-${section.sectionKey}-${i}`, sourceEntityId: `dia-design-${section.sectionKey}-${i}`,
    sectionKey: item.sectionKey, templateKey: item.templateKey, position: i + 1, status: "ready", targetWord: item.targetWord,
    canonicalWordId: item.canonicalWordId, microSkillKey: DIA_PREFIX_SKILL, adleLearningItemRef: item.learningItemId, promptData: item.payload,
  })));
  return <main className={`brand-shell min-h-screen ${styles.preview}`}>
    <p className="mb-2 text-sm text-[var(--mid)]">Dia- · inactive preview · no results saved</p>
    <nav aria-label="Dia preview word groups" className="mb-3 flex flex-wrap gap-2">{Object.keys(groups).map(key =>
      <Link className="brand-secondary-btn capitalize" key={key} href={`/dev/adle/dia?group=${key}`}>{key}</Link>)}</nav>
    <PrefixWordLabPreview key={group} assignmentId={`dia-design-forge-v3-${group}${previewRun}${reflectionPreview ? "-reflection-layout" : ""}`} familyLabel="dia-" items={items} payload={runtime} durableResumeState={reflectionState} sampleLabel={reflectionPreview ? "Reflection layout · Example mistakes only · No learner results saved" : "Four proposed sample words · Local review only"} />
    {review}
    <details className="rounded border p-2"><summary>Preview appearance</summary><PreviewThemeControl persist={false} /></details>
  </main>;
}
